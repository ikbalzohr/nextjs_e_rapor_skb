const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").trim().replace(/\/$/,"");
const SECRET=(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
const PUBLISHABLE=(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||"").trim();

if(!SUPABASE_URL||!SECRET) throw new Error("Supabase server env belum lengkap.");

const tables=["periode","pengaturan","ptk","ptk_periode","rombel","rombel_periode","wali_kelas","peserta_didik","peserta_periode","mapel","mapel_periode","penugasan","atp_modul","tujuan_pembelajaran","nilai","kehadiran_catatan","ekstrakurikuler","kunci_rapor"];

async function countTable(table){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`,{headers:{apikey:SECRET,Prefer:"count=exact",Range:"0-0"}});
  if(!r.ok) throw new Error(`${table} HTTP ${r.status}: ${await r.text()}`);
  const cr=r.headers.get("content-range")||"";
  return Number(cr.split("/")[1]||0);
}

const counts={};
for(const table of tables) counts[table]=await countTable(table);

const ptkResponse=await fetch(`${SUPABASE_URL}/rest/v1/ptk?select=ptk_id,kata_sandi,password_hash,wajib_ganti_sandi`,{headers:{apikey:SECRET}});
if(!ptkResponse.ok) throw new Error(await ptkResponse.text());
const ptk=await ptkResponse.json();
const plaintext=ptk.filter(row=>String(row.kata_sandi||"").trim()).length;
const missingHash=ptk.filter(row=>!String(row.password_hash||"").trim()).length;
const invalidHash=ptk.filter(row=>!String(row.password_hash||"").startsWith("pbkdf2$")).length;

let publicProtected=true;
let publishableStatus=null;
if(PUBLISHABLE){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/ptk?select=ptk_id&limit=1`,{headers:{apikey:PUBLISHABLE}});
  publishableStatus=r.status;
  publicProtected=!r.ok;
}

const rpc=await fetch(`${SUPABASE_URL}/rest/v1/rpc/erapor_apply_operations`,{
  method:"POST",
  headers:{apikey:SECRET,"content-type":"application/json"},
  body:JSON.stringify({operations:[]})
});
const atomicRpcAvailable=rpc.ok;

console.log(JSON.stringify({
  ok: plaintext===0&&missingHash===0&&invalidHash===0&&publicProtected,
  counts,
  credentials:{ptk_total:ptk.length,plaintext_remaining:plaintext,hash_missing:missingHash,invalid_hash:invalidHash},
  security:{publishable_status:publishableStatus,public_tables_protected:publicProtected},
  atomic_rpc:{available:atomicRpcAvailable,status:rpc.status}
},null,2));

if(plaintext||missingHash||invalidHash||!publicProtected) process.exit(2);
