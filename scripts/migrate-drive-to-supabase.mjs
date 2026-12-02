import { mkdir, writeFile } from "node:fs/promises";

const DRIVE_URL = process.env.GOOGLE_DRIVE_DB_URL?.trim();
const DRIVE_KEY = process.env.GOOGLE_DRIVE_DB_API_KEY?.trim();
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim().replace(/\/$/, "");
const SUPABASE_KEY = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();

if (!DRIVE_URL || !DRIVE_KEY || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing env. Required: GOOGLE_DRIVE_DB_URL, GOOGLE_DRIVE_DB_API_KEY, SUPABASE_URL, SUPABASE_SECRET_KEY.");
  process.exit(1);
}

const defaultPeriods = [
  ["2025/2026", 1], ["2025/2026", 2],
  ["2026/2027", 1], ["2026/2027", 2],
  ["2027/2028", 1], ["2027/2028", 2],
];

const periods = process.env.MIGRATION_PERIODS
  ? process.env.MIGRATION_PERIODS.split(",").map((item) => {
      const [year, semester] = item.trim().split(":");
      return [year, Number(semester)];
    })
  : defaultPeriods;

const config = {
  PERIODE: { table: "periode", keys: ["periode_id"], columns: ["periode_id","tahun_ajaran","semester","label","aktif","diubah_pada"] },
  PENGATURAN: { table: "pengaturan", keys: ["periode_id"], columns: ["pengaturan_id","periode_id","nama_satuan","npsn","alamat","kepala_satuan","nip_kepala","tempat_rapor","tanggal_rapor","fitur_aktif","diubah_pada"] },
  PTK: { table: "ptk", keys: ["ptk_id"], columns: ["ptk_id","username_internal","nama_lengkap","nip","tahun_lahir","jabatan","peran_default","aktif_global","email_internal","kata_sandi","password_hash","wajib_ganti_sandi","sandi_diubah_pada","diubah_pada"] },
  PTK_PERIODE: { table: "ptk_periode", keys: ["periode_id","ptk_id"], columns: ["ptk_periode_id","periode_id","ptk_id","peran","aktif","paket_akses","diubah_pada"] },
  ROMBEL: { table: "rombel", keys: ["rombel_id"], columns: ["rombel_id","kode_rombel","program","kelas_kelompok","fase","aktif_global","diubah_pada"] },
  ROMBEL_PERIODE: { table: "rombel_periode", keys: ["periode_id","rombel_id"], columns: ["rombel_periode_id","periode_id","rombel_id","aktif","diubah_pada"] },
  WALI_KELAS: { table: "wali_kelas", keys: ["periode_id","rombel_id"], columns: ["wali_kelas_id","periode_id","rombel_id","ptk_id","aktif","diubah_pada"] },
  PESERTA_DIDIK: { table: "peserta_didik", keys: ["peserta_id"], columns: ["peserta_id","nisn","nama_lengkap","jenis_kelamin","sumber_data","aktif_global","diubah_pada"] },
  PESERTA_PERIODE: { table: "peserta_periode", keys: ["periode_id","peserta_id"], columns: ["peserta_periode_id","periode_id","peserta_id","rombel_id","program","kelas_kelompok","fase","status","sakit","izin","alpa","catatan_wali","mapel_pilihan","diubah_pada"] },
  MAPEL: { table: "mapel", keys: ["mapel_id"], columns: ["mapel_id","kode_mapel","nama_mapel","program","fase","kelompok_mapel","aktif_global","diubah_pada"] },
  MAPEL_PERIODE: { table: "mapel_periode", keys: ["periode_id","mapel_id"], columns: ["mapel_periode_id","periode_id","mapel_id","aktif","diubah_pada"] },
  PENUGASAN: { table: "penugasan", keys: ["penugasan_id"], columns: ["penugasan_id","periode_id","ptk_id","mapel_id","program","kelas_kelompok","aktif","diubah_pada"] },
  ATP_MODUL: { table: "atp_modul", keys: ["modul_id"], columns: ["modul_id","fase","nama_mapel","kode_mapel","kelas","semester","urutan_modul","judul_modul","sumber_folder","tautan_sumber"] },
  TUJUAN_PEMBELAJARAN: { table: "tujuan_pembelajaran", keys: ["tp_id"], columns: ["tp_id","modul_id","urutan_tp","kode_tp","deskripsi_tp","jp"] },
  NILAI: { table: "nilai", keys: ["periode_id","peserta_id","kode_mapel","tp_id"], columns: ["nilai_id","periode_id","peserta_id","kode_mapel","tp_id","nilai","keterangan","diubah_pada"] },
  KEHADIRAN_CATATAN: { table: "kehadiran_catatan", keys: ["periode_id","peserta_id"], columns: ["kehadiran_id","periode_id","peserta_id","sakit","izin","alpa","catatan_wali","diubah_pada"] },
  EKSTRAKURIKULER: { table: "ekstrakurikuler", keys: ["ekstrakurikuler_id"], columns: ["ekstrakurikuler_id","periode_id","peserta_id","nama_kegiatan","predikat","deskripsi","diubah_pada"] },
  KUNCI_RAPOR: { table: "kunci_rapor", keys: ["kunci_rapor_id"], columns: ["kunci_rapor_id","periode_id","peserta_id","rombel_id","terkunci","dikunci_oleh","dikunci_pada","catatan","diubah_pada"] },
};

const order = [
  "PERIODE","PTK","ROMBEL","PESERTA_DIDIK","MAPEL","ATP_MODUL","TUJUAN_PEMBELAJARAN",
  "PENGATURAN","PTK_PERIODE","ROMBEL_PERIODE","WALI_KELAS","PESERTA_PERIODE",
  "MAPEL_PERIODE","PENUGASAN","NILAI","KEHADIRAN_CATATAN","EKSTRAKURIKULER","KUNCI_RAPOR",
];

function periodId(year, semester) {
  const match = year.match(/^(\d{4})\/(\d{4})$/);
  if (!match || ![1,2].includes(semester)) throw new Error(`Invalid period ${year}:${semester}`);
  return `PER-${match[1].slice(2)}${match[2].slice(2)}-${semester}`;
}

async function driveBootstrap(year, semester) {
  const response = await fetch(DRIVE_URL, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ action: "bootstrap", periodId: periodId(year, semester), apiKey: DRIVE_KEY }),
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`Google Drive HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload.ok || !payload.data) throw new Error(payload.error || "Google Drive bootstrap failed");
  return payload.data;
}

function cleanedRow(table, row) {
  const allowed = new Set(config[table].columns);
  const clean = {};
  for (const [key, value] of Object.entries(row || {})) {
    if (allowed.has(key)) clean[key] = value;
  }
  if (table === "PESERTA_PERIODE" && clean.rombel_id === "") clean.rombel_id = null;
  if (table === "KUNCI_RAPOR") {
    if (clean.peserta_id === "") clean.peserta_id = null;
    if (clean.rombel_id === "") clean.rombel_id = null;
  }
  return clean;
}

function keyOf(table, row) {
  return config[table].keys.map((key) => String(row[key] ?? "")).join("|");
}

const merged = Object.fromEntries(Object.keys(config).map((table) => [table, new Map()]));

for (const [year, semester] of periods) {
  const currentId = periodId(year, semester);
  console.log(`Reading ${year} semester ${semester}...`);
  const data = await driveBootstrap(year, semester);
  const syntheticPeriod = {
    periode_id: currentId,
    tahun_ajaran: year,
    semester,
    label: `${year} · Semester ${semester}`,
    aktif: true,
  };
  merged.PERIODE.set(currentId, syntheticPeriod);
  for (const table of Object.keys(config)) {
    for (const raw of data[table] || []) {
      const row = cleanedRow(table, raw);
      if (!config[table].keys.every((key) => row[key] !== undefined && row[key] !== null && row[key] !== "")) continue;
      merged[table].set(keyOf(table, row), row);
    }
  }
}

// Preserve invalid legacy child rows locally instead of inventing missing master data.
const validPesertaIds = new Set(
  [...merged.PESERTA_DIDIK.values()].map((row) => String(row.peserta_id ?? "")).filter(Boolean),
);
const orphanArchive = [];
for (const table of ["PESERTA_PERIODE", "NILAI", "KEHADIRAN_CATATAN", "EKSTRAKURIKULER", "KUNCI_RAPOR"]) {
  for (const [key, row] of [...merged[table].entries()]) {
    const pesertaId = String(row.peserta_id ?? "");
    if (pesertaId && !validPesertaIds.has(pesertaId)) {
      orphanArchive.push({ table, row });
      merged[table].delete(key);
    }
  }
}
if (orphanArchive.length) {
  await mkdir(".migration", { recursive: true });
  await writeFile(
    ".migration/orphans.json",
    JSON.stringify({ generated_at: new Date().toISOString(), rows: orphanArchive }, null, 2),
    "utf8",
  );
  console.warn(`Archived and skipped ${orphanArchive.length} orphan legacy row(s) at .migration/orphans.json`);
}

async function upsertBatch(table, rows) {
  const { table: target, keys } = config[table];
  const endpoint = `${SUPABASE_URL}/rest/v1/${target}?on_conflict=${encodeURIComponent(keys.join(","))}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "content-type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase ${target} HTTP ${response.status}: ${detail}`);
  }
}

for (const table of order) {
  const rows = [...merged[table].values()];
  console.log(`${table}: ${rows.length} rows`);
  for (let index = 0; index < rows.length; index += 200) {
    await upsertBatch(table, rows.slice(index, index + 200));
  }
}

console.log("Migration Google Drive -> Supabase completed.");
