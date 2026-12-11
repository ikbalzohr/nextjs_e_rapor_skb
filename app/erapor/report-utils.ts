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

export function curriculumForStudent(student: Student, offeredElectiveCodes: string[] = []): ReportSubjectDefinition[] {
  const prefix = student.program === "Paket A" ? "A" : student.program === "Paket B" ? "B" : "C";
  const skills = [
    reportSubject(`${prefix}-PBR`, "Pemberdayaan", "Pemberdayaan dan Keterampilan"),
    reportSubject(`${prefix}-KET`, "Keterampilan", "Pemberdayaan dan Keterampilan"),
  ];

  if (student.program === "Paket A") {
    const core = [
      reportSubject("A-PABP", "Pendidikan Agama dan Budi Pekerti"),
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
      reportSubject("B-PABP", "Pendidikan Agama dan Budi Pekerti"),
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
      reportSubject("C-PABP", "Pendidikan Agama dan Budi Pekerti"),
      reportSubject("C-PPKN", "Pendidikan Pancasila"),
      reportSubject("C-BIND", "Bahasa Indonesia"),
      reportSubject("C-MTKW", "Matematika"),
      reportSubject("C-BING", "Bahasa Inggris"),
      reportSubject("C-IPAE", "Ilmu Pengetahuan Alam (Biologi, Kimia, Fisika)", "Mata Pelajaran Wajib", ["C-BIO", "C-KIM", "C-FIS"]),
      reportSubject("C-IPSE", "Ilmu Pengetahuan Sosial (Ekonomi, Geografi, Sosiologi)", "Mata Pelajaran Wajib", ["C-EKO", "C-GEO", "C-SOS"]),
      reportSubject("C-SEJMIN", "Sejarah Tingkat Lanjut", "Mata Pelajaran Pilihan"),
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
  const electiveRows = selectedChoices.length
    ? selectedChoices
    : PACKAGE_C_CHOICE_CATALOG.filter((item) =>
        offeredElectiveCodes.includes(item.code));
  return [
    reportSubject("C-PABP", "Pendidikan Agama dan Budi Pekerti"),
    reportSubject("C-PPKN", "Pendidikan Pancasila"),
    reportSubject("C-BIND", "Bahasa Indonesia"),
    reportSubject("C-MTKW", "Matematika"),
    reportSubject("C-BING", "Bahasa Inggris"),
    reportSubject("C-SEJIND", "Sejarah"),
    reportSubject("C-PJOK", "Pendidikan Jasmani, Olahraga dan Kesehatan"),
    reportSubject("C-SENI", "Seni dan Budaya"),
    ...electiveRows,
    ...skills,
    reportSubject("C-MULOK", "Muatan Lokal", "Muatan Lokal"),
  ];
}

export function formatReportDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
}
