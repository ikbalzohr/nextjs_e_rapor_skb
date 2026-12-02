import { createHmac } from "node:crypto";

const BASE=(process.env.ERAPOR_BASE_URL||"http://localhost:3000").replace(/\/$/,"");
const SUPABASE_URL=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"");
const SECRET_KEY=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||"";
const SESSION_SECRET=(process.env.SESSION_SECRET||"").trim();
const ACADEMIC_YEAR="2026/2027";
const SEMESTER=1;
const PERIOD_ID="PER-2627-1";

if(!SUPABASE_URL||!SECRET_KEY||SESSION_SECRET.length<32) throw new Error("Required test env missing");

const suffix=Date.now().toString(36).toUpperCase();
const testName=`[TEST] Regression ${suffix}`;
const testNisn=`TEST-${suffix}`;
const testRombelCode=`RG-${suffix}`;
const testClass=`TEST-${suffix}`;
const testSubjectCode=`TST-${suffix}`;
const testSubjectName=`[TEST] Mapel ${suffix}`;
const lockId=`KR-${PERIOD_ID}`;

function numericId(value){
  const m=String(value||"").match(/(\d+)$/);
  return m?Number(m[1]):0;
}
function isTrue(v){ return v===true||String(v).toLowerCase()==="true"||String(v)==="1"; }

async function rest(table,{method="GET",query="",body}={}){
  const url=`${SUPABASE_URL}/rest/v1/${table}${query?`?${query}`:""}`;
  const headers={
    apikey:SECRET_KEY,
    Authorization:`Bearer ${SECRET_KEY}`,
    "content-type":"application/json",
  };
  if(method==="POST") headers.Prefer="return=representation,resolution=merge-duplicates";
  if(method==="PATCH") headers.Prefer="return=representation";
  const r=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const raw=await r.text();
  let data=null; try{data=raw?JSON.parse(raw):null}catch{data=raw}
  if(!r.ok) throw new Error(`${method} ${table} HTTP ${r.status}: ${raw}`);
  return data;
}

async function db(table,query=""){ return rest(table,{query}); }

function sessionCookie(ptk){
  const payloadObj={
    userId:numericId(ptk.ptk_id),
    username:ptk.username_internal,
    name:ptk.nama_lengkap,
    email:ptk.email_internal||"",
    nip:ptk.nip||"",
    academicYear:ACADEMIC_YEAR,
    semester:SEMESTER,
    role:"admin",
    expiresAt:Date.now()+60*60*1000,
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

async function post(cookie,payload){
  return app("/api/bootstrap",cookie,{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify(payload),
  });
}

const ptk=await db("ptk","select=ptk_id,username_internal,nama_lengkap,email_internal,nip");
const periodStaff=await db("ptk_periode",`select=ptk_id,peran,aktif&periode_id=eq.${PERIOD_ID}`);
const adminPeriod=periodStaff.find(x=>x.peran==="admin"&&isTrue(x.aktif));
if(!adminPeriod) throw new Error("Admin fixture missing");
const admin=ptk.find(x=>x.ptk_id===adminPeriod.ptk_id);
if(!admin) throw new Error("Admin PTK missing");
const cookie=sessionCookie(admin);

const teacherPeriod=periodStaff.find(x=>x.peran==="teacher"&&isTrue(x.aktif));
const teacher=teacherPeriod?ptk.find(x=>x.ptk_id===teacherPeriod.ptk_id):null;
if(!teacher) throw new Error("Teacher fixture missing");

const originalLocks=await db("kunci_rapor",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=is.null&rombel_id=is.null`);
const originalLock=originalLocks[0]||null;

let participantId="";
let participantNumeric=0;
let rombelId="";
let rombelNumeric=0;
let subjectId="";
let subjectNumeric=0;
let assignmentId="";
let assignmentNumeric=0;
let scoreId="";
const checks=[];
function check(name,ok,detail){ checks.push({name,ok:Boolean(ok),detail}); if(!ok) throw new Error(`${name}: ${detail}`); }

async function cleanup(){
  const safe=async(fn)=>{try{await fn()}catch{}};
  if(assignmentId) await safe(()=>rest("penugasan",{method:"DELETE",query:`penugasan_id=eq.${encodeURIComponent(assignmentId)}`}));
  if(subjectId){
    await safe(()=>rest("mapel_periode",{method:"DELETE",query:`mapel_id=eq.${encodeURIComponent(subjectId)}`}));
    await safe(()=>rest("mapel",{method:"DELETE",query:`mapel_id=eq.${encodeURIComponent(subjectId)}`}));
  }
  if(rombelId){
    await safe(()=>rest("wali_kelas",{method:"DELETE",query:`rombel_id=eq.${encodeURIComponent(rombelId)}`}));
    await safe(()=>rest("rombel_periode",{method:"DELETE",query:`rombel_id=eq.${encodeURIComponent(rombelId)}`}));
    await safe(()=>rest("rombel",{method:"DELETE",query:`rombel_id=eq.${encodeURIComponent(rombelId)}`}));
  }
  if(participantId){
    await safe(()=>rest("nilai",{method:"DELETE",query:`peserta_id=eq.${encodeURIComponent(participantId)}`}));
    await safe(()=>rest("kehadiran_catatan",{method:"DELETE",query:`peserta_id=eq.${encodeURIComponent(participantId)}`}));
    await safe(()=>rest("ekstrakurikuler",{method:"DELETE",query:`peserta_id=eq.${encodeURIComponent(participantId)}`}));
    await safe(()=>rest("peserta_periode",{method:"DELETE",query:`peserta_id=eq.${encodeURIComponent(participantId)}`}));
    await safe(()=>rest("peserta_didik",{method:"DELETE",query:`peserta_id=eq.${encodeURIComponent(participantId)}`}));
  }
  if(originalLock){
    await safe(()=>rest("kunci_rapor",{method:"PATCH",query:`kunci_rapor_id=eq.${encodeURIComponent(originalLock.kunci_rapor_id)}`,body:originalLock}));
    if(originalLock.kunci_rapor_id!==lockId) await safe(()=>rest("kunci_rapor",{method:"DELETE",query:`kunci_rapor_id=eq.${encodeURIComponent(lockId)}`}));
  }else{
    await safe(()=>rest("kunci_rapor",{method:"DELETE",query:`kunci_rapor_id=eq.${encodeURIComponent(lockId)}`}));
  }
}

try{
  const unlock=await post(cookie,{action:"reportLock",reportLocked:false,reportLockNote:"Regression preflight"});
  check("preflight_unlock_200",unlock.r.status===200,`HTTP ${unlock.r.status}`);

  const createGroup=await post(cookie,{action:"upsertClassGroup",classGroup:{
    code:testRombelCode,program:"Paket A",className:testClass,phase:"A",isActive:true,
  }});
  check("create_class_group_200",createGroup.r.status===200,`HTTP ${createGroup.r.status}`);
  rombelNumeric=Number(createGroup.body.classGroupId||0);
  let rows=await db("rombel",`select=*&kode_rombel=eq.${encodeURIComponent(testRombelCode)}`);
  check("class_group_read_back",rows.length===1,`rows=${rows.length}`);
  rombelId=rows[0].rombel_id;

  const createSubject=await post(cookie,{action:"upsertSubject",subject:{
    code:testSubjectCode,name:testSubjectName,program:"Paket A",phase:"A",groupName:"Regression",isActive:true,
  }});
  check("create_subject_200",createSubject.r.status===200,`HTTP ${createSubject.r.status}`);
  subjectNumeric=Number(createSubject.body.subjectId||0);
  rows=await db("mapel",`select=*&kode_mapel=eq.${encodeURIComponent(testSubjectCode)}`);
  check("subject_read_back",rows.length===1,`rows=${rows.length}`);
  subjectId=rows[0].mapel_id;

  const createAssignment=await post(cookie,{action:"upsertAssignment",assignment:{
    userId:numericId(teacher.ptk_id),subjectId:subjectNumeric,className:testClass,
  }});
  check("create_assignment_200",createAssignment.r.status===200,`HTTP ${createAssignment.r.status}`);
  assignmentNumeric=Number(createAssignment.body.assignmentId||0);
  rows=await db("penugasan",`select=*&periode_id=eq.${PERIOD_ID}&mapel_id=eq.${encodeURIComponent(subjectId)}&kelas_kelompok=eq.${encodeURIComponent(testClass)}`);
  check("assignment_read_back",rows.length===1,`rows=${rows.length}`);
  assignmentId=rows[0].penugasan_id;

  const createStudent=await post(cookie,{action:"sync",student:{
    nisn:testNisn,name:testName,program:"Paket A",className:"I",phase:"A",gender:"L",status:"Aktif",
    sick:0,permit:0,absent:0,note:"",scores:[0,0,0,0],
  }});
  check("create_student_200",createStudent.r.status===200,`HTTP ${createStudent.r.status}`);
  rows=await db("peserta_didik",`select=*&nisn=eq.${encodeURIComponent(testNisn)}`);
  check("student_master_read_back",rows.length===1,`rows=${rows.length}`);
  participantId=rows[0].peserta_id;
  participantNumeric=numericId(participantId);
  let periodRows=await db("peserta_periode",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}`);
  check("student_period_read_back",periodRows.length===1,`rows=${periodRows.length}`);

  const attendanceNote=`Regression attendance ${suffix}`;
  const attendance=await post(cookie,{action:"attendance",students:[{
    id:participantNumeric,nisn:testNisn,name:testName,program:"Paket A",className:"I",phase:"A",gender:"L",status:"Aktif",
    sick:2,permit:1,absent:0,note:attendanceNote,scores:[0,0,0,0],
  }]});
  check("attendance_write_200",attendance.r.status===200,`HTTP ${attendance.r.status}`);
  let attendanceRows=await db("kehadiran_catatan",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}`);
  check("attendance_read_back",attendanceRows.length===1&&attendanceRows[0].sakit===2&&attendanceRows[0].izin===1&&attendanceRows[0].catatan_wali===attendanceNote,JSON.stringify(attendanceRows[0]||{}));

  const modules=await db("atp_modul","select=modul_id,kode_mapel,fase,kelas,semester&fase=eq.A&kelas=eq.I&semester=eq.Ganjil&limit=1");
  check("score_fixture_module",modules.length===1,`modules=${modules.length}`);
  const atpModule=modules[0];
  const tps=await db("tujuan_pembelajaran",`select=tp_id,urutan_tp&modul_id=eq.${encodeURIComponent(atpModule.modul_id)}&order=urutan_tp.asc&limit=1`);
  check("score_fixture_tp",tps.length===1,`tp=${tps.length}`);
  const tp=tps[0];

  const score=await post(cookie,{action:"scores",scoreItems:[{
    studentId:participantNumeric,subjectCode:atpModule.kode_mapel,objectiveOrder:tp.urutan_tp,tpId:tp.tp_id,score:87,
  }]});
  check("score_write_200",score.r.status===200,`HTTP ${score.r.status}`);
  let scoreRows=await db("nilai",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}&kode_mapel=eq.${encodeURIComponent(atpModule.kode_mapel)}&tp_id=eq.${encodeURIComponent(tp.tp_id)}`);
  check("score_read_back",scoreRows.length===1&&Number(scoreRows[0].nilai)===87,JSON.stringify(scoreRows[0]||{}));
  scoreId=scoreRows[0].nilai_id;

  const lock=await post(cookie,{action:"reportLock",reportLocked:true,reportLockNote:`Regression lock ${suffix}`});
  check("report_lock_200",lock.r.status===200,`HTTP ${lock.r.status}`);
  const bootLocked=await app("/api/bootstrap",cookie);
  check("bootstrap_reports_locked",bootLocked.r.status===200&&bootLocked.body.reportLock?.locked===true,`HTTP ${bootLocked.r.status}, locked=${bootLocked.body.reportLock?.locked}`);

  const blockedScore=await post(cookie,{action:"scores",scoreItems:[{
    studentId:participantNumeric,subjectCode:atpModule.kode_mapel,objectiveOrder:tp.urutan_tp,tpId:tp.tp_id,score:88,
  }]});
  check("locked_score_rejected_423",blockedScore.r.status===423,`HTTP ${blockedScore.r.status}`);
  scoreRows=await db("nilai",`select=nilai&nilai_id=eq.${encodeURIComponent(scoreId)}`);
  check("locked_score_not_changed",scoreRows.length===1&&Number(scoreRows[0].nilai)===87,JSON.stringify(scoreRows[0]||{}));

  const blockedAttendance=await post(cookie,{action:"attendance",students:[{
    id:participantNumeric,nisn:testNisn,name:testName,program:"Paket A",className:"I",phase:"A",gender:"L",status:"Aktif",
    sick:9,permit:9,absent:9,note:"SHOULD_NOT_WRITE",scores:[0,0,0,0],
  }]});
  check("locked_attendance_rejected_423",blockedAttendance.r.status===423,`HTTP ${blockedAttendance.r.status}`);
  attendanceRows=await db("kehadiran_catatan",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}`);
  check("locked_attendance_not_changed",attendanceRows[0]?.catatan_wali===attendanceNote&&attendanceRows[0]?.sakit===2,JSON.stringify(attendanceRows[0]||{}));

  const unlockAgain=await post(cookie,{action:"reportLock",reportLocked:false,reportLockNote:`Regression unlock ${suffix}`});
  check("report_unlock_200",unlockAgain.r.status===200,`HTTP ${unlockAgain.r.status}`);

  const afterUnlockNote=`Regression after unlock ${suffix}`;
  const afterUnlock=await post(cookie,{action:"attendance",students:[{
    id:participantNumeric,nisn:testNisn,name:testName,program:"Paket A",className:"I",phase:"A",gender:"L",status:"Aktif",
    sick:3,permit:1,absent:0,note:afterUnlockNote,scores:[0,0,0,0],
  }]});
  check("write_resumes_after_unlock",afterUnlock.r.status===200,`HTTP ${afterUnlock.r.status}`);
  attendanceRows=await db("kehadiran_catatan",`select=*&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}`);
  check("after_unlock_read_back",attendanceRows[0]?.catatan_wali===afterUnlockNote&&attendanceRows[0]?.sakit===3,JSON.stringify(attendanceRows[0]||{}));

  const deleteAssignment=await post(cookie,{action:"deleteAssignment",assignmentId:assignmentNumeric});
  check("delete_assignment_200",deleteAssignment.r.status===200,`HTTP ${deleteAssignment.r.status}`);
  rows=await db("penugasan",`select=penugasan_id&penugasan_id=eq.${encodeURIComponent(assignmentId)}`);
  check("assignment_deleted",rows.length===0,`rows=${rows.length}`);
  assignmentId="";

  const deleteSubject=await post(cookie,{action:"deleteSubject",subject:{id:subjectNumeric}});
  check("delete_subject_period_200",deleteSubject.r.status===200,`HTTP ${deleteSubject.r.status}`);
  rows=await db("mapel_periode",`select=mapel_id&periode_id=eq.${PERIOD_ID}&mapel_id=eq.${encodeURIComponent(subjectId)}`);
  check("subject_period_deleted",rows.length===0,`rows=${rows.length}`);

  const deleteGroup=await post(cookie,{action:"deleteClassGroup",classGroupId:rombelNumeric});
  check("delete_class_group_period_200",deleteGroup.r.status===200,`HTTP ${deleteGroup.r.status}`);
  rows=await db("rombel_periode",`select=rombel_id&periode_id=eq.${PERIOD_ID}&rombel_id=eq.${encodeURIComponent(rombelId)}`);
  check("class_group_period_deleted",rows.length===0,`rows=${rows.length}`);

  const deleteStudent=await post(cookie,{action:"deleteStudent",studentId:participantNumeric});
  check("delete_student_period_200",deleteStudent.r.status===200,`HTTP ${deleteStudent.r.status}`);
  periodRows=await db("peserta_periode",`select=peserta_id&periode_id=eq.${PERIOD_ID}&peserta_id=eq.${encodeURIComponent(participantId)}`);
  check("student_period_deleted",periodRows.length===0,`rows=${periodRows.length}`);

  console.log(JSON.stringify({ok:true,period:PERIOD_ID,test_id:suffix,checks},null,2));
}catch(error){
  console.error(JSON.stringify({ok:false,period:PERIOD_ID,test_id:suffix,error:error instanceof Error?error.message:String(error),checks},null,2));
  process.exitCode=2;
}finally{
  await cleanup();
}
