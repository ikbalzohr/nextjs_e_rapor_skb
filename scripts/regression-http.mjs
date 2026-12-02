const BASE=(process.env.ERAPOR_BASE_URL||"http://localhost:3000").replace(/\/$/,"");

async function json(path,options){
  const response=await fetch(BASE+path,options);
  let payload={};
  try{payload=await response.json();}catch{}
  return {response,payload};
}

const results=[];
function check(name,condition,detail){
  results.push({name,ok:Boolean(condition),detail});
}

const home=await fetch(BASE+"/");
check("home_200",home.status===200,`HTTP ${home.status}`);

const health=await json("/api/health");
check("health_200",health.response.status===200,`HTTP ${health.response.status}`);
check("health_ok",health.payload.ok===true,String(health.payload.ok));
check("health_supabase",health.payload.database==="Supabase PostgreSQL",String(health.payload.database||"missing"));

const periodsResult=await json("/api/periods");
const periods=periodsResult.payload.periods||[];
check("periods_200",periodsResult.response.status===200,`HTTP ${periodsResult.response.status}`);
check("periods_nonempty",Array.isArray(periods)&&periods.length>0,`${periods.length} periods`);
check("health_period_count_matches",Number(health.payload.periodCount)===periods.length,`health=${health.payload.periodCount}, api=${periods.length}`);

for(const period of periods){
  for(const role of ["admin","teacher","homeroom"]){
    const qs=new URLSearchParams({academicYear:period.academicYear,semester:String(period.semester),role});
    const accounts=await json("/api/auth/accounts?"+qs);
    check(`period_scope_${period.academicYear.replace("/","-")}_s${period.semester}_${role}`,accounts.response.status===200,`HTTP ${accounts.response.status}, count=${accounts.payload.accounts?.length??"n/a"}`);
  }
}

const invalidPeriod=await json("/api/auth/accounts?academicYear=2099%2F2100&semester=1&role=admin");
check("invalid_period_400",invalidPeriod.response.status===400,`HTTP ${invalidPeriod.response.status}`);

const preferred=periods.find(p=>p.academicYear==="2026/2027"&&Number(p.semester)===1)||periods[0];
if(preferred){
  for(const role of ["admin","teacher","homeroom"]){
    const qs=new URLSearchParams({academicYear:preferred.academicYear,semester:String(preferred.semester),role});
    const accounts=await json("/api/auth/accounts?"+qs);
    check(`accounts_${role}_200`,accounts.response.status===200,`HTTP ${accounts.response.status}, count=${accounts.payload.accounts?.length??"n/a"}`);
  }
  const adminQs=new URLSearchParams({academicYear:preferred.academicYear,semester:String(preferred.semester),role:"admin"});
  const adminAccounts=await json("/api/auth/accounts?"+adminQs);
  const username=adminAccounts.payload.accounts?.[0]?.username;
  if(username){
    const invalid=await json("/api/auth/login",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({username,password:"__invalid_regression_password__",academicYear:preferred.academicYear,semester:Number(preferred.semester),role:"admin"})
    });
    check("invalid_login_401",invalid.response.status===401,`HTTP ${invalid.response.status}`);
  }else{
    check("admin_account_available",false,"no admin account");
  }
}

const session=await json("/api/auth/session");
check("logged_out_session_401",session.response.status===401,`HTTP ${session.response.status}`);
const bootstrap=await json("/api/bootstrap");
check("unauth_bootstrap_401",bootstrap.response.status===401,`HTTP ${bootstrap.response.status}`);

console.log(JSON.stringify({ok:results.every(r=>r.ok),base:BASE,results},null,2));
if(results.some(r=>!r.ok)) process.exit(2);
