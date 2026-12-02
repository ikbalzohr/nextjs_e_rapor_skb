import { createHmac } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const BASE=(process.env.ERAPOR_BASE_URL||"http://localhost:3000").replace(/\/$/,"");
const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const SECRET_KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
const SESSION_SECRET=(process.env.SESSION_SECRET||"").trim();
const CHROME=process.env.CHROME_EXECUTABLE_PATH||"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PDF_PATH=".migration/ui-regression-report.pdf";

if(!SUPABASE_URL||!SECRET_KEY||SESSION_SECRET.length<32) throw new Error("Required UI regression env missing");
if(!existsSync(CHROME)) throw new Error("Chrome executable not found: "+CHROME);

function numericId(value){
  const m=String(value||"").match(/(\d+)$/);
  return m?Number(m[1]):0;
}
function isTrue(v){return v===true||String(v).toLowerCase()==="true"||String(v)==="1"}

async function rest(table,query){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`,{
    headers:{apikey:SECRET_KEY,Authorization:`Bearer ${SECRET_KEY}`},
  });
  if(!r.ok) throw new Error(`${table} HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}

function makeSessionCookie(ptk){
  const payloadObj={
    userId:numericId(ptk.ptk_id),
    username:ptk.username_internal,
    name:ptk.nama_lengkap,
    email:ptk.email_internal||"",
    nip:ptk.nip||"",
    academicYear:"2026/2027",
    semester:1,
    role:"admin",
    expiresAt:Date.now()+60*60*1000,
  };
  const payload=Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig=createHmac("sha256",SESSION_SECRET).update(payload).digest("base64url");
  return payload+"."+sig;
}

const ptk=await rest("ptk","select=ptk_id,username_internal,nama_lengkap,email_internal,nip");
const periodStaff=await rest("ptk_periode","select=ptk_id,peran,aktif&periode_id=eq.PER-2627-1");
const adminPeriod=periodStaff.find(row=>row.peran==="admin"&&isTrue(row.aktif));
if(!adminPeriod) throw new Error("Admin fixture missing for UI regression");
const admin=ptk.find(row=>row.ptk_id===adminPeriod.ptk_id);
if(!admin) throw new Error("Admin PTK missing for UI regression");

await mkdir(".migration",{recursive:true});

const browser=await chromium.launch({
  executablePath:CHROME,
  headless:true,
  args:["--disable-extensions","--disable-background-networking"],
});

const checks=[];
function check(name,ok,detail=""){
  const result={name,ok:Boolean(ok),detail};
  checks.push(result);
  if(!ok) throw new Error(`${name}: ${detail}`);
}

let pageErrors=[];
let consoleErrors=[];
let badResponses=[];

try{
  // 1) Unauthenticated mobile portal
  const publicContext=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  const publicPage=await publicContext.newPage();
  publicPage.on("pageerror",e=>pageErrors.push("public:"+e.message));
  publicPage.on("console",msg=>{if(msg.type()==="error") consoleErrors.push("public:"+msg.text())});
  publicPage.on("response",res=>{if(res.status()>=400) badResponses.push({scope:"public",status:res.status(),url:res.url()})});
  let response=await publicPage.goto(BASE,{waitUntil:"networkidle"});
  check("mobile_portal_http_200",response?.status()===200,`HTTP ${response?.status()}`);
  await publicPage.getByText("Pilih periode kerja").waitFor({state:"visible",timeout:15000});
  check("mobile_period_screen_visible",await publicPage.getByText("Pilih periode kerja").isVisible());
  const publicMetrics=await publicPage.evaluate(()=>({
    innerWidth:window.innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    bodyWidth:document.body.scrollWidth,
  }));
  check("mobile_portal_viewport_390",publicMetrics.innerWidth===390,JSON.stringify(publicMetrics));
  check("mobile_portal_no_horizontal_overflow",publicMetrics.scrollWidth<=392&&publicMetrics.bodyWidth<=392,JSON.stringify(publicMetrics));
  await publicContext.close();

  // 2) Authenticated mobile app
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await context.addCookies([{
    name:"erapor_session",
    value:makeSessionCookie(admin),
    url:BASE,
    httpOnly:true,
    sameSite:"Lax",
  }]);
  const page=await context.newPage();
  page.on("pageerror",e=>pageErrors.push("auth:"+e.message));
  page.on("console",msg=>{if(msg.type()==="error") consoleErrors.push("auth:"+msg.text())});
  page.on("response",res=>{if(res.status()>=400) badResponses.push({scope:"auth",status:res.status(),url:res.url()})});
  response=await page.goto(BASE,{waitUntil:"networkidle"});
  check("mobile_app_http_200",response?.status()===200,`HTTP ${response?.status()}`);
  await page.getByText("Kesiapan rapor").waitFor({state:"visible",timeout:20000});
  check("mobile_dashboard_visible",await page.getByText("Kesiapan rapor").isVisible());

  const mobileButton=page.locator(".mobile-menu");
  check("mobile_menu_button_visible",await mobileButton.isVisible());
  const desktopToggle=page.locator(".desktop-toggle");
  check("desktop_toggle_hidden_on_mobile",!(await desktopToggle.isVisible()));

  const appMetrics=await page.evaluate(()=>({
    innerWidth:window.innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    bodyWidth:document.body.scrollWidth,
  }));
  check("mobile_app_viewport_390",appMetrics.innerWidth===390,JSON.stringify(appMetrics));
  check("mobile_app_no_horizontal_overflow",appMetrics.scrollWidth<=392&&appMetrics.bodyWidth<=392,JSON.stringify(appMetrics));

  await mobileButton.click();
  await page.locator(".sidebar.mobile-open").waitFor({state:"visible",timeout:5000});
  check("mobile_sidebar_opens",await page.locator(".sidebar.mobile-open").isVisible());

  const reportNav=page.getByRole("button",{name:"Rapor & PDF"});
  check("mobile_report_nav_visible",await reportNav.isVisible());
  await reportNav.click();
  await page.getByText("Rapor Paket A, Paket B, dan Paket C").waitFor({state:"visible",timeout:15000});
  check("mobile_report_view_visible",await page.getByText("Rapor Paket A, Paket B, dan Paket C").isVisible());

  const reportMetrics=await page.evaluate(()=>({
    innerWidth:window.innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    reportSheets:document.querySelectorAll(".report-sheet").length,
    activeSheets:document.querySelectorAll(".report-sheet.active").length,
  }));
  check("mobile_report_has_sheets",reportMetrics.reportSheets>=1,JSON.stringify(reportMetrics));
  check("mobile_report_has_active_sheet",reportMetrics.activeSheets>=1,JSON.stringify(reportMetrics));

  // 3) Print/PDF A4 regression
  await page.emulateMedia({media:"print"});
  await page.pdf({
    path:PDF_PATH,
    format:"A4",
    printBackground:true,
    preferCSSPageSize:false,
    margin:{top:"0mm",right:"0mm",bottom:"0mm",left:"0mm"},
  });
  check("pdf_file_created",existsSync(PDF_PATH));
  const pdfSize=statSync(PDF_PATH).size;
  check("pdf_file_nontrivial",pdfSize>20000,`bytes=${pdfSize}`);

  await context.close();

  // Ignore the expected unauthenticated /api/auth/session 401 if Chrome reports it to console.
  const relevantConsoleErrors=consoleErrors.filter(msg=>
    !msg.includes("401") &&
    !msg.includes("/api/auth/session") &&
    !msg.includes("Failed to load resource")
  );
  check("browser_page_errors_zero",pageErrors.length===0,JSON.stringify(pageErrors));
  check("browser_relevant_console_errors_zero",relevantConsoleErrors.length===0,JSON.stringify(relevantConsoleErrors));

  console.log(JSON.stringify({
    ok:true,
    viewport:"390x844",
    pdf:{path:PDF_PATH,bytes:statSync(PDF_PATH).size},
    checks,
    pageErrors,
    consoleErrors,
    badResponses,
  },null,2));
}finally{
  await browser.close();
}
