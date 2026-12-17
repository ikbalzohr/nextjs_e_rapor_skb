// Aturan murni peserta didik: agama, kelas per program, dan fase turunan.
// Dipakai bersama oleh klien (form Data Master, impor CSV) dan server
// (validasi simpan peserta didik / rombel / penugasan) supaya aturan yang
// ditawarkan form sama persis dengan yang diperiksa server.

// Agama peserta didik. Bawaan "Islam" (permintaan tutor 2026-12-16:
// semua peserta dianggap Islam, admin menetapkan agama yang sesuai untuk
// peserta non-Muslim yang jumlahnya sedikit). Baris agama di rapor
// mengikuti agama peserta: mapel PABP untuk Islam dan mapel agama
// masing-masing untuk Kristen, Katolik, Hindu, Buddha (ditambah atas
// permintaan tutor 2026-12-17), dan Khonghucu.
export const RELIGIONS = ["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Khonghucu"] as const;
export type Religion = (typeof RELIGIONS)[number];
export const DEFAULT_RELIGION: Religion = "Islam";

/** Normalisasi isian agama; null bila tidak dikenal (kosong = bawaan). */
export function normalizeReligion(value: unknown): Religion | null {
  const cleaned = String(value ?? "").trim().toLowerCase();
  if (!cleaned) return DEFAULT_RELIGION;
  return RELIGIONS.find((religion) => religion.toLowerCase() === cleaned) ?? null;
}

const RELIGION_SUBJECT_SUFFIX: Record<Religion, string> = {
  Islam: "PABP",
  Kristen: "PAKR",
  Katolik: "PAKT",
  Hindu: "PAHI",
  Buddha: "PABU",
  Khonghucu: "PAKH",
};

/** Kode mapel agama satu program untuk agama tertentu, mis. C-PAKR. */
export function religionSubjectCode(program: string, religion: string): string {
  const prefix = program === "Paket A" ? "A" : program === "Paket B" ? "B" : "C";
  const normalized = normalizeReligion(religion) ?? DEFAULT_RELIGION;
  return `${prefix}-${RELIGION_SUBJECT_SUFFIX[normalized]}`;
}

/** Nama baris/mapel agama, mis. "Pendidikan Agama Kristen dan Budi Pekerti". */
export function religionSubjectName(religion: string): string {
  const normalized = normalizeReligion(religion) ?? DEFAULT_RELIGION;
  return `Pendidikan Agama ${normalized} dan Budi Pekerti`;
}

/** Agama pemilik satu kode mapel agama; null bila bukan mapel agama. */
export function religionForSubjectCode(code: string): Religion | null {
  const suffix = String(code ?? "").trim().toUpperCase().replace(/^[ABC]-/, "");
  const entry = (Object.entries(RELIGION_SUBJECT_SUFFIX) as Array<[Religion, string]>)
    .find(([, value]) => value === suffix);
  return entry ? entry[0] : null;
}

export function isReligionSubjectCode(code: string): boolean {
  return religionForSubjectCode(code) !== null;
}

/**
 * Urutan abjad daftar peserta didik (permintaan tutor 2026-12-17):
 * nama A-Z tidak peka huruf besar/kecil, nama yang sama diurutkan NISN.
 * Dipakai semua daftar peserta (Input Nilai, Nilai Akhir, ledger,
 * format impor Excel, Rapor & PDF, Data Master) supaya urutannya sama
 * di mana-mana dan mudah dicari saat menginput nilai.
 */
export function compareStudentsByName(
  a: { name: string; nisn?: string },
  b: { name: string; nisn?: string },
): number {
  return a.name.localeCompare(b.name, "id-ID", { sensitivity: "base" })
    || String(a.nisn ?? "").localeCompare(String(b.nisn ?? ""));
}

export function sortStudentsByName<T extends { name: string; nisn?: string }>(students: T[]): T[] {
  return [...students].sort(compareStudentsByName);
}

// Kelas yang sah per program. Form Tambah/Edit Peserta Didik memakai
// daftar ini sebagai dropdown (kelas tidak lagi diketik bebas), dan
// server menolak pasangan program + kelas di luar daftar ini.
export const PROGRAM_CLASSES: Record<string, string[]> = {
  "Paket A": ["I", "II", "III", "IV", "V", "VI"],
  "Paket B": ["VII", "VIII", "IX"],
  "Paket C": ["X", "XI", "XII"],
};

export function classesForProgram(program: string): string[] {
  return PROGRAM_CLASSES[program] ?? [];
}

/** Fase turunan kelas: A I-II, B III-IV, C V-VI, D VII-IX, E X, F XI-XII. */
export function phaseForClass(program: string, className: string): string {
  const grade = String(className ?? "").trim().toUpperCase();
  if (program === "Paket A") {
    if (["I", "II"].includes(grade)) return "A";
    if (["III", "IV"].includes(grade)) return "B";
    if (["V", "VI"].includes(grade)) return "C";
    return "";
  }
  if (program === "Paket B") return ["VII", "VIII", "IX"].includes(grade) ? "D" : "";
  if (program === "Paket C") {
    if (grade === "X") return "E";
    if (["XI", "XII"].includes(grade)) return "F";
  }
  return "";
}

export function isValidProgramClass(program: string, className: string): boolean {
  return classesForProgram(program).includes(String(className ?? "").trim().toUpperCase());
}

/**
 * Validasi lingkup peserta didik (program + kelas + agama).
 * Mengembalikan pesan kesalahan yang jelas, atau null bila sah.
 */
export function validateStudentScope(input: {
  program?: unknown;
  className?: unknown;
  religion?: unknown;
}): string | null {
  const program = String(input.program ?? "").trim();
  const className = String(input.className ?? "").trim().toUpperCase();
  if (!PROGRAM_CLASSES[program]) {
    return `Program "${program || "-"}" tidak dikenal. Pilihan program: Paket A, Paket B, Paket C.`;
  }
  if (!isValidProgramClass(program, className)) {
    return `Kelas "${className || "-"}" tidak sah untuk ${program}. Pilihan kelas yang benar: ${classesForProgram(program).join(", ")}.`;
  }
  if (input.religion !== undefined && normalizeReligion(input.religion) === null) {
    return `Agama "${String(input.religion).trim()}" tidak dikenal. Pilihan agama: ${RELIGIONS.join(", ")}.`;
  }
  return null;
}

/**
 * Fase rombel dari program + tingkatnya. Rombel gabungan memakai nama
 * program sebagai tingkat (mis. rombel Paket A gabungan, fase A-C);
 * rombel per kelas mengikuti fase kelasnya.
 */
export function phaseForClassGroup(program: string, className: string): string {
  const grade = String(className ?? "").trim();
  if (grade === program) {
    return program === "Paket A" ? "A-C" : program === "Paket B" ? "D" : program === "Paket C" ? "E-F" : "";
  }
  return phaseForClass(program, grade);
}

/** Tingkat rombel yang sah: kelas program itu atau gabungan program. */
export function isValidClassGroupScope(program: string, className: string): boolean {
  const grade = String(className ?? "").trim();
  return grade === program || isValidProgramClass(program, grade);
}

/**
 * Klasifikasi simpan peserta berdasarkan NISN: peserta yang sudah ada di
 * data master tetapi belum terdaftar pada periode kerja harus DIDAFTARKAN
 * ke periode itu (enroll), bukan ditolak sebagai duplikat — daftar Data
 * Master hanya menampilkan peserta periode kerja, jadi admin tidak bisa
 * melihat bahwa NISN itu sudah ada di periode lain. Duplikat hanya bila
 * peserta yang sama sudah terdaftar pada periode kerja dan disimpan
 * sebagai peserta baru (tanpa id).
 */
export type NisnSaveKind = "new" | "edit" | "enroll" | "duplicate";
export function classifyNisnSave(input: {
  ownerExists: boolean;
  ownerEnrolledInPeriod: boolean;
  sameStudent: boolean;
}): NisnSaveKind {
  if (!input.ownerExists) return "new";
  if (input.sameStudent) return "edit";
  return input.ownerEnrolledInPeriod ? "duplicate" : "enroll";
}
