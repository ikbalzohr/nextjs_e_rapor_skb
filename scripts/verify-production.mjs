const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").trim().replace(/\/$/,"");
const SECRET=(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();

if(!SUPABASE_URL||!SECRET) throw new Error("Supabase server env belum lengkap.");

const openapiResponse=await fetch(SUPABASE_URL+"/rest/v1/",{
  headers:{apikey:SECRET,Accept:"application/openapi+json"}
});
if(!openapiResponse.ok) throw new Error("OpenAPI HTTP "+openapiResponse.status+": "+(await openapiResponse.text()));
const openapi=await openapiResponse.json();
const ptk=openapi.definitions?.ptk||openapi.components?.schemas?.ptk||{};
const required=Array.isArray(ptk.required)?ptk.required:[];
const props=ptk.properties||{};

const rpc=await fetch(SUPABASE_URL+"/rest/v1/rpc/erapor_apply_operations",{
  method:"POST",
  headers:{apikey:SECRET,"content-type":"application/json"},
  body:JSON.stringify({operations:[]})
});

const checks={
  password_hash_not_null: required.includes("password_hash"),
  kata_sandi_retired_comment: String(props.kata_sandi?.description||"").toLowerCase().includes("retired legacy"),
  atomic_rpc_available: rpc.ok,
};

console.log(JSON.stringify({
  ok:Object.values(checks).every(Boolean),
  checks,
  rpc_status:rpc.status,
  pending_migrations:Object.values(checks).every(Boolean)?[]:[
    "supabase/migrations/20260922184000_auth_hardening.sql",
    "supabase/migrations/20260922185000_atomic_operations.sql"
  ]
},null,2));

if(!Object.values(checks).every(Boolean)) process.exit(2);
