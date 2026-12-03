import { createHmac } from "node:crypto";

const BASE=(process.env.ERAPOR_BASE_URL||"http://localhost:3000").replace(/\/$/,"");
const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const SECRET_KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
const SESSION_SECRET=(process.env.SESSION_SECRET||"").trim();
const ACADEMIC_YEAR="2026/2027";
const SEMESTER=1;
const PERIOD_ID="PER-2627-1";

if(!SUPABASE_URL||!SECRET_KEY||SESSION_SECRET.length<32) throw new Error("Required test env missing");

async function db(table,query=""){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`,{headers:{apikey:SECRET_KEY}});
  if(!r.ok) throw new Error(`${table} HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}
function numericId(value){
  const m=String(value||"").match(/(\d+)$/);
  return m?Number(m[1]):0;
}
function sessionCookie(ptk,role,overrides={}){
  const payloadObj={
    userId:numericId(ptk.ptk_id),
    username:ptk.username_internal,
    name:ptk.nama_lengkap,
    email:ptk.email_internal||"",
    nip:ptk.nip||"",
    academicYear:ACADEMIC_YEAR,
    semester:SEMESTER,
    role,
    expiresAt:Date.now()+60*60*1000,
    ...overrides
  };
  const payload=Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig=createHmac("sha256",SESSION_SECRET).update(payload).digest("base64url");
  return `erapor_session=${encodeURIComponent(payload+"."+sig)}`;
}
async function app(path,cookie,options={}){
  const r=await fetch(BASE+path,{...options,headers:{...(options.headers||{}),cookie}});
  let body={}; try{body=await r.json();}catch{}
  return {r,body};
}

const [ptk,periodStaff,assignments,homerooms]=await Promise.all([
  db("ptk","select=ptk_id,username_internal,nama_lengkap,email_internal,nip"),
  db("ptk_periode",`select=ptk_id,peran,aktif,paket_akses&periode_id=eq.${PERIOD_ID}`),
  db("penugasan",`select=ptk_id,aktif&periode_id=eq.${PERIOD_ID}`),
  db("wali_kelas",`select=ptk_id,aktif&periode_id=eq.${PERIOD_ID}`)
]);
const byId=new Map(ptk.map(x=>[x.ptk_id,x]));
const isTrue=v=>v===true||String(v).toLowerCase()==="true"||String(v)==="1";
const adminPeriod=periodStaff.find(x=>x.peran==="admin"&&isTrue(x.aktif));
const teacherAssignment=assignments.find(x=>isTrue(x.aktif)&&byId.has(x.ptk_id));
const openHomeroom=homerooms.find(x=>isTrue(x.aktif)&&periodStaff.some(p=>p.ptk_id===x.ptk_id&&String(p.paket_akses||"").toLowerCase()==="homeroom_open"));
const anyHomeroom=homerooms.find(x=>isTrue(x.aktif)&&byId.has(x.ptk_id));

if(!adminPeriod||!teacherAssignment||!anyHomeroom) throw new Error("Role fixtures missing");

const admin=byId.get(adminPeriod.ptk_id);
const teacher=byId.get(teacherAssignment.ptk_id);
const homeroom=byId.get((openHomeroom||anyHomeroom).ptk_id);

const checks=[];
function check(name,ok,detail){checks.push({name,ok:Boolean(ok),detail});}

const adminBoot=await app("/api/bootstrap",sessionCookie(admin,"admin"));
check("admin_bootstrap_200",adminBoot.r.status===200,`HTTP ${adminBoot.r.status}`);

// Admin global: sesi tanpa periode tetap bisa memuat data bila periode
// kerja dikirim eksplisit, dan tidak bisa memuat tanpa periode sama sekali.
const adminGlobalCookie=sessionCookie(admin,"admin",{academicYear:null,semester:null,scope:"global"});
const adminGlobalBoot=await app(`/api/bootstrap?academicYear=${ACADEMIC_YEAR}&semester=${SEMESTER}`,adminGlobalCookie);
check("admin_global_bootstrap_200",adminGlobalBoot.r.status===200,`HTTP ${adminGlobalBoot.r.status}`);
const adminGlobalNoPeriod=await app("/api/bootstrap",adminGlobalCookie);
check("admin_global_no_period_400",adminGlobalNoPeriod.r.status===400,`HTTP ${adminGlobalNoPeriod.r.status}`);
// Teacher tidak bisa mengganti periode lewat parameter request.
const teacherOtherPeriod=await app(`/api/bootstrap?academicYear=2025/2026&semester=2`,sessionCookie(teacher,"teacher"));
check("teacher_period_switch_403",teacherOtherPeriod.r.status===403,`HTTP ${teacherOtherPeriod.r.status}`);
check("admin_provider_supabase",adminBoot.body.database?.provider==="Supabase PostgreSQL",String(adminBoot.body.database?.provider||"missing"));
const serialized=JSON.stringify(adminBoot.body);
check("bootstrap_no_plaintext_password_fields",!serialized.includes("kata_sandi")&&!serialized.includes("password_hash")&&!serialized.includes('"password":'),"credential fields absent");

const teacherBoot=await app("/api/bootstrap",sessionCookie(teacher,"teacher"));
check("teacher_bootstrap_200",teacherBoot.r.status===200,`HTTP ${teacherBoot.r.status}`);
check("teacher_has_assignments",Array.isArray(teacherBoot.body.assignments)&&teacherBoot.body.assignments.length>0,`assignments=${teacherBoot.body.assignments?.length??"n/a"}`);

const teacherAdminAction=await app("/api/bootstrap",sessionCookie(teacher,"teacher"),{
  method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"settings"})
});
check("teacher_admin_action_403",teacherAdminAction.r.status===403,`HTTP ${teacherAdminAction.r.status}`);

const homeroomCookie=sessionCookie(homeroom,"homeroom");
const homeroomBoot=await app("/api/bootstrap",homeroomCookie);
if(openHomeroom){
  check("homeroom_open_bootstrap_200",homeroomBoot.r.status===200,`HTTP ${homeroomBoot.r.status}`);
}else{
  check("homeroom_locked_bootstrap_403",homeroomBoot.r.status===403,`HTTP ${homeroomBoot.r.status}`);
}
const homeroomScores=await app("/api/bootstrap",homeroomCookie,{
  method:"POST",headers:{"content-type":"application/json"},
  body:JSON.stringify({action:"scores",scoreItems:[{studentId:1,subjectCode:"TEST",objectiveOrder:1,tpId:"TEST",score:80}]})
});
check("homeroom_score_denied",homeroomScores.r.status===403,`HTTP ${homeroomScores.r.status}`);

console.log(JSON.stringify({ok:checks.every(c=>c.ok),period:PERIOD_ID,checks},null,2));
if(checks.some(c=>!c.ok)) process.exit(2);
