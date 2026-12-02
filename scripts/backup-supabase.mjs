import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { mkdir, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const SECRET_KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
if(!SUPABASE_URL||!SECRET_KEY) throw new Error("Supabase backup env is incomplete");

const TABLES=[
  ["periode","periode_id"],
  ["pengaturan","pengaturan_id"],
  ["ptk","ptk_id"],
  ["ptk_periode","ptk_periode_id"],
  ["rombel","rombel_id"],
  ["rombel_periode","rombel_periode_id"],
  ["wali_kelas","wali_kelas_id"],
  ["peserta_didik","peserta_id"],
  ["peserta_periode","peserta_periode_id"],
  ["mapel","mapel_id"],
  ["mapel_periode","mapel_periode_id"],
  ["penugasan","penugasan_id"],
  ["atp_modul","modul_id"],
  ["tujuan_pembelajaran","tp_id"],
  ["nilai","nilai_id"],
  ["kehadiran_catatan","kehadiran_id"],
  ["ekstrakurikuler","ekstrakurikuler_id"],
  ["kunci_rapor","kunci_rapor_id"],
];

async function fetchPage(table,key,offset,limit=1000){
  const qs=new URLSearchParams({select:"*",order:`${key}.asc`});
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`,{
    headers:{
      apikey:SECRET_KEY,
      Authorization:`Bearer ${SECRET_KEY}`,
      Range:`${offset}-${offset+limit-1}`,
    },
  });
  if(!r.ok) throw new Error(`Backup ${table} HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}

async function fetchAll(table,key){
  const rows=[];
  for(let offset=0;;offset+=1000){
    const page=await fetchPage(table,key,offset);
    rows.push(...page);
    if(page.length<1000) break;
  }
  return rows;
}

const createdAt=new Date().toISOString();
const stamp=createdAt.replace(/[:.]/g,"-");
const data={};
const counts={};
for(const [table,key] of TABLES){
  const rows=await fetchAll(table,key);
  data[table]=rows;
  counts[table]=rows.length;
}

const migrations=(await readdir("supabase/migrations"))
  .filter(name=>name.endsWith(".sql"))
  .sort();

const payload={
  format:"erapor-supabase-logical-backup",
  version:1,
  createdAt,
  supabaseHost:new URL(SUPABASE_URL).host,
  migrations,
  counts,
  data,
};

const raw=Buffer.from(JSON.stringify(payload));
const gz=gzipSync(raw,{level:9});
const sha256=createHash("sha256").update(gz).digest("hex");
const dir=join(".migration","backups");
await mkdir(dir,{recursive:true});
const backupName=`supabase-logical-${stamp}.json.gz`;
const manifestName=`supabase-logical-${stamp}.manifest.json`;
await writeFile(join(dir,backupName),gz);
await writeFile(join(dir,manifestName),JSON.stringify({
  format:payload.format,
  version:payload.version,
  createdAt,
  backupFile:backupName,
  compressedBytes:gz.length,
  uncompressedBytes:raw.length,
  sha256,
  migrations,
  counts,
  totalRows:Object.values(counts).reduce((a,b)=>a+b,0),
},null,2));

console.log(JSON.stringify({
  ok:true,
  backup:`.migration/backups/${backupName}`,
  manifest:`.migration/backups/${manifestName}`,
  compressedBytes:gz.length,
  sha256,
  counts,
  totalRows:Object.values(counts).reduce((a,b)=>a+b,0),
},null,2));
