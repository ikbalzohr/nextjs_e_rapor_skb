const token=String(process.env.SUPABASE_ACCESS_TOKEN||"").trim();
const ref=String(process.env.SUPABASE_PROJECT_REF||"rkrniqhgdkdlpftlpaxk").trim();

if(!token) throw new Error("SUPABASE_ACCESS_TOKEN belum dikonfigurasi.");

const summary={ok:true,project_ref:ref,advisors:{}};

for(const type of ["security","performance"]){
  const response=await fetch(`https://api.supabase.com/v1/projects/${ref}/advisors/${type}`,{
    headers:{Authorization:`Bearer ${token}`,"content-type":"application/json"}
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
    summary.ok=false;
    summary.advisors[type]={status:response.status,error:"advisor request failed"};
    continue;
  }
  const lints=Array.isArray(payload.lints)?payload.lints:[];
  const important=lints
    .filter((item)=>["ERROR","WARN","WARNING"].includes(String(item.level||"").toUpperCase()))
    .map((item)=>({
      name:item.name,
      level:item.level,
      title:item.title,
      schema:item.metadata?.schema||null,
      entity:item.metadata?.name||item.metadata?.entity||null
    }));
  summary.advisors[type]={status:response.status,total:lints.length,important};
  if(important.length) summary.ok=false;
}

console.log(JSON.stringify(summary,null,2));
if(!summary.ok) process.exit(2);
