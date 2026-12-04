// Regresi murni untuk narasi deskripsi capaian kompetensi
// (app/erapor/description.ts) — tidak butuh database maupun login.
// Jalankan: npm run test:description
// Membutuhkan Node >= 22.6 (type-stripping bawaan) untuk mengimpor .ts.
import {
  buildCompetencyDescription,
  finalScore,
  formatFinalScore,
} from "../app/erapor/description.ts";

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

check("final_score_rounding", eq(finalScore([78, 85, 74, 70, 95]), 80.4), String(finalScore([78, 85, 74, 70, 95])));
check("format_score_integer", eq(formatFinalScore(77), "77"), formatFinalScore(77));
check("format_score_decimal", eq(formatFinalScore(80.4), "80.4"), formatFinalScore(80.4));
check("format_score_null", eq(formatFinalScore(null), "-"), formatFinalScore(null));

console.log(JSON.stringify({ ok: checks.every((c) => c.ok), checks }, null, 2));
if (checks.some((c) => !c.ok)) process.exit(2);
