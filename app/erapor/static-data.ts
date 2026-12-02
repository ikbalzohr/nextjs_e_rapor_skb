import type { SchoolSettingsRecord } from "./types";

export const SCORE_MASTERY_THRESHOLD = 75;

export const defaultSettings: SchoolSettingsRecord = {
  schoolName: "UPT SPNF SKB Mopani Buol",
  npsn: "",
  address: "Jl. Y.A. Lamaka No. 12, Kel. Kali, Kec. Biau, Kabupaten Buol, Sulawesi Tengah, Kode Pos 94563",
  principalName: "Aspan Said, S.Pd.I",
  principalNip: "197005011995121003",
  academicYear: "2026/2027",
  semester: 1,
  reportDate: "2026-12-18",
  reportPlace: "Buol",
};



export const bookSources = [
  { subject: "Pendidikan Pancasila", phases: "A-C", student: 6, teacher: 6, updated: "Revisi" },
  { subject: "IPAS", phases: "B-C", student: 4, teacher: 4, updated: "Revisi" },
  { subject: "Bahasa Indonesia", phases: "D", student: 3, teacher: 3, updated: "Revisi" },
  { subject: "IPA", phases: "D", student: 3, teacher: 3, updated: "Revisi" },
  { subject: "IPS", phases: "D-E", student: 4, teacher: 4, updated: "Revisi" },
  { subject: "Ekonomi", phases: "F", student: 2, teacher: 2, updated: "Terverifikasi" },
];

export const cpRows = [
  { program: "Paket A", phases: "A, B, C", grades: "Kelompok Paket A", subjects: 9, status: "Siap" },
  { program: "Paket B", phases: "D", grades: "VII-IX", subjects: 12, status: "Siap" },
  { program: "Paket C", phases: "E, F", grades: "X-XII", subjects: 17, status: "Siap" },
];

export const tpLabels = [
  "Memahami konsep utama sesuai lingkup materi",
  "Menerapkan konsep dalam konteks kehidupan",
  "Menganalisis informasi dan pemecahan masalah",
  "Mengomunikasikan hasil belajar secara runtut",
];



