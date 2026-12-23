// Regresi murni untuk narasi deskripsi capaian kompetensi
// (app/erapor/description.ts) — tidak butuh database maupun login.
// Jalankan: npm run test:description
// Membutuhkan Node >= 22.6 (type-stripping bawaan) untuk mengimpor .ts.
import {
  buildCompetencyDescription,
  buildMergedCompetencyDescription,
  finalScore,
  formatFinalScore,
  formatPrintFinalScore,
} from "../app/erapor/description.ts";
import {
  curriculumForStudent,
  filterVisibleReportRows,
  hiddenReportRowCodes,
  ledgerAbbreviationLegend,
  ledgerAverage,
  ledgerColumnsForStudents,
  ledgerShortLabel,
  subjectDisplayName,
} from "../app/erapor/report-utils.ts";
import {
  isValidClassGroupScope,
  normalizeReligion,
  classifyNisnSave,
  phaseForClass,
  phaseForClassGroup,
  religionForSubjectCode,
  religionSubjectCode,
  sortStudentsByName,
  validateStudentScope,
} from "../app/erapor/student-utils.ts";
import { startYearOptions, suggestNextPeriod, validateNewPeriod } from "../app/erapor/period-utils.ts";
import {
  nextModuleOrder,
  renumberedModuleOrders,
  rewriteObjectiveCode,
} from "../app/erapor/module-utils.ts";
import { excelTemplateHeaders, parseScoreCell, planExcelImport } from "../app/erapor/grade-import-utils.ts";
import { homeroomCanGradeStudent, homeroomCanInputGradesInYear } from "../app/erapor/homeroom-utils.ts";
import { normalizePaperSize, paperPageCss } from "../app/erapor/paper-utils.ts";
import {
  filterScoreMapsToSubjects,
  finalScoreScopes,
  finalScoreSubjects,
} from "../app/erapor/final-score-utils.ts";

const checks = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: Boolean(ok), detail });
}
function eq(actual, expected) {
  return actual === expected;
}

const paiObjectives = [
  { description: "mengenal huruf hijaiyah dan harakatnya secara benar", score: 88 },
  { description: "membaca surah al-fatihah dengan lancar dan tertib", score: 90 },
  { description: "mengenal rukun iman kepada Allah melalui asmaul husna", score: 78 },
  { description: "menceritakan kisah keteladanan nabi Adam AS.", score: 72 },
  { description: "membiasakan perilaku jujur dalam kehidupan sehari-hari", score: 65 },
  { description: "mempraktikkan tata cara bersuci (wudu) secara sederhana", score: 80 },
];

// Contoh terverifikasi dari workbook: PAI Fase A Kelas 1 Sem 1,
// TP 88,90,78,72,65,80, ASAS 66 -> nilai akhir 77. Pembuka memakai
// banda nilai akhir ("baik"), bukan "sangat baik" seperti varian standar.
const pai = buildCompetencyDescription({ phase: "A", objectives: paiObjectives, asas: 66 });
check("pai_final_77", eq(pai.score, 77), `score=${pai.score}`);
check(
  "pai_description",
  eq(
    pai.description,
    "Ananda menunjukkan penguasaan yang baik dalam mengenal huruf hijaiyah dan harakatnya secara benar, membaca surah al-fatihah dengan lancar dan tertib serta menunjukkan peningkatan kualitas dalam mengenal rukun iman kepada Allah melalui asmaul husna, menceritakan kisah keteladanan nabi Adam AS, mempraktikkan tata cara bersuci (wudu) secara sederhana.\n\nButuh pendampingan karena masih mengalami kesulitan dalam membiasakan perilaku jujur dalam kehidupan sehari-hari.\n\nBerdasarkan hasil Asesmen Sumatif Akhir Semester (ASAS), secara umum Ananda telah menunjukkan penguasaan yang masih butuh pendampingan terhadap konsep-konsep esensial pada mata pelajaran ini. Capaian ini mencerminkan pemahaman materi yang masih perlu ditingkatkan.",
  ),
  pai.description,
);

// Baris bernilai nyata dari workbook: B. Inggris, TP 78,85,74,70,95,
// ASAS kosong -> nilai akhir 80,4. (Teks tersimpan di file memakai pembuka
// "sangat baik"; logika yang dipakai di sini memakai banda nilai akhir,
// jadi pembukanya "baik" — itulah penyesuaian yang disepakati.)
const english = buildCompetencyDescription({
  phase: "F",
  objectives: [
    { description: "evaluate complex information in technical reports", score: 78 },
    { description: "analyze abstract concepts in philosophical texts", score: 85 },
    { description: "write scientific research abstracts in english", score: 74 },
    { description: "present academic findings in a mock conference", score: 70 },
    { description: "identify idioms and slang in professional contexts", score: 95 },
  ],
  asas: null,
});
check("english_final_80_4", eq(english.score, 80.4), `score=${english.score}`);
check(
  "english_description",
  eq(
    english.description,
    "Mencapai kompetensi baik dalam hal analyze abstract concepts in philosophical texts, identify idioms and slang in professional contexts serta menunjukkan peningkatan kualitas dalam evaluate complex information in technical reports, write scientific research abstracts in english.\n\nPerlu peningkatan dalam hal present academic findings in a mock conference.",
  ),
  english.description,
);

// Penyesuaian daftar kosong: tidak ada TP >= 85, hanya TP 71-84.
// Pembuka tidak boleh "sangat baik" dan tidak boleh ada daftar kosong.
const improvingOnly = buildCompetencyDescription({
  phase: "A",
  objectives: [
    { description: "mengenal bilangan cacah", score: 78 },
    { description: "membandingkan bilangan sederhana", score: 72 },
  ],
  asas: null,
});
check("improving_only_final_75", eq(improvingOnly.score, 75), `score=${improvingOnly.score}`);
check(
  "improving_only_no_empty_list",
  eq(
    improvingOnly.description,
    "Ananda menunjukkan penguasaan yang baik, dengan peningkatan kualitas dalam mengenal bilangan cacah, membandingkan bilangan sederhana.",
  ) && !improvingOnly.description.includes("sangat baik"),
  improvingOnly.description,
);

// Pemberdayaan/Keterampilan: hanya TP terbaik dan terburuk yang disebut,
// tanpa paragraf Profil Lulusan.
const empowerment = buildCompetencyDescription({
  phase: "F",
  objectives: [
    { description: "membuat kerajinan dari bahan bekas", score: 90 },
    { description: "mengelola usaha kecil", score: 60 },
    { description: "memasarkan produk sederhana", score: 75 },
  ],
  asas: 82,
  empowerment: true,
  empowermentLabel: "pemberdayaan",
});
check("empowerment_final_76_8", eq(empowerment.score, 76.8), `score=${empowerment.score}`);
check(
  "empowerment_description",
  eq(
    empowerment.description,
    "Capaian kompetensi pemberdayaan cukup baik. Capaian terbaik terlihat pada membuat kerajinan dari bahan bekas. Meskipun demikian, murid masih memerlukan pendampingan intensif untuk menguatkan pemahaman dalam mengelola usaha kecil.\n\nBerdasarkan hasil Asesmen Sumatif Akhir Semester (ASAS), secara umum telah menunjukkan penguasaan yang baik terhadap konsep-konsep esensial pada mata pelajaran ini. Capaian ini mencerminkan pemahaman materi yang sangat memadai.",
  ) && !empowerment.description.toLowerCase().includes("profil lulusan"),
  empowerment.description,
);

const empty = buildCompetencyDescription({ phase: "A", objectives: [], asas: null });
check("empty_score_null", eq(empty.score, null), `score=${empty.score}`);
check("empty_description", eq(empty.description, ""), empty.description);

// Nilai akhir gabungan (IPA/IPS Fase E): rata-rata nilai akhir komponen.
// Biologi 4 TP @72 + ASAS 72 -> 72; Kimia 1 TP @100 + ASAS 100 -> 100;
// Fisika 1 TP @100 + ASAS 100 -> 100; gabungan (72+100+100)/3 = 90,7.
// Rata-rata seluruh TP (tertimbang jumlah TP) hanya 82,7 ("baik"), jadi
// pembuka deskripsi harus mengikuti nilai gabungan ("sangat baik").
const merged = buildMergedCompetencyDescription({
  phase: "E",
  components: [
    {
      objectives: [
        { description: "mengenal keanekaragaman hayati", score: 72 },
        { description: "menjelaskan peran virus", score: 72 },
        { description: "menganalisis perubahan lingkungan", score: 72 },
        { description: "memahami ekosistem", score: 72 },
      ],
      asas: 72,
    },
    { objectives: [{ description: "menulis persamaan reaksi kimia", score: 100 }], asas: 100 },
    { objectives: [{ description: "menghitung gaya dan gerak", score: 100 }], asas: 100 },
  ],
});
check("merged_final_90_7", eq(merged.score, 90.7), `score=${merged.score}`);
check(
  "merged_opening_follows_merged_score",
  merged.description.startsWith(
    "Mencapai kompetensi sangat baik dalam hal menulis persamaan reaksi kimia, menghitung gaya dan gerak",
  ),
  merged.description,
);
check(
  "merged_description_lists_components",
  merged.description.includes("mengenal keanekaragaman hayati")
    && merged.description.includes("penguasaan yang sangat bagus"),
  merged.description,
);

// Hanya komponen yang sudah punya nilai yang dihitung: Biologi 80,
// Kimia kosong (tidak dihitung), Fisika 70 -> (80+70)/2 = 75.
const mergedPartial = buildMergedCompetencyDescription({
  phase: "E",
  components: [
    { objectives: [{ description: "memahami struktur sel", score: 80 }], asas: 80 },
    { objectives: [], asas: null },
    { objectives: [{ description: "menghitung gaya", score: 70 }], asas: null },
  ],
});
check("merged_partial_75", eq(mergedPartial.score, 75), `score=${mergedPartial.score}`);
check(
  "merged_partial_opening",
  mergedPartial.description.startsWith(
    "Mencapai kompetensi baik, dengan peningkatan kualitas dalam memahami struktur sel.",
  ),
  mergedPartial.description,
);

// Semua komponen kosong -> tidak ada nilai maupun deskripsi.
const mergedEmpty = buildMergedCompetencyDescription({
  phase: "E",
  components: [
    { objectives: [], asas: null },
    { objectives: [], asas: null },
  ],
});
check("merged_empty_score_null", eq(mergedEmpty.score, null), `score=${mergedEmpty.score}`);
check("merged_empty_description", eq(mergedEmpty.description, ""), mergedEmpty.description);

check("final_score_rounding", eq(finalScore([78, 85, 74, 70, 95]), 80.4), String(finalScore([78, 85, 74, 70, 95])));
check("format_score_integer", eq(formatFinalScore(77), "77"), formatFinalScore(77));
check("format_score_decimal", eq(formatFinalScore(80.4), "80.4"), formatFinalScore(80.4));
check("format_score_null", eq(formatFinalScore(null), "-"), formatFinalScore(null));


// Rapor Fase E: Kelas X hanya ada Sejarah Wajib (permintaan tutor
// 2026-12-16) — barisnya memakai kode mapel C-SEJMIN yang sama supaya
// nilai yang sudah terinput tetap tampil, namanya "Sejarah Wajib" dan
// kelompoknya Mata Pelajaran Wajib. Baris IPS gabungan tetap 3 komponen
// (EKO, GEO, SOS). Di Fase F mapel yang sama tetap Sejarah Tingkat
// Lanjut sebagai pilihan (dicek di bawah).
const faseE = curriculumForStudent({ program: "Paket C", phase: "E" });
const sejminRow = faseE.find((row) => row.code === "C-SEJMIN");
check("fase_e_sejmin_row", Boolean(sejminRow), JSON.stringify(sejminRow));
check("fase_e_sejmin_name", sejminRow?.name === "Sejarah Wajib", String(sejminRow?.name));
check("fase_e_sejmin_group", sejminRow?.groupName === "Mata Pelajaran Wajib", String(sejminRow?.groupName));
check(
  "fase_e_no_pilihan_rows",
  !faseE.some((row) => row.groupName === "Mata Pelajaran Pilihan"),
  JSON.stringify(faseE.map((row) => `${row.code}:${row.groupName}`)),
);
const ipseRow = faseE.find((row) => row.code === "C-IPSE");
check("fase_e_ipse_sources", eq(JSON.stringify(ipseRow?.sourceCodes), JSON.stringify(["C-EKO", "C-GEO", "C-SOS"])), JSON.stringify(ipseRow?.sourceCodes));
const ipaeRow = faseE.find((row) => row.code === "C-IPAE");
check("fase_e_ipae_sources", eq(JSON.stringify(ipaeRow?.sourceCodes), JSON.stringify(["C-BIO", "C-KIM", "C-FIS"])), JSON.stringify(ipaeRow?.sourceCodes));

// Rapor Fase F: siswa yang belum ditetapkan mapel pilihannya tetap
// menampilkan mapel pilihan yang diselenggarakan sekolah (fallback);
// begitu pilihan ditetapkan, hanya pilihan itu yang tampil.
const offeredFaseF = ["C-KIM", "C-FIS", "C-SEJMIN"];
const faseFNoChoice = curriculumForStudent({ program: "Paket C", phase: "F", electiveSubjectCodes: [] }, offeredFaseF);
check("fase_f_fallback_kim", faseFNoChoice.some((row) => row.code === "C-KIM"), JSON.stringify(faseFNoChoice.map((row) => row.code)));
check("fase_f_fallback_fis", faseFNoChoice.some((row) => row.code === "C-FIS"), JSON.stringify(faseFNoChoice.map((row) => row.code)));
check("fase_f_fallback_sejmin", faseFNoChoice.some((row) => row.code === "C-SEJMIN"), JSON.stringify(faseFNoChoice.map((row) => row.code)));
const faseFChosen = curriculumForStudent({ program: "Paket C", phase: "F", electiveSubjectCodes: ["C-BIO", "C-EKO", "C-GEO", "C-SOS"] }, offeredFaseF);
check("fase_f_chosen_wins", eq(JSON.stringify(faseFChosen.filter((row) => row.groupName === "Mata Pelajaran Pilihan").map((row) => row.code)), JSON.stringify(["C-BIO", "C-EKO", "C-GEO", "C-SOS"])), JSON.stringify(faseFChosen.map((row) => row.code)));
const faseFNoOffered = curriculumForStudent({ program: "Paket C", phase: "F", electiveSubjectCodes: [] });
check("fase_f_no_offered_no_electives", !faseFNoOffered.some((row) => row.groupName === "Mata Pelajaran Pilihan"), JSON.stringify(faseFNoOffered.map((row) => row.code)));
const faseFSejminRow = faseFNoChoice.find((row) => row.code === "C-SEJMIN");
check("fase_f_sejmin_name_unchanged", faseFSejminRow?.name === "Sejarah Tingkat Lanjut" && faseFSejminRow?.groupName === "Mata Pelajaran Pilihan", JSON.stringify(faseFSejminRow));

// Kepala kolom ledger ringkas: nama mapel lengkap membuat cetakan ledger
// berantakan (keluhan tutor 2026-12-16), jadi semua kepala kolom
// disingkat; keterangan singkatan hanya memuat yang berbeda dari nama
// lengkap.
check("ledger_label_pabp", eq(ledgerShortLabel({ code: "B-PABP", name: "Pendidikan Agama Islam dan Budi Pekerti" }), "Agama Islam"));
check("ledger_label_pjok", eq(ledgerShortLabel({ code: "C-PJOK", name: "Pendidikan Jasmani, Olahraga dan Kesehatan" }), "PJOK"));
check("ledger_label_ipae", eq(ledgerShortLabel({ code: "C-IPAE", name: "Ilmu Pengetahuan Alam (Biologi, Kimia, Fisika)" }), "IPA"));
check("ledger_label_ipse", eq(ledgerShortLabel({ code: "C-IPSE", name: "Ilmu Pengetahuan Sosial (Ekonomi, Geografi, Sosiologi)" }), "IPS"));
check("ledger_label_sejarah_wajib", eq(ledgerShortLabel({ code: "C-SEJMIN", name: "Sejarah Wajib" }).replace(/\u00AD/g, ""), "Sejarah Wajib"));
check("ledger_label_sejarah_tk_lanjut", eq(ledgerShortLabel({ code: "C-SEJMIN", name: "Sejarah Tingkat Lanjut" }).replace(/\u00AD/g, ""), "Sejarah Tk. Lanjut"));
check("ledger_label_bindl", eq(ledgerShortLabel({ code: "C-BINDL", name: "Bahasa Indonesia Tingkat Lanjut" }).replace(/\u00AD/g, ""), "B. Indonesia Tk. Lanjut"));
check("ledger_label_fallback", eq(ledgerShortLabel({ code: "C-XYZ", name: "Bahasa Sunda Tingkat Lanjut" }), "B. Sunda Tk. Lanjut"));
const ledgerLegend = ledgerAbbreviationLegend([
  { code: "B-PABP", name: "Pendidikan Agama Islam dan Budi Pekerti" },
  { code: "B-BIND", name: "Bahasa Indonesia" },
  { code: "B-MTK", name: "Matematika" },
  { code: "B-PJOK", name: "Pendidikan Jasmani, Olahraga dan Kesehatan" },
]);
check(
  "ledger_legend",
  ledgerLegend.includes("Agama Islam = Pendidikan Agama Islam dan Budi Pekerti")
    && ledgerLegend.includes("PJOK = Pendidikan Jasmani, Olahraga dan Kesehatan")
    && !ledgerLegend.includes("Matematika ="),
  ledgerLegend,
);

// Nilai akhir untuk CETAK (PDF): bilangan bulat (Math.round); layar dan
// logika deskripsi tidak berubah (lihat formatFinalScore di atas).
check("print_score_round_down", eq(formatPrintFinalScore(85.4), "85"), formatPrintFinalScore(85.4));
check("print_score_round_up", eq(formatPrintFinalScore(90.7), "91"), formatPrintFinalScore(90.7));
check("print_score_integer", eq(formatPrintFinalScore(85), "85"), formatPrintFinalScore(85));
check("print_score_null", eq(formatPrintFinalScore(null), "-"), formatPrintFinalScore(null));

// Deskripsi mengikuti perubahan ATP/TP (dihitung on-the-fly dari data TP
// live di buildReportScoresFor): menambah, mengedit teks, atau menghapus
// TP harus mengubah deskripsi rapor/PDF — tidak ada deskripsi tersimpan.
const baseObjectives = [
  { description: "mengenal bilangan cacah", score: 88 },
  { description: "membandingkan bilangan sederhana", score: 65 },
];
const baseDesc = buildCompetencyDescription({ phase: "A", objectives: baseObjectives, asas: null });
check("desc_base_score_76_5", eq(baseDesc.score, 76.5), `score=${baseDesc.score}`);

// (a) TP ditambah: nilai akhir dan deskripsi ikut berubah.
const addedDesc = buildCompetencyDescription({
  phase: "A",
  objectives: [...baseObjectives, { description: "menjumlahkan bilangan dua angka", score: 90 }],
  asas: null,
});
check("desc_add_tp_score_81", eq(addedDesc.score, 81), `score=${addedDesc.score}`);
check(
  "desc_add_tp_text",
  addedDesc.description.includes("menjumlahkan bilangan dua angka"),
  addedDesc.description,
);

// (a2) Teks TP diedit: deskripsi memakai teks baru, bukan teks lama.
const editedDesc = buildCompetencyDescription({
  phase: "A",
  objectives: [
    { description: "mengenal bilangan cacah sampai seratus", score: 88 },
    { description: "membandingkan bilangan sederhana", score: 65 },
  ],
  asas: null,
});
check(
  "desc_edit_tp_text",
  editedDesc.description.includes("mengenal bilangan cacah sampai seratus")
    && !editedDesc.description.includes("mengenal bilangan cacah,"),
  editedDesc.description,
);

// (b) TP dihapus: nilai akhir dan deskripsi ikut berubah.
const removedDesc = buildCompetencyDescription({
  phase: "A",
  objectives: [baseObjectives[0]],
  asas: null,
});
check("desc_remove_tp_score_88", eq(removedDesc.score, 88), `score=${removedDesc.score}`);
check(
  "desc_remove_tp_text",
  !removedDesc.description.includes("membandingkan bilangan sederhana"),
  removedDesc.description,
);

// (c) Deskripsi gabungan IPA/IPS berubah bila TP salah satu komponen
// dihapus: tanpa TP Fisika (100), gabungan (72+100)/2 = 86 dan teks
// Fisika hilang dari deskripsi.
const mergedWithoutFisika = buildMergedCompetencyDescription({
  phase: "E",
  components: [
    {
      objectives: [
        { description: "mengenal keanekaragaman hayati", score: 72 },
        { description: "menjelaskan peran virus", score: 72 },
        { description: "menganalisis perubahan lingkungan", score: 72 },
        { description: "memahami ekosistem", score: 72 },
      ],
      asas: 72,
    },
    { objectives: [{ description: "menulis persamaan reaksi kimia", score: 100 }], asas: 100 },
    { objectives: [], asas: null },
  ],
});
check("merged_remove_tp_final_86", eq(mergedWithoutFisika.score, 86), `score=${mergedWithoutFisika.score}`);
check(
  "merged_remove_tp_text",
  !mergedWithoutFisika.description.includes("menghitung gaya dan gerak"),
  mergedWithoutFisika.description,
);

// Tambah periode: tahun mulai + semester menjadi tahun ajaran, label, dan
// periode_id pola PER-2829-1; duplikat dan isian tidak sah ditolak.
const seedPeriods = [
  { academicYear: "2025/2026", semester: 1 },
  { academicYear: "2025/2026", semester: 2 },
  { academicYear: "2026/2027", semester: 1 },
  { academicYear: "2026/2027", semester: 2 },
  { academicYear: "2027/2028", semester: 1 },
  { academicYear: "2027/2028", semester: 2 },
];
const newPeriod = validateNewPeriod({ startYear: 2028, semester: 1, existing: seedPeriods });
check(
  "period_new_valid",
  newPeriod.ok
    && eq(newPeriod.academicYear, "2028/2029")
    && eq(newPeriod.periodId, "PER-2829-1")
    && eq(newPeriod.label, "2028/2029 · Semester 1"),
  JSON.stringify(newPeriod),
);
const duplicatePeriod = validateNewPeriod({ startYear: 2026, semester: 1, existing: seedPeriods });
check(
  "period_duplicate_rejected",
  !duplicatePeriod.ok && duplicatePeriod.error.includes("sudah ada"),
  JSON.stringify(duplicatePeriod),
);
const badYear = validateNewPeriod({ startYear: 202, semester: 1, existing: seedPeriods });
check("period_bad_year_rejected", !badYear.ok, JSON.stringify(badYear));
const badSemester = validateNewPeriod({ startYear: 2028, semester: 3, existing: seedPeriods });
check("period_bad_semester_rejected", !badSemester.ok, JSON.stringify(badSemester));
const suggestedAfterGenap = suggestNextPeriod(seedPeriods);
check(
  "period_suggest_next_year",
  eq(suggestedAfterGenap.startYear, 2028) && eq(suggestedAfterGenap.semester, 1),
  JSON.stringify(suggestedAfterGenap),
);
const suggestedAfterGanjil = suggestNextPeriod(seedPeriods.slice(0, 5));
check(
  "period_suggest_genap",
  eq(suggestedAfterGanjil.startYear, 2027) && eq(suggestedAfterGanjil.semester, 2),
  JSON.stringify(suggestedAfterGanjil),
);

// Penomoran bab per semester (keputusan Tuan 2026-12-14): bab baru di
// Ganjil tidak melompat karena bab Genap, dan Genap mulai lagi dari 1.
// Kasus pemicu: Geografi Kelas X Ganjil bab 1, 2 dan Genap bab 3 —
// bab baru Ganjil harus nomor 3, bukan 4.
const geoScope = { subjectCode: "C-GEO", phase: "E", grade: "X" };
const geoBefore = [
  { moduleId: "x-01-dasar", ...geoScope, semester: "Ganjil", order: 1 },
  { moduleId: "x-02-peta", ...geoScope, semester: "Ganjil", order: 2 },
  { moduleId: "x-03-interaksi", ...geoScope, semester: "Genap", order: 3 },
];
check(
  "module_order_next_ganjil_not_skip",
  eq(nextModuleOrder(geoBefore, { ...geoScope, semester: "Ganjil" }), 3),
  `next=${nextModuleOrder(geoBefore, { ...geoScope, semester: "Ganjil" })}`,
);
check(
  "module_order_next_genap_independent",
  eq(nextModuleOrder(geoBefore, { ...geoScope, semester: "Genap" }), 4),
  `next=${nextModuleOrder(geoBefore, { ...geoScope, semester: "Genap" })}`,
);
check(
  "module_order_empty_scope_starts_at_1",
  eq(nextModuleOrder([], { ...geoScope, semester: "Ganjil" }), 1),
  `next=${nextModuleOrder([], { ...geoScope, semester: "Ganjil" })}`,
);
// Renumbering data lama: Geografi X Ganjil 1, 2, 4 menjadi 1, 2, 3 dan
// Genap 3 menjadi 1; Ekonomi X Genap 4, 5, 6 menjadi 1, 2, 3.
const geoAfter = [
  ...geoBefore,
  { moduleId: "x-04-geosfer", ...geoScope, semester: "Ganjil", order: 4 },
];
const geoRenumbered = renumberedModuleOrders(geoAfter);
check(
  "module_renumber_geografi",
  eq(geoRenumbered.get("x-01-dasar"), 1)
    && eq(geoRenumbered.get("x-02-peta"), 2)
    && eq(geoRenumbered.get("x-04-geosfer"), 3)
    && eq(geoRenumbered.get("x-03-interaksi"), 1),
  JSON.stringify([...geoRenumbered]),
);
const ekoScope = { subjectCode: "C-EKO", phase: "E", grade: "X" };
const ekoModules = [1, 2, 3].map((order) => ({
  moduleId: `x-0${order}-ganjil`, ...ekoScope, semester: "Ganjil", order,
})).concat([4, 5, 6].map((order) => ({
  moduleId: `x-0${order}-genap`, ...ekoScope, semester: "Genap", order,
})));
const ekoRenumbered = renumberedModuleOrders(ekoModules);
check(
  "module_renumber_ekonomi",
  eq(ekoRenumbered.get("x-01-ganjil"), 1)
    && eq(ekoRenumbered.get("x-03-ganjil"), 3)
    && eq(ekoRenumbered.get("x-04-genap"), 1)
    && eq(ekoRenumbered.get("x-06-genap"), 3),
  JSON.stringify([...ekoRenumbered]),
);
// Kode TP mengikuti nomor bab baru hanya untuk pola yang awalannya
// nomor bab lama; skema kode lain tidak disentuh.
check("tp_code_rewrite_plain", eq(rewriteObjectiveCode("TP 4.1", 4, 1), "TP 1.1"), rewriteObjectiveCode("TP 4.1", 4, 1));
check("tp_code_rewrite_phase_letter", eq(rewriteObjectiveCode("TP E.4.2", 4, 1), "TP E.1.2"), rewriteObjectiveCode("TP E.4.2", 4, 1));
check("tp_code_rewrite_range", eq(rewriteObjectiveCode("TP 4.1-2", 4, 1), "TP 1.1-2"), rewriteObjectiveCode("TP 4.1-2", 4, 1));
check("tp_code_other_scheme_untouched", eq(rewriteObjectiveCode("TP 10.11", 3, 1), "TP 10.11"), rewriteObjectiveCode("TP 10.11", 3, 1));
check("tp_code_prefix_mismatch_untouched", eq(rewriteObjectiveCode("TP 2.3", 4, 1), "TP 2.3"), rewriteObjectiveCode("TP 2.3", 4, 1));
check("tp_code_same_order_untouched", eq(rewriteObjectiveCode("TP 1.1", 1, 1), "TP 1.1"), rewriteObjectiveCode("TP 1.1", 1, 1));

// Atur tampil baris rapor per rombel + kolom ledger (2026-12-15):
// bawaan semua tampil; baris yang disembunyikan hanya berlaku untuk
// rombel itu; peserta tanpa rombel menampilkan semua baris.
const visibilitySettings = [
  { rombelId: "ROM-007", code: "C-SEJMIN", visible: false },
  { rombelId: "ROM-007", code: "C-SENI", visible: true },
  { rombelId: "ROM-008", code: "C-PJOK", visible: false },
];
check(
  "visibility_hidden_only_own_rombel",
  eq([...hiddenReportRowCodes(visibilitySettings, "ROM-007")].join(","), "C-SEJMIN"),
  [...hiddenReportRowCodes(visibilitySettings, "ROM-007")].join(","),
);
check(
  "visibility_no_rombel_all_visible",
  eq(hiddenReportRowCodes(visibilitySettings, "").size, 0)
    && eq(hiddenReportRowCodes(visibilitySettings, undefined).size, 0),
  "peserta tanpa rombel harus menampilkan semua baris",
);
const faseERows = curriculumForStudent(
  { program: "Paket C", phase: "E", className: "X", electiveSubjectCodes: [] },
  [],
);
const faseEVisible = filterVisibleReportRows(faseERows, hiddenReportRowCodes(visibilitySettings, "ROM-007"));
check(
  "visibility_filter_removes_hidden_row",
  faseERows.some((row) => row.code === "C-SEJMIN")
    && !faseEVisible.some((row) => row.code === "C-SEJMIN")
    && eq(faseEVisible.length, faseERows.length - 1),
  faseEVisible.map((row) => row.code).join(","),
);
check(
  "visibility_filter_default_unchanged",
  eq(filterVisibleReportRows(faseERows, new Set()).length, faseERows.length),
  "tanpa pengaturan, daftar baris tidak berubah",
);
// Kolom ledger Fase F: gabungan mapel pilihan peserta rombel itu,
// urutan kemunculan pertama, tanpa duplikat; baris tersembunyi tidak
// menjadi kolom.
const faseFStudentA = curriculumForStudent(
  { program: "Paket C", phase: "F", className: "XII", electiveSubjectCodes: ["C-BIO", "C-KIM", "C-FIS", "C-EKO"] },
  [],
);
const faseFStudentB = curriculumForStudent(
  { program: "Paket C", phase: "F", className: "XII", electiveSubjectCodes: ["C-EKO", "C-GEO", "C-SOS", "C-SEJMIN"] },
  [],
);
const ledgerColumns = ledgerColumnsForStudents([faseFStudentA, faseFStudentB]);
const ledgerCodes = ledgerColumns.map((column) => column.code);
check(
  "ledger_columns_union_electives",
  ["C-BIO", "C-KIM", "C-FIS", "C-EKO", "C-GEO", "C-SOS", "C-SEJMIN"].every((code) => ledgerCodes.includes(code))
    && eq(new Set(ledgerCodes).size, ledgerCodes.length)
    && ledgerCodes.indexOf("C-BIO") < ledgerCodes.indexOf("C-GEO"),
  ledgerCodes.join(","),
);
check(
  "ledger_columns_exclude_hidden",
  !ledgerColumnsForStudents([faseFStudentA, faseFStudentB], new Set(["C-SEJMIN"]))
    .some((column) => column.code === "C-SEJMIN"),
  "baris tersembunyi tidak menjadi kolom ledger",
);
check("ledger_average_filled_only", eq(ledgerAverage([80, null, 90, null]), 85), `avg=${ledgerAverage([80, null, 90, null])}`);
check("ledger_average_empty_null", eq(ledgerAverage([null, null]), null), `avg=${ledgerAverage([null, null])}`);
check("ledger_average_one_decimal", eq(ledgerAverage([80, 81, 82]), 81), `avg=${ledgerAverage([80, 81, 82])}`);


// --- Hak input nilai wali kelas: semua mapel, hanya rombel binaan ---
const waliKelasRows = [
  { periode_id: "PER-2526-1", ptk_id: "PTK-006", rombel_id: "ROM-005", aktif: true },
  { periode_id: "PER-2526-1", ptk_id: "PTK-006", rombel_id: "ROM-006", aktif: true },
  { periode_id: "PER-2526-1", ptk_id: "PTK-010", rombel_id: "ROM-007", aktif: true },
  { periode_id: "PER-2627-1", ptk_id: "PTK-006", rombel_id: "ROM-005", aktif: false },
];
check(
  "homeroom_grade_own_rombel",
  homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2526-1", rombel_id: "ROM-006" }),
  "peserta rombel binaan boleh dinilai wali kelasnya",
);
check(
  "homeroom_grade_other_rombel_rejected",
  !homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2526-1", rombel_id: "ROM-007" }),
  "peserta rombel wali kelas lain ditolak",
);
check(
  "homeroom_grade_unassigned_no_scope_rejected",
  !homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2526-1", rombel_id: "", program: "Paket C", kelas_kelompok: "X" }),
  "peserta tanpa rombel dan tanpa data rombel ditolak",
);
const rombelRows = [
  { rombel_id: "ROM-005", program: "Paket B", kelas_kelompok: "IX" },
  { rombel_id: "ROM-006", program: "Paket B", kelas_kelompok: "IX" },
  { rombel_id: "ROM-007", program: "Paket C", kelas_kelompok: "X" },
  { rombel_id: "ROM-001", program: "Paket A", kelas_kelompok: "Paket A" },
];
check(
  "homeroom_grade_unassigned_same_class_allowed",
  homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2526-1", rombel_id: "", program: "Paket B", kelas_kelompok: "IX" }, rombelRows)
  && !homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2526-1", rombel_id: "", program: "Paket C", kelas_kelompok: "X" }, rombelRows),
  "peserta belum berombel boleh diinput wali kelas program+kelas yang sama, kelas lain ditolak",
);
check(
  "homeroom_grade_unassigned_paket_a_allowed",
  homeroomCanGradeStudent(
    [{ periode_id: "PER-2425-1", ptk_id: "PTK-003", rombel_id: "ROM-001", aktif: true }],
    "PTK-003", "PER-2425-1",
    { periode_id: "PER-2425-1", rombel_id: null, program: "Paket A", kelas_kelompok: "VI" },
    rombelRows,
  ),
  "peserta Paket A belum berombel boleh diinput wali kelas Paket A",
);
check(
  "homeroom_grade_inactive_assignment_rejected",
  !homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2627-1", { periode_id: "PER-2627-1", rombel_id: "ROM-005" }),
  "penugasan tidak aktif pada periode sesi ditolak",
);
check(
  "homeroom_grade_other_period_rejected",
  !homeroomCanGradeStudent(waliKelasRows, "PTK-006", "PER-2526-1", { periode_id: "PER-2627-1", rombel_id: "ROM-005" }),
  "peserta periode lain ditolak",
);

// --- Impor nilai Excel: parsing sel dan pemetaan file ke sel nilai ---
check("import_cell_empty", parseScoreCell("  ").kind === "empty", "sel kosong tidak mengubah nilai");
check("import_cell_integer", eq(parseScoreCell("85").value, 85), "nilai bulat");
check("import_cell_decimal_comma", eq(parseScoreCell("85,5").value, 85.5), "desimal koma Excel Indonesia");
check("import_cell_decimal_dot", eq(parseScoreCell("85.5").value, 85.5), "desimal titik");
check("import_cell_zero", eq(parseScoreCell("0").value, 0), "nol berarti belum dinilai");
check("import_cell_over_100_invalid", parseScoreCell("150").kind === "invalid", "di atas 100 tidak valid");
check("import_cell_text_invalid", parseScoreCell("delapan").kind === "invalid", "teks tidak valid");
check("import_cell_negative_invalid", parseScoreCell("-5").kind === "invalid", "negatif tidak valid");
check(
  "import_template_headers_duplicate_codes",
  eq(excelTemplateHeaders(["TP 1.1", "TP 1.1", "TP 1.2"]).join("|"),
    "NISN|Nama Peserta Didik|TP 1.1|TP 1.1 (2)|TP 1.2|ASAS"),
  excelTemplateHeaders(["TP 1.1", "TP 1.1", "TP 1.2"]).join("|"),
);
const importStudents = [
  { id: 1, nisn: "0023252223" },
  { id: 2, nisn: "0111891009" },
];
const importPlan = planExcelImport(
  [
    ["Format nilai contoh"],
    ["NISN", "Nama Peserta Didik", "TP1.1", "TP 1.2", "ASAS", "Rata-rata"],
    ["0023252223", "Peserta Satu", "85", "78,5", "80", "81"],
    ["111891009", "Peserta Dua", "", "delapan", "150", ""],
    ["9999999999", "Bukan Rombel", "90", "90", "90", ""],
  ],
  importStudents,
  ["TP 1.1", "TP 1.2"],
);
check("import_plan_header_found", importPlan.headerFound, "kepala NISN ditemukan sesudah baris judul");
check(
  "import_plan_matched_students",
  eq(importPlan.matchedStudentIds.join(","), "1,2"),
  JSON.stringify(importPlan.matchedStudentIds),
);
check(
  "import_plan_cells_mapped",
  eq(importPlan.cells.length, 5)
    && eq(importPlan.cells[0].column, 0) && eq(importPlan.cells[0].parse.value, 85)
    && eq(importPlan.cells[1].parse.value, 78.5)
    && eq(importPlan.cells[2].column, 2),
  JSON.stringify(importPlan.cells),
);
check(
  "import_plan_invalid_cells_kept_for_preview",
  eq(importPlan.cells.filter((cell) => cell.parse.kind === "invalid").length, 2),
  JSON.stringify(importPlan.cells),
);
check("import_plan_empty_cells_counted", eq(importPlan.emptyCells, 1), `empty=${importPlan.emptyCells}`);
check(
  "import_plan_unknown_nisn_reported",
  eq(importPlan.unknownNisn.join(","), "9999999999"),
  JSON.stringify(importPlan.unknownNisn),
);
check(
  "import_plan_unknown_column_reported",
  eq(importPlan.unknownColumns.join(","), "Rata-rata"),
  JSON.stringify(importPlan.unknownColumns),
);
const noHeaderPlan = planExcelImport([["a", "b"]], importStudents, ["TP 1.1"]);
check("import_plan_no_header", !noHeaderPlan.headerFound && eq(noHeaderPlan.cells.length, 0), "tanpa kepala NISN tidak ada sel");

// Agama peserta didik (2026-12-16): baris agama rapor mengikuti agama
// peserta, bawaan Islam; nama Sejarah Wajib berlaku di lingkup Kelas X;
// kelas peserta adalah pilihan per program dengan fase turunan.
const islamRow = curriculumForStudent({ program: "Paket C", phase: "E", className: "X", religion: "Islam" })[0];
check("agama_islam_row", islamRow.code === "C-PABP" && islamRow.name === "Pendidikan Agama Islam dan Budi Pekerti", JSON.stringify(islamRow));
const kristenRow = curriculumForStudent({ program: "Paket B", phase: "D", className: "VIII", religion: "Kristen" })[0];
check("agama_kristen_row", kristenRow.code === "B-PAKR" && kristenRow.name === "Pendidikan Agama Kristen dan Budi Pekerti", JSON.stringify(kristenRow));
const khonghucuRow = curriculumForStudent({ program: "Paket A", phase: "B", className: "III", religion: "Khonghucu" })[0];
check("agama_khonghucu_row", khonghucuRow.code === "A-PAKH" && khonghucuRow.name === "Pendidikan Agama Khonghucu dan Budi Pekerti", JSON.stringify(khonghucuRow));
const defaultReligionRow = curriculumForStudent({ program: "Paket C", phase: "F", className: "XI", electiveSubjectCodes: [] })[0];
check("agama_default_islam", defaultReligionRow.code === "C-PABP", JSON.stringify(defaultReligionRow));
check("agama_normalize", normalizeReligion(" katolik ") === "Katolik" && normalizeReligion("") === "Islam" && normalizeReligion(" buddha ") === "Buddha" && normalizeReligion("Sikh") === null);
check("agama_subject_code", religionSubjectCode("Paket B", "Hindu") === "B-PAHI" && religionForSubjectCode("C-PAKT") === "Katolik" && religionForSubjectCode("C-BIND") === null);
check("ledger_label_agama_kristen", eq(ledgerShortLabel({ code: "C-PAKR", name: "Pendidikan Agama Kristen dan Budi Pekerti" }), "Agama Kristen"));
const mixedReligionColumns = ledgerColumnsForStudents([
  curriculumForStudent({ program: "Paket C", phase: "E", className: "X", religion: "Islam" }),
  curriculumForStudent({ program: "Paket C", phase: "E", className: "X", religion: "Kristen" }),
]);
check(
  "ledger_mixed_religion_columns",
  mixedReligionColumns.filter((column) => column.code === "C-PABP" || column.code === "C-PAKR").length === 2,
  mixedReligionColumns.map((column) => column.code).join(","),
);
check("sejarah_wajib_kelas_x", subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "X") === "Sejarah Wajib"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "E") === "Sejarah Wajib");
check("sejarah_tk_lanjut_kelas_xi", subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "XI") === "Sejarah Tingkat Lanjut"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "F") === "Sejarah Tingkat Lanjut"
  && subjectDisplayName("C-BIND", "Bahasa Indonesia", "X") === "Bahasa Indonesia");
check("kelas_valid_per_program", validateStudentScope({ program: "Paket B", className: "VIII", religion: "Islam" }) === null
  && validateStudentScope({ program: "Paket C", className: "XII" }) === null);
check("kelas_invalid_rejected", validateStudentScope({ program: "Paket B", className: "X" }) !== null
  && validateStudentScope({ program: "Paket A", className: "VII" }) !== null
  && validateStudentScope({ program: "Paket C", className: "10" }) !== null);
check("agama_invalid_rejected", validateStudentScope({ program: "Paket C", className: "X", religion: "Sikh" }) !== null
  && validateStudentScope({ program: "Paket C", className: "X", religion: "Buddha" }) === null);
check("fase_turunan_kelas", phaseForClass("Paket A", "II") === "A" && phaseForClass("Paket A", "VI") === "C"
  && phaseForClass("Paket B", "IX") === "D" && phaseForClass("Paket C", "X") === "E"
  && phaseForClass("Paket C", "XII") === "F" && phaseForClass("Paket B", "X") === "");
check("rombel_gabungan_valid", isValidClassGroupScope("Paket A", "Paket A") && phaseForClassGroup("Paket A", "Paket A") === "A-C"
  && isValidClassGroupScope("Paket C", "XI") && !isValidClassGroupScope("Paket B", "X"));
// Pilihan tahun dropdown Tambah Periode mencakup tahun berikutnya dan
// tidak membuka rentang yang tidak masuk akal.
const yearOptions = startYearOptions(seedPeriods, 2026);
check("period_year_options", yearOptions.includes(2028) && yearOptions[0] === 2023 && yearOptions[yearOptions.length - 1] === 2033, yearOptions.join(","));
// NISN peserta lama yang belum terdaftar di periode kerja didaftarkan
// (enroll), bukan ditolak duplikat; duplikat hanya bila sudah terdaftar.
check("nisn_enroll_existing", classifyNisnSave({ ownerExists: true, ownerEnrolledInPeriod: false, sameStudent: false }) === "enroll");
check("nisn_duplicate_enrolled", classifyNisnSave({ ownerExists: true, ownerEnrolledInPeriod: true, sameStudent: false }) === "duplicate");
check("nisn_new_and_edit", classifyNisnSave({ ownerExists: false, ownerEnrolledInPeriod: false, sameStudent: false }) === "new"
  && classifyNisnSave({ ownerExists: true, ownerEnrolledInPeriod: true, sameStudent: true }) === "edit");

// Nilai Akhir pamong/tutor (2026-12-17): lingkup hanya kelas/mapel
// penugasan guru, penugasan gabungan program diuraikan per kelas, nama
// Sejarah Wajib berlaku di Kelas X, dan nilai mapel guru lain disaring
// dari data yang dikirim ke klien teacher.
const tutorAssignments = [
  { program: "Paket C", className: "X", subjectCode: "C-SEJMIN", subject: "Sejarah Tingkat Lanjut" },
  { program: "Paket C", className: "XI", subjectCode: "C-SEJMIN", subject: "Sejarah Tingkat Lanjut" },
  { program: "Paket B", className: "Paket B", subjectCode: "B-IPS", subject: "Ilmu Pengetahuan Sosial" },
  { program: "Paket C", className: "X", subjectCode: "C-EKO", subject: "Ekonomi" },
];
const tutorScopes = finalScoreScopes(tutorAssignments);
check(
  "nilai_akhir_scopes_from_assignments",
  eq(tutorScopes.map((scope) => scope.key).join(","), "Paket B|VII,Paket B|VIII,Paket B|IX,Paket C|X,Paket C|XI"),
  tutorScopes.map((scope) => scope.key).join(","),
);
const kelasXSubjects = finalScoreSubjects(tutorAssignments, "Paket C", "X");
check(
  "nilai_akhir_subjects_kelas_x_sejarah_wajib",
  eq(kelasXSubjects.map((subject) => `${subject.code}:${subject.name}`).join("|"), "C-EKO:Ekonomi|C-SEJMIN:Sejarah Wajib"),
  JSON.stringify(kelasXSubjects),
);
const kelasXISubjects = finalScoreSubjects(tutorAssignments, "Paket C", "XI");
check(
  "nilai_akhir_subjects_kelas_xi_tk_lanjut",
  eq(kelasXISubjects.map((subject) => subject.name).join("|"), "Sejarah Tingkat Lanjut"),
  JSON.stringify(kelasXISubjects),
);
check(
  "nilai_akhir_subjects_outside_scope_empty",
  eq(finalScoreSubjects(tutorAssignments, "Paket C", "XII").length, 0)
    && eq(finalScoreSubjects(tutorAssignments, "Paket A", "I").length, 0),
  "kelas tanpa penugasan tidak menghasilkan kolom mapel",
);
const filteredStudent = filterScoreMapsToSubjects(
  {
    scoreMap: { "C-SEJMIN:tp-1": 80, "C-SEJMIN:1": 80, "C-BIND:tp-9": 90 },
    asasMap: { "C-SEJMIN": 85, "C-BIND": 88 },
  },
  new Set(["C-SEJMIN", "C-EKO"]),
);
check(
  "teacher_scores_filtered_to_own_subjects",
  eq(Object.keys(filteredStudent.scoreMap).sort().join(","), "C-SEJMIN:1,C-SEJMIN:tp-1")
    && eq(Object.keys(filteredStudent.asasMap).join(","), "C-SEJMIN"),
  JSON.stringify(filteredStudent),
);

// Permintaan tutor 2026-12-17: urutan abjad peserta, agama Buddha, dan
// batas tahun ajaran input nilai wali kelas.
const buddhaRow = curriculumForStudent({ program: "Paket C", phase: "E", className: "X", religion: "Buddha" })[0];
check("agama_buddha_row", buddhaRow.code === "C-PABU" && buddhaRow.name === "Pendidikan Agama Buddha dan Budi Pekerti", JSON.stringify(buddhaRow));
check("agama_buddha_subject_code", religionSubjectCode("Paket A", "Buddha") === "A-PABU"
  && religionSubjectCode("Paket B", "Buddha") === "B-PABU"
  && religionForSubjectCode("C-PABU") === "Buddha");
check("ledger_label_agama_buddha", eq(ledgerShortLabel({ code: "C-PABU", name: "Pendidikan Agama Buddha dan Budi Pekerti" }), "Agama Buddha"));
check("mulok_paket_c_rows", curriculumForStudent({ program: "Paket C", phase: "E", className: "X" }).some((row) => row.code === "C-MULOK")
  && curriculumForStudent({ program: "Paket C", phase: "F", className: "XII", electiveSubjectCodes: [] }).some((row) => row.code === "C-MULOK"));
const sortedNames = sortStudentsByName([
  { name: "SAHABUDIN IP JA'APAR", nisn: "3888956614" },
  { name: "muaz a piantae", nisn: "0131244419" },
  { name: "JASMANI HARUNA", nisn: "3816419746" },
  { name: "Muaz A Piantae", nisn: "0011111111" },
]).map((student) => student.nisn);
check("peserta_urut_abjad", eq(sortedNames.join(","), "3816419746,0011111111,0131244419,3888956614"), sortedNames.join(","));
check("wali_kelas_batas_tahun_ajaran", homeroomCanInputGradesInYear("2024/2025")
  && homeroomCanInputGradesInYear("2025/2026")
  && !homeroomCanInputGradesInYear("2026/2027")
  && !homeroomCanInputGradesInYear("2023/2024")
  && !homeroomCanInputGradesInYear(""));

// Permintaan tutor 2026-12-18, ditegaskan 2026-12-23: Sejarah Paket C
// tahun ajaran lama (2024/2025 dan 2025/2026) dua mapel terpisah —
// "Sejarah Indonesia" (C-SEJIND, XI/XII) dan "Sejarah Peminatan"
// (C-SEJMIN, X/XI/XII); tahun berjalan tetap Sejarah Wajib (X) /
// Sejarah Tingkat Lanjut (XI/XII); rapor Fase F tahun lama dua baris
// terpisah.
check("sejarah_peminatan_tahun_lama",
  subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "X", "2025/2026") === "Sejarah Peminatan"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "XI", "2024/2025") === "Sejarah Peminatan"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "XII", "2025/2026") === "Sejarah Peminatan"
  && subjectDisplayName("C-SEJIND", "Sejarah Wajib", "XI", "2025/2026") === "Sejarah Indonesia"
  && subjectDisplayName("C-SEJIND", "Sejarah Wajib", "XII", "2024/2025") === "Sejarah Indonesia"
  && subjectDisplayName("C-BIND", "Bahasa Indonesia", "X", "2025/2026") === "Bahasa Indonesia");
check("sejarah_tahun_berjalan_tetap",
  subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "X", "2026/2027") === "Sejarah Wajib"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "XI", "2026/2027") === "Sejarah Tingkat Lanjut"
  && subjectDisplayName("C-SEJIND", "Sejarah Wajib", "XI", "2026/2027") === "Sejarah Wajib"
  && subjectDisplayName("C-SEJMIN", "Sejarah Tingkat Lanjut", "X", "2027/2028") === "Sejarah Wajib");
const faseEPeminatan = curriculumForStudent({ program: "Paket C", phase: "E", className: "X" }, [], "2025/2026");
check("rapor_fase_e_sejarah_peminatan",
  faseEPeminatan.filter((row) => row.name === "Sejarah Peminatan").length === 1
  && faseEPeminatan.find((row) => row.code === "C-SEJMIN")?.name === "Sejarah Peminatan"
  && !faseEPeminatan.some((row) => row.name === "Sejarah Wajib"));
const faseFPeminatan = curriculumForStudent(
  { program: "Paket C", phase: "F", className: "XI", electiveSubjectCodes: ["C-BIO", "C-EKO", "C-GEO", "C-SEJMIN"] },
  offeredFaseF,
  "2024/2025",
);
const peminatanRows = faseFPeminatan.filter((row) => row.name === "Sejarah Peminatan");
const indonesiaRows = faseFPeminatan.filter((row) => row.name === "Sejarah Indonesia");
check("rapor_fase_f_sejarah_indonesia_peminatan_terpisah",
  peminatanRows.length === 1
  && peminatanRows[0].code === "C-SEJMIN"
  && peminatanRows[0].groupName === "Mata Pelajaran Pilihan"
  && !peminatanRows[0].sourceCodes
  && indonesiaRows.length === 1
  && indonesiaRows[0].code === "C-SEJIND"
  && indonesiaRows[0].groupName === "Mata Pelajaran Wajib"
  && !faseFPeminatan.some((row) => row.name === "Sejarah Tingkat Lanjut" || row.name === "Sejarah" || row.name === "Sejarah Wajib"),
  JSON.stringify(faseFPeminatan.filter((row) => row.code.includes("SEJ"))));
const faseFPeminatanNoChoice = curriculumForStudent(
  { program: "Paket C", phase: "F", className: "XII", electiveSubjectCodes: [] },
  offeredFaseF,
  "2025/2026",
);
check("rapor_fase_f_peminatan_tanpa_pilihan",
  faseFPeminatanNoChoice.filter((row) => row.name === "Sejarah Peminatan").length === 1
  && faseFPeminatanNoChoice.filter((row) => row.name === "Sejarah Indonesia").length === 1);
check("ledger_label_sejarah_peminatan",
  eq(ledgerShortLabel({ code: "C-SEJMIN", name: "Sejarah Peminatan" }).replace(/\u00AD/g, ""), "Sejarah Peminatan")
  && eq(ledgerShortLabel({ code: "C-SEJIND", name: "Sejarah Indonesia" }).replace(/\u00AD/g, ""), "Sejarah Indonesia"));
check("nilai_akhir_sejarah_peminatan",
  eq(finalScoreSubjects(tutorAssignments, "Paket C", "X", "2025/2026").map((subject) => subject.name).join("|"), "Ekonomi|Sejarah Peminatan")
  && eq(finalScoreSubjects(tutorAssignments, "Paket C", "XI", "2024/2025").map((subject) => subject.name).join("|"), "Sejarah Peminatan"));

// Permintaan tutor 2026-12-23: opsi kertas A4/F4 di semua cetakan.
check("kertas_bawaan_a4", normalizePaperSize("") === "A4" && normalizePaperSize(null) === "A4" && normalizePaperSize("F4") === "F4" && normalizePaperSize("folio") === "A4");
check("kertas_css_a4", paperPageCss("A4").includes("size: 210mm 297mm") && paperPageCss("A4").includes("@page ledger { size: 297mm 210mm"));
check("kertas_css_f4", paperPageCss("F4").includes("size: 215mm 330mm") && paperPageCss("F4").includes("@page ledger { size: 330mm 215mm"));
check("kertas_css_landscape", paperPageCss("F4", "landscape").startsWith("@page { size: 330mm 215mm; margin: 8mm; }") && paperPageCss("A4", "landscape").startsWith("@page { size: 297mm 210mm; margin: 8mm; }"));

console.log(JSON.stringify({ ok: checks.every((c) => c.ok), checks }, null, 2));
if (checks.some((c) => !c.ok)) process.exit(2);
