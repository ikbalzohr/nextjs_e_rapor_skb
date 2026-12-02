import { createHash } from "node:crypto";

const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const SECRET_KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
if(!SUPABASE_URL||!SECRET_KEY) throw new Error("Supabase restore regression env is incomplete");

const PERIOD_ID="PER-2627-1";
const suffix=Date.now().toString(36).toUpperCase();
const ids={
  rombel:`ROM-RST-${suffix}`,
  rombelPeriode:`RP-RST-${suffix}`,
  wali:`WK-RST-${suffix}`,
  mapel:`MAP-RST-${suffix}`,
  mapelPeriode:`MP-RST-${suffix}`,
  penugasan:`TGS-RST-${suffix}`,
  modul:`MOD-RST-${suffix}`,
  tp:`TP-RST-${suffix}`,
  peserta:`PD-RST-${suffix}`,
  pesertaPeriode:`PP-RST-${suffix}`,
  nilai:`NIL-RST-${suffix}`,
  kehadiran:`HDR-RST-${suffix}`,
  ekstra:`EKS-RST-${suffix}`,
  kunci:`KR-RST-${suffix}`,
};

function headers(extra={}){
  return {
    apikey:SECRET_KEY,
    Authorization:`Bearer ${SECRET_KEY}`,
    "content-type":"application/json",
    ...extra,
  };
}
async function get(table,query){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`,{headers:headers()});
  if(!r.ok) throw new Error(`GET ${table} HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}
async function upsert(table,pk,row){
  const qs=new URLSearchParams({on_conflict:pk});
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`,{
    method:"POST",
    headers:headers({Prefer:"resolution=merge-duplicates,return=representation"}),
    body:JSON.stringify(row),
  });
  if(!r.ok) throw new Error(`UPSERT ${table} HTTP ${r.status}: ${await r.text()}`);
  return r.json();
}
async function del(table,pk,id){
  const qs=new URLSearchParams({[pk]:`eq.${id}`});
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`,{
    method:"DELETE",
    headers:headers({Prefer:"return=minimal"}),
  });
  if(!r.ok) throw new Error(`DELETE ${table} HTTP ${r.status}: ${await r.text()}`);
}
async function one(table,pk,id){
  const qs=new URLSearchParams({select:"*",[pk]:`eq.${id}`});
  const rows=await get(table,qs.toString());
  return rows[0]||null;
}
function stable(value){
  if(Array.isArray(value)) return value.map(stable);
  if(value&&typeof value==="object"){
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));
  }
  return value;
}
function digest(value){
  return createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}

const ptkRows=await get("ptk_periode",new URLSearchParams({
  select:"ptk_id",periode_id:`eq.${PERIOD_ID}`,peran:"eq.admin",aktif:"eq.true",limit:"1",
}).toString());
if(!ptkRows.length) throw new Error("Admin PTK fixture is unavailable");
const adminPtk=ptkRows[0].ptk_id;
const now=new Date().toISOString();

const records=[
  ["rombel","rombel_id",{
    rombel_id:ids.rombel,kode_rombel:`RST-${suffix}`,program:"Paket A",kelas_kelompok:"I",
    fase:"A",aktif_global:true,diubah_pada:now,
  }],
  ["mapel","mapel_id",{
    mapel_id:ids.mapel,kode_mapel:`RST-${suffix}`,nama_mapel:`[RESTORE TEST] ${suffix}`,
    program:"Paket A",fase:"A",kelompok_mapel:"Restore Regression",aktif_global:true,diubah_pada:now,
  }],
  ["atp_modul","modul_id",{
    modul_id:ids.modul,fase:"A",nama_mapel:`[RESTORE TEST] ${suffix}`,kode_mapel:`RST-${suffix}`,
    kelas:"I",semester:"Ganjil",urutan_modul:999,judul_modul:"Restore regression",
    sumber_folder:"TEST",tautan_sumber:"",
  }],
  ["peserta_didik","peserta_id",{
    peserta_id:ids.peserta,nisn:`RST-${suffix}`,nama_lengkap:`[RESTORE TEST] ${suffix}`,
    jenis_kelamin:"L",sumber_data:"RESTORE_REGRESSION",aktif_global:true,diubah_pada:now,
  }],
  ["rombel_periode","rombel_periode_id",{
    rombel_periode_id:ids.rombelPeriode,periode_id:PERIOD_ID,rombel_id:ids.rombel,aktif:true,diubah_pada:now,
  }],
  ["mapel_periode","mapel_periode_id",{
    mapel_periode_id:ids.mapelPeriode,periode_id:PERIOD_ID,mapel_id:ids.mapel,aktif:true,diubah_pada:now,
  }],
  ["tujuan_pembelajaran","tp_id",{
    tp_id:ids.tp,modul_id:ids.modul,urutan_tp:1,kode_tp:"RST.1",
    deskripsi_tp:"Restore regression objective",jp:2,
  }],
  ["peserta_periode","peserta_periode_id",{
    peserta_periode_id:ids.pesertaPeriode,periode_id:PERIOD_ID,peserta_id:ids.peserta,rombel_id:ids.rombel,
    program:"Paket A",kelas_kelompok:"I",fase:"A",status:"Aktif",sakit:1,izin:2,alpa:0,
    catatan_wali:"Restore regression",mapel_pilihan:"",diubah_pada:now,
  }],
  ["wali_kelas","wali_kelas_id",{
    wali_kelas_id:ids.wali,periode_id:PERIOD_ID,rombel_id:ids.rombel,ptk_id:adminPtk,aktif:true,diubah_pada:now,
  }],
  ["penugasan","penugasan_id",{
    penugasan_id:ids.penugasan,periode_id:PERIOD_ID,ptk_id:adminPtk,mapel_id:ids.mapel,
    program:"Paket A",kelas_kelompok:"I",aktif:true,diubah_pada:now,
  }],
  ["nilai","nilai_id",{
    nilai_id:ids.nilai,periode_id:PERIOD_ID,peserta_id:ids.peserta,kode_mapel:`RST-${suffix}`,
    tp_id:ids.tp,nilai:88,keterangan:"Restore regression",diubah_pada:now,
  }],
  ["kehadiran_catatan","kehadiran_id",{
    kehadiran_id:ids.kehadiran,periode_id:PERIOD_ID,peserta_id:ids.peserta,sakit:1,izin:2,alpa:0,
    catatan_wali:"Restore regression",diubah_pada:now,
  }],
  ["ekstrakurikuler","ekstrakurikuler_id",{
    ekstrakurikuler_id:ids.ekstra,periode_id:PERIOD_ID,peserta_id:ids.peserta,nama_kegiatan:"Restore Test",
    predikat:"Baik",deskripsi:"Restore regression",diubah_pada:now,
  }],
  ["kunci_rapor","kunci_rapor_id",{
    kunci_rapor_id:ids.kunci,periode_id:PERIOD_ID,peserta_id:ids.peserta,rombel_id:null,terkunci:false,
    dikunci_oleh:adminPtk,dikunci_pada:now,catatan:"Restore regression",diubah_pada:now,
  }],
];

const deleteOrder=[...records].reverse();
const checks=[];
const check=(name,ok,detail="")=>{
  checks.push({name,ok:Boolean(ok),detail});
  if(!ok) throw new Error(`${name}: ${detail}`);
};

async function cleanup(){
  for(const [table,pk,row] of deleteOrder){
    try{await del(table,pk,row[pk])}catch{}
  }
}

try{
  await cleanup();

  for(const [table,pk,row] of records) await upsert(table,pk,row);
  const backup={};
  for(const [table,pk,row] of records){
    const read=await one(table,pk,row[pk]);
    check(`backup_read_${table}`,Boolean(read));
    backup[table]=read;
  }
  const backupDigest=digest(backup);

  for(const [table,pk,row] of deleteOrder) await del(table,pk,row[pk]);
  for(const [table,pk,row] of records){
    check(`deleted_${table}`,!(await one(table,pk,row[pk])));
  }

  for(const [table,pk] of records) await upsert(table,pk,backup[table]);
  const restored={};
  for(const [table,pk,row] of records){
    const read=await one(table,pk,row[pk]);
    check(`restored_${table}`,Boolean(read));
    restored[table]=read;
  }
  const restoredDigest=digest(restored);
  check("restore_digest_matches",restoredDigest===backupDigest,`${backupDigest} != ${restoredDigest}`);

  console.log(JSON.stringify({
    ok:true,
    testId:suffix,
    tables:records.map(([table])=>table),
    backupDigest,
    restoredDigest,
    checks,
  },null,2));
}finally{
  await cleanup();
}
