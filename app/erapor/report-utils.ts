import { religionSubjectCode, religionSubjectName } from "./student-utils.ts";
import type { Student } from "./types";

export type ReportSubjectDefinition = {
  code: string;
  name: string;
  groupName: "Mata Pelajaran Wajib" | "Mata Pelajaran Pilihan" | "Pemberdayaan dan Keterampilan" | "Muatan Lokal";
  sourceCodes?: string[];
};

export const reportSubject = (
  code: string,
  name: string,
  groupName: ReportSubjectDefinition["groupName"] = "Mata Pelajaran Wajib",
  sourceCodes?: string[],
): ReportSubjectDefinition => ({ code, name, groupName, sourceCodes });

export const PACKAGE_C_CHOICE_CATALOG: ReportSubjectDefinition[] = [
  reportSubject("C-ANT", "Antropologi", "Mata Pelajaran Pilihan"),
  reportSubject("C-BARB", "Bahasa Arab", "Mata Pelajaran Pilihan"),
  reportSubject("C-BINDL", "Bahasa Indonesia Tingkat Lanjut", "Mata Pelajaran Pilihan"),
  reportSubject("C-BINGL", "Bahasa Inggris Tingkat Lanjut", "Mata Pelajaran Pilihan"),
  reportSubject("C-BJPG", "Bahasa Jepang", "Mata Pelajaran Pilihan"),
  reportSubject("C-BJRM", "Bahasa Jerman", "Mata Pelajaran Pilihan"),
  reportSubject("C-BKOR", "Bahasa Korea", "Mata Pelajaran Pilihan"),
  reportSubject("C-BMAN", "Bahasa Mandarin", "Mata Pelajaran Pilihan"),
  reportSubject("C-BPRC", "Bahasa Prancis", "Mata Pelajaran Pilihan"),
  reportSubject("C-BIO", "Biologi", "Mata Pelajaran Pilihan"),
  reportSubject("C-EKO", "Ekonomi", "Mata Pelajaran Pilihan"),
  reportSubject("C-FIS", "Fisika", "Mata Pelajaran Pilihan"),
  reportSubject("C-GEO", "Geografi", "Mata Pelajaran Pilihan"),
  reportSubject("C-INF", "Informatika", "Mata Pelajaran Pilihan"),
  reportSubject("C-KIM", "Kimia", "Mata Pelajaran Pilihan"),
  reportSubject("C-MTKL", "Matematika Tingkat Lanjut", "Mata Pelajaran Pilihan"),
  reportSubject("C-SEJMIN", "Sejarah Tingkat Lanjut", "Mata Pelajaran Pilihan"),
  reportSubject("C-SOS", "Sosiologi", "Mata Pelajaran Pilihan"),
];

/**
 * Tahun ajaran lama dengan dua mapel Sejarah Paket C terpisah
 * (permintaan tutor 2026-12-18, ditegaskan 2026-12-23): pada
 * 2024/2025 dan 2025/2026 belum ada pembagian Sejarah Wajib
 * (Kelas X) / Sejarah Tingkat Lanjut (XI/XII); yang ada Sejarah
 * Indonesia (C-SEJIND, Kelas XI/XII) dan Sejarah Peminatan
 * (C-SEJMIN, Kelas X/XI/XII), tampil terpisah di semua konteks
 * periode itu. Tahun ajaran 2026/2027 dan sesudahnya tetap Sejarah
 * Wajib / Tingkat Lanjut. Kode mapel dan nama tersimpan di database
 * tidak diganti, sehingga nilai dan ATP tetap menyambung; tidak ada
 * mapel ganda baru.
 */
export const SEJARAH_PEMINATAN_ACADEMIC_YEARS = ["2024/2025", "2025/2026"];

export function isSejarahPeminatanYear(academicYear?: string): boolean {
  return academicYear !== undefined && SEJARAH_PEMINATAN_ACADEMIC_YEARS.includes(academicYear);
}

/**
 * Nama mapel yang ditampilkan dalam konteks kelas/fase dan tahun
 * ajaran tertentu. C-SEJMIN adalah satu mapel untuk dua lingkup: di
 * Kelas X (Fase E) namanya "Sejarah Wajib" (seperti baris rapornya), di
 * Kelas XI/XII (Fase F) tetap "Sejarah Tingkat Lanjut" sebagai mapel
 * pilihan. Pada tahun ajaran lama (lihat isSejarahPeminatanYear)
 * C-SEJIND tampil "Sejarah Indonesia" dan C-SEJMIN tampil "Sejarah
 * Peminatan". Nama mapel di
 * database tidak diganti; yang berubah hanya tampilan (Input Nilai,
 * Bank TP, Rekap, Nilai Akhir, ledger, rapor/PDF, impor Excel, dsb.).
 * Konteks boleh berupa kelas ("X") atau fase ("E").
 */
export function subjectDisplayName(code: string, name: string, gradeOrPhase?: string, academicYear?: string): string {
  if (isSejarahPeminatanYear(academicYear)) {
    if (code === "C-SEJIND") return "Sejarah Indonesia";
    if (code === "C-SEJMIN") return "Sejarah Peminatan";
  }
  if (code === "C-SEJMIN" && (gradeOrPhase === "X" || gradeOrPhase === "E")) {
    return "Sejarah Wajib";
  }
  return name;
}

// Baris agama mengikuti agama peserta didik (bawaan Islam): peserta
// Islam memakai mapel PABP, peserta Kristen/Katolik/Hindu/Buddha/Khonghucu
// memakai mapel agamanya masing-masing, sehingga rapor tidak pernah
// menampilkan nilai agama lain. Nama baris memakai nama lengkap per
// agama ("Pendidikan Agama Islam dan Budi Pekerti", dst.) agar sejajar
// antaragama.
export function curriculumForStudent(student: Student, offeredElectiveCodes: string[] = [], academicYear?: string): ReportSubjectDefinition[] {
  const sejarahPeminatanYear = isSejarahPeminatanYear(academicYear);
  const prefix = student.program === "Paket A" ? "A" : student.program === "Paket B" ? "B" : "C";
  const skills = [
    reportSubject(`${prefix}-PBR`, "Pemberdayaan", "Pemberdayaan dan Keterampilan"),
    reportSubject(`${prefix}-KET`, "Keterampilan", "Pemberdayaan dan Keterampilan"),
  ];

  if (student.program === "Paket A") {
    const core = [
      reportSubject(religionSubjectCode(student.program, student.religion), religionSubjectName(student.religion)),
      reportSubject("A-PP", "Pendidikan Pancasila"),
      reportSubject("A-BIND", "Bahasa Indonesia"),
      reportSubject("A-MTK", "Matematika"),
      reportSubject("A-PJOK", "Pendidikan Jasmani, Olahraga dan Kesehatan"),
      reportSubject("A-SENI", "Seni dan Budaya"),
    ];
    if (student.phase !== "A") {
      core.push(reportSubject("A-IPAS", "Ilmu Pengetahuan Alam dan Sosial"));
      core.push(reportSubject("A-BING", "Bahasa Inggris"));
    }
    return [...core, ...skills, reportSubject("A-MULOK", "Muatan Lokal", "Muatan Lokal")];
  }

  if (student.program === "Paket B") {
    return [
      reportSubject(religionSubjectCode(student.program, student.religion), religionSubjectName(student.religion)),
      reportSubject("B-PP", "Pendidikan Pancasila"),
      reportSubject("B-BIND", "Bahasa Indonesia"),
      reportSubject("B-MTK", "Matematika"),
      reportSubject("B-IPA", "Ilmu Pengetahuan Alam"),
      reportSubject("B-IPS", "Ilmu Pengetahuan Sosial"),
      reportSubject("B-BING", "Bahasa Inggris"),
      reportSubject("B-PJOK", "Pendidikan Jasmani, Olahraga dan Kesehatan"),
      reportSubject("B-SENI", "Seni dan Budaya"),
      ...skills,
      reportSubject("B-MULOK", "Muatan Lokal", "Muatan Lokal"),
    ];
  }

  if (student.phase === "E") {
    return [
      reportSubject(religionSubjectCode(student.program, student.religion), religionSubjectName(student.religion)),
      reportSubject("C-PPKN", "Pendidikan Pancasila"),
      reportSubject("C-BIND", "Bahasa Indonesia"),
      reportSubject("C-MTKW", "Matematika"),
      reportSubject("C-BING", "Bahasa Inggris"),
      reportSubject("C-IPAE", "Ilmu Pengetahuan Alam (Biologi, Kimia, Fisika)", "Mata Pelajaran Wajib", ["C-BIO", "C-KIM", "C-FIS"]),
      reportSubject("C-IPSE", "Ilmu Pengetahuan Sosial (Ekonomi, Geografi, Sosiologi)", "Mata Pelajaran Wajib", ["C-EKO", "C-GEO", "C-SOS"]),
      // Kelas X (Fase E) hanya ada Sejarah Wajib (permintaan tutor
      // 2026-12-16): baris ini memakai mapel C-SEJMIN yang sama dan nilai
      // yang sudah terinput tetap tampil, hanya nama baris rapornya yang
      // diganti dan kelompoknya menjadi Mata Pelajaran Wajib. Di Fase F
      // mapel yang sama tetap "Sejarah Tingkat Lanjut" sebagai pilihan
      // (lihat PACKAGE_C_CHOICE_CATALOG), dan nama mapel di database,
      // Input Nilai, serta Bank TP tidak berubah. Pada tahun ajaran
      // lama 2024/2025 dan 2025/2026 namanya "Sejarah Peminatan".
      reportSubject("C-SEJMIN", sejarahPeminatanYear ? "Sejarah Peminatan" : "Sejarah Wajib"),
      reportSubject("C-PJOK", "Pendidikan Jasmani, Olahraga dan Kesehatan"),
      reportSubject("C-SENI", "Seni dan Budaya"),
      ...skills,
      reportSubject("C-MULOK", "Muatan Lokal", "Muatan Lokal"),
    ];
  }

  const selectedChoices = PACKAGE_C_CHOICE_CATALOG.filter((item) => (student.electiveSubjectCodes ?? []).includes(item.code));
  // Bila siswa Fase F belum ditetapkan mapel pilihannya, rapor tetap
  // menampilkan mapel pilihan yang diselenggarakan sekolah pada periode
  // aktif (baris tanpa nilai), supaya mapel tidak hilang diam-diam dari
  // PDF. Begitu pilihan ditetapkan, daftar pilihan itu yang dipakai.
  // Pada tahun ajaran lama C-SEJMIN dikeluarkan dari daftar pilihan
  // katalog karena barisnya ditambah eksplisit sebagai "Sejarah
  // Peminatan" (lihat di bawah), supaya selalu tampil terpisah dari
  // "Sejarah Indonesia" dan tidak dobel bila peserta memilihnya.
  const electiveRows = (selectedChoices.length
    ? selectedChoices
    : PACKAGE_C_CHOICE_CATALOG.filter((item) =>
        offeredElectiveCodes.includes(item.code)))
    .filter((item) => !sejarahPeminatanYear || item.code !== "C-SEJMIN");
  return [
    reportSubject(religionSubjectCode(student.program, student.religion), religionSubjectName(student.religion)),
    reportSubject("C-PPKN", "Pendidikan Pancasila"),
    reportSubject("C-BIND", "Bahasa Indonesia"),
    reportSubject("C-MTKW", "Matematika"),
    reportSubject("C-BING", "Bahasa Inggris"),
    // Tahun ajaran lama (2024/2025, 2025/2026): dua baris sejarah
    // terpisah — "Sejarah Indonesia" (C-SEJIND, wajib) dan "Sejarah
    // Peminatan" (C-SEJMIN, pilihan, ditambah eksplisit di bawah).
    // Nilai tetap pada mapelnya masing-masing.
    sejarahPeminatanYear
      ? reportSubject("C-SEJIND", "Sejarah Indonesia")
      : reportSubject("C-SEJIND", "Sejarah"),
    reportSubject("C-PJOK", "Pendidikan Jasmani, Olahraga dan Kesehatan"),
    reportSubject("C-SENI", "Seni dan Budaya"),
    ...(sejarahPeminatanYear
      ? [reportSubject("C-SEJMIN", "Sejarah Peminatan", "Mata Pelajaran Pilihan")]
      : []),
    ...electiveRows,
    ...skills,
    reportSubject("C-MULOK", "Muatan Lokal", "Muatan Lokal"),
  ];
}

// Pengaturan tampil baris rapor per rombel (tabel rapor_mapel_tampil).
// Wali kelas / administrator dapat menyembunyikan baris mata pelajaran
// tertentu dari rapor, PDF, dan ledger rombelnya pada satu periode.
// Bawaan: tidak ada pengaturan berarti tampil, jadi rombel tanpa
// pengaturan berperilaku persis seperti sebelumnya. Menyembunyikan baris
// tidak menghapus nilai; barisnya hanya tidak dicetak.
export type ReportRowVisibilitySetting = {
  rombelId: string;
  code: string;
  visible: boolean;
};

/** Kode baris yang disembunyikan untuk satu rombel (kosong bila rombel kosong). */
export function hiddenReportRowCodes(
  settings: ReportRowVisibilitySetting[],
  rombelId: string | undefined,
): Set<string> {
  const hidden = new Set<string>();
  if (!rombelId) return hidden;
  for (const setting of settings) {
    if (setting.rombelId === rombelId && !setting.visible) hidden.add(setting.code);
  }
  return hidden;
}

/** Saring daftar baris rapor menurut kode yang disembunyikan. */
export function filterVisibleReportRows<T extends { code: string }>(
  rows: T[],
  hiddenCodes: Set<string>,
): T[] {
  if (!hiddenCodes.size) return rows;
  return rows.filter((row) => !hiddenCodes.has(row.code));
}

/**
 * Kolom ledger satu rombel: gabungan baris rapor seluruh peserta rombel
 * itu, urutan mengikuti kemunculan pertama. Untuk Fase F, kolom mapel
 * pilihan adalah gabungan pilihan yang diambil peserta rombel tersebut;
 * peserta yang tidak mengambilnya mendapat sel "-".
 */
export function ledgerColumnsForStudents(
  studentRows: ReportSubjectDefinition[][],
  hiddenCodes: Set<string> = new Set(),
): ReportSubjectDefinition[] {
  const columns: ReportSubjectDefinition[] = [];
  const seen = new Set<string>();
  for (const rows of studentRows) {
    for (const row of rows) {
      if (seen.has(row.code) || hiddenCodes.has(row.code)) continue;
      seen.add(row.code);
      columns.push(row);
    }
  }
  return columns;
}

/** Rata-rata nilai akhir yang terisi pada satu baris ledger (null bila kosong). */
export function ledgerAverage(scores: Array<number | null>): number | null {
  const filled = scores.filter((score): score is number => score !== null && Number.isFinite(score));
  if (!filled.length) return null;
  return Math.round((filled.reduce((sum, score) => sum + score, 0) / filled.length) * 10) / 10;
}

// Kepala kolom ledger yang ringkas. Ledger satu rombel bisa memuat
// 16-22 kolom pada A4 landscape, jadi nama mapel lengkap ("Pendidikan
// Jasmani, Olahraga dan Kesehatan") membuat kepala kolom menumpuk dan
// kolom saling mendesak. Nama lengkap tetap tampil di atribut title
// kepala kolom dan di keterangan singkatan catatan kaki ledger.
// Kata tunggal yang panjang diberi tanda hubung lunak (\u00AD) supaya
// hanya terpenggal dengan tanda hubung bila kolomnya memang sempit.
const LEDGER_SHORT_LABELS: Record<string, string> = {
  // Kolom agama ledger terpisah per agama yang ada di rombel (peserta
  // agama lain mendapat "-"), konsisten dengan panel atur tampil yang
  // bekerja per kode baris. Rombel satu agama tetap satu kolom.
  PABP: "Agama Islam",
  PAKR: "Agama Kristen",
  PAKT: "Agama Katolik",
  PAHI: "Agama Hindu",
  PABU: "Agama Buddha",
  PAKH: "Agama Khong\u00ADhucu",
  PP: "Panca\u00ADsila",
  PPKN: "Panca\u00ADsila",
  BIND: "B. Indo\u00ADnesia",
  MTK: "Matema\u00ADtika",
  MTKW: "Matema\u00ADtika",
  BING: "B. Inggris",
  PJOK: "PJOK",
  SENI: "Seni Buda\u00ADya",
  IPA: "IPA",
  IPS: "IPS",
  IPAS: "IPAS",
  IPAE: "IPA",
  IPSE: "IPS",
  PBR: "Pember\u00ADdayaan",
  KET: "Keteram\u00ADpilan",
  MULOK: "Mua\u00ADtan Lokal",
  SEJIND: "Seja\u00ADrah",
  ANT: "Antropo\u00ADlogi",
  BARB: "B. Arab",
  BINDL: "B. Indo\u00ADnesia Tk. Lanjut",
  BINGL: "B. Inggris Tk. Lanjut",
  BJPG: "B. Jepang",
  BJRM: "B. Jerman",
  BKOR: "B. Korea",
  BMAN: "B. Mandarin",
  BPRC: "B. Prancis",
  BIO: "Bio\u00ADlogi",
  EKO: "Eko\u00ADnomi",
  FIS: "Fisika",
  GEO: "Geo\u00ADgrafi",
  INF: "Infor\u00ADmatika",
  KIM: "Kimia",
  MTKL: "Matema\u00ADtika Tk. Lanjut",
  SOS: "Sosio\u00ADlogi",
};

/** Label ringkas kepala kolom ledger untuk satu baris rapor. */
export function ledgerShortLabel(column: { code: string; name: string }): string {
  // Mapel yang sama tampil beda nama per fase: Fase E "Sejarah Wajib",
  // Fase F "Sejarah Tingkat Lanjut" sebagai mapel pilihan, dan
  // "Sejarah Peminatan" pada tahun ajaran lama.
  if (column.code === "C-SEJIND" && column.name === "Sejarah Indonesia") {
    return "Seja\u00ADrah Indo\u00ADnesia";
  }
  if (column.code === "C-SEJMIN") {
    if (column.name === "Sejarah Peminatan") return "Seja\u00ADrah Pemi\u00ADnatan";
    return column.name === "Sejarah Wajib" ? "Seja\u00ADrah Wajib" : "Seja\u00ADrah Tk. Lanjut";
  }
  const suffix = column.code.replace(/^[ABC]-/, "");
  const known = LEDGER_SHORT_LABELS[suffix];
  if (known) return known;
  return column.name
    .replace(/^Bahasa /, "B. ")
    .replace(/ Tingkat Lanjut$/, " Tk. Lanjut");
}

/**
 * Keterangan singkatan untuk catatan kaki ledger cetak: hanya kolom yang
 * label ringkasnya berbeda dari nama lengkap, supaya cetakan tetap bisa
 * dibaca tanpa tooltip. Kosong bila tidak ada singkatan yang perlu
 * dijelaskan.
 */
export function ledgerAbbreviationLegend(
  columns: Array<{ code: string; name: string }>,
): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  for (const column of columns) {
    const short = ledgerShortLabel(column).replace(/\u00AD/g, "");
    if (short === column.name || seen.has(short)) continue;
    seen.add(short);
    parts.push(`${short} = ${column.name}`);
  }
  return parts.length ? `Singkatan kolom: ${parts.join("; ")}.` : "";
}

export function formatReportDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
}
