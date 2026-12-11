// Deskripsi capaian kompetensi mengikuti narasi workbook Rapor all-in-one
// SKB Buol (sheet REKAP_GANJIL / REKAP_GENAP), dengan penyesuaian:
// - Pembuka paragraf 1 mengikuti NILAI AKHIR (bukan selalu "sangat baik").
// - Tidak ada daftar kosong: bila tidak ada TP >= 85, paragraf disusun
//   dari TP yang meningkat saja.
// - Tanpa penjaga lintas mapel (bug salin-tempel di 9 mapel Excel).
// - Tanpa paragraf Profil Lulusan untuk Pemberdayaan/Keterampilan (belum
//   ada input 8 dimensi di aplikasi).

export type DescriptionPhase = "A" | "B" | "C" | "D" | "E" | "F";
export type DescriptionObjective = { description: string; score: number };

// Ambang yang dipakai Excel: TP >= 85 sangat baik, 71-84 meningkat,
// 1-70 butuh pendampingan, 0/kosong diabaikan.
export const TP_VERY_GOOD_MIN = 85;
export const TP_IMPROVING_MIN = 71;
export const TP_GUIDANCE_MAX = 70;

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Nilai akhir = rata-rata nilai TP yang dinilai ditambah ASAS sebagai
 * komponen ke-7 bila ASAS terisi. Tanpa pembobotan; ditampilkan maksimal
 * 1 desimal. Mengembalikan null bila belum ada nilai sama sekali.
 */
export function finalScore(values: number[], asas?: number | null): number | null {
  const assessed = values.filter((value) => Number.isFinite(value) && value > 0);
  if (asas !== undefined && asas !== null && Number.isFinite(asas) && asas > 0) assessed.push(asas);
  if (!assessed.length) return null;
  return roundToOneDecimal(assessed.reduce((sum, value) => sum + value, 0) / assessed.length);
}

export function formatFinalScore(score: number | null): string {
  if (score === null || score === undefined) return "-";
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

/**
 * Nilai akhir untuk CETAK (PDF): bilangan bulat (Math.round). Hanya
 * presentasi di PDF; nilai logika (finalScore, banda deskripsi,
 * rata-rata kelas) tetap memakai nilai apa adanya.
 */
export function formatPrintFinalScore(score: number | null): string {
  if (score === null || score === undefined) return "-";
  return String(Math.round(score));
}

type FinalBand = "sangat baik" | "baik" | "cukup" | "pendampingan";

function finalBand(score: number): FinalBand {
  if (score >= 85) return "sangat baik";
  if (score >= 75) return "baik";
  if (score >= 71) return "cukup";
  return "pendampingan";
}

function normalizeText(value: string): string {
  const cleaned = value.trim().replace(/[.!?]+$/, "");
  return cleaned ? `${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}` : "";
}

// Awalan paragraf 1 mengikuti template Excel (Fase A/B/C "Ananda ...",
// Fase D "Murid ... terutama", Fase E/F "Mencapai kompetensi ..."),
// dengan kata sifat mengikuti banda nilai akhir, bukan selalu "sangat baik".
function openingBase(phase: DescriptionPhase, band: FinalBand): string {
  if (band === "pendampingan") {
    if (phase === "A" || phase === "B" || phase === "C") return "Ananda masih memerlukan pendampingan";
    if (phase === "D") return "Murid masih memerlukan pendampingan dalam memahami konsep-konsep esensial";
    return "Murid masih memerlukan pendampingan";
  }
  if (phase === "A" || phase === "B" || phase === "C") return `Ananda menunjukkan penguasaan yang ${band}`;
  if (phase === "D") return `Murid telah menunjukkan pemahaman yang ${band} terhadap konsep-konsep esensial terutama`;
  return `Mencapai kompetensi ${band}`;
}

// Penghubung ke daftar TP: Excel memakai "dalam hal" untuk Fase E/F.
function listJoiner(phase: DescriptionPhase): string {
  return phase === "E" || phase === "F" ? " dalam hal " : " dalam ";
}

function asasBand(asas: number): string {
  if (asas >= 85) return "sangat bagus";
  if (asas >= 75) return "bagus";
  if (asas >= 71) return "cukup";
  return "masih butuh pendampingan";
}

function asasAdequacy(asas: number): string {
  if (asas >= 75) return "sangat memadai.";
  if (asas >= 71) return "cukup memadai.";
  return "masih perlu ditingkatkan.";
}

// Banda ASAS khusus Pemberdayaan/Keterampilan di Excel: 90/80/70.
function asasBandEmpowerment(asas: number): string {
  if (asas >= 90) return "sangat baik";
  if (asas >= 80) return "baik";
  if (asas >= 70) return "cukup";
  return "kurang dan perlu pendampingan";
}

function asasAdequacyEmpowerment(asas: number): string {
  if (asas >= 80) return "sangat memadai.";
  if (asas >= 70) return "cukup memadai.";
  return "kurang memadai.";
}

function asasParagraph(phase: DescriptionPhase, asas: number, empowerment: boolean): string {
  const band = empowerment ? asasBandEmpowerment(asas) : asasBand(asas);
  const adequacy = empowerment ? asasAdequacyEmpowerment(asas) : asasAdequacy(asas);
  return `Berdasarkan hasil Asesmen Sumatif Akhir Semester (ASAS), secara umum ${phase === "A" ? "Ananda " : ""}telah menunjukkan penguasaan yang ${band} terhadap konsep-konsep esensial pada mata pelajaran ini. Capaian ini mencerminkan pemahaman materi yang ${adequacy}`;
}

export type CompetencyDescriptionInput = {
  phase: DescriptionPhase;
  objectives: DescriptionObjective[];
  asas?: number | null;
  empowerment?: boolean;
  empowermentLabel?: "pemberdayaan" | "keterampilan";
  // Nilai akhir yang sudah dihitung di luar (mis. rata-rata nilai akhir
  // komponen mata pelajaran gabungan). Bila diisi, dipakai sebagai nilai
  // akhir untuk banda pembuka dan hasil, sementara paragraf tetap disusun
  // dari TP dan ASAS yang diberikan.
  scoreOverride?: number | null;
};

export function buildCompetencyDescription(input: CompetencyDescriptionInput): {
  score: number | null;
  description: string;
} {
  const scored = input.objectives
    .map((item) => ({ text: normalizeText(item.description), score: item.score }))
    .filter((item) => item.text && item.score > 0);
  const asas = input.asas ?? null;
  const hasAsas = asas !== null && asas > 0;
  if (!scored.length && !hasAsas) return { score: null, description: "" };
  const computedScore = finalScore(
    scored.map((item) => item.score),
    hasAsas ? asas : null,
  );
  const score = input.scoreOverride ?? computedScore;

  const paragraphs: string[] = [];

  if (input.empowerment) {
    // Pemberdayaan/Keterampilan: hanya TP terbaik (MAX) dan terburuk (MIN)
    // yang disebut namanya; tanpa paragraf Profil Lulusan.
    if (scored.length) {
      const best = [...scored].sort((a, b) => b.score - a.score)[0];
      const worst = [...scored].sort((a, b) => a.score - b.score)[0];
      const label = input.empowermentLabel ?? "pemberdayaan";
      let first = `Capaian kompetensi ${label} ${score !== null && score >= 80 ? "sangat baik" : "cukup baik"}. Capaian terbaik terlihat pada ${best.text}.`;
      if (worst.text !== best.text) {
        first += ` Meskipun demikian, murid masih memerlukan pendampingan intensif untuk menguatkan pemahaman dalam ${worst.text}.`;
      }
      paragraphs.push(first);
    }
    if (asas !== null && asas > 0) paragraphs.push(asasParagraph(input.phase, asas, true));
    return { score, description: paragraphs.join("\n\n") };
  }

  const strong = scored.filter((item) => item.score >= TP_VERY_GOOD_MIN).map((item) => item.text);
  const improving = scored
    .filter((item) => item.score >= TP_IMPROVING_MIN && item.score < TP_VERY_GOOD_MIN)
    .map((item) => item.text);
  const weak = scored.filter((item) => item.score <= TP_GUIDANCE_MAX).map((item) => item.text);
  const band = finalBand(score ?? 0);
  const open = openingBase(input.phase, band);
  const joiner = listJoiner(input.phase);

  if (strong.length) {
    paragraphs.push(
      `${open}${joiner}${strong.join(", ")}${improving.length ? ` serta menunjukkan peningkatan kualitas dalam ${improving.join(", ")}` : ""}.`,
    );
  } else if (improving.length) {
    paragraphs.push(
      band === "pendampingan"
        ? `${open}${joiner}${improving.join(", ")}.`
        : `${open}, dengan peningkatan kualitas dalam ${improving.join(", ")}.`,
    );
  }

  if (weak.length) {
    paragraphs.push(
      input.phase === "A"
        ? `Butuh pendampingan karena masih mengalami kesulitan dalam ${weak.join(", ")}.`
        : `Perlu peningkatan dalam hal ${weak.join(", ")}.`,
    );
  }

  if (asas !== null && asas > 0) paragraphs.push(asasParagraph(input.phase, asas, false));

  return { score, description: paragraphs.join("\n\n") };
}

export type MergedCompetencyComponent = {
  objectives: DescriptionObjective[];
  asas?: number | null;
};

/**
 * Nilai akhir gabungan (mis. IPA/IPS Fase E): rata-rata nilai akhir tiap
 * komponen yang sudah punya nilai; komponen tanpa nilai tidak dihitung.
 * Deskripsi disusun dari seluruh TP komponen (seperti satu mata pelajaran),
 * dengan pembuka mengikuti nilai akhir gabungan dan paragraf ASAS memakai
 * rata-rata ASAS komponennya.
 */
export function buildMergedCompetencyDescription(input: {
  phase: DescriptionPhase;
  components: MergedCompetencyComponent[];
}): { score: number | null; description: string } {
  const componentScores = input.components.map(
    (component) =>
      buildCompetencyDescription({
        phase: input.phase,
        objectives: component.objectives,
        asas: component.asas ?? null,
      }).score,
  );
  const scored = componentScores.filter((value): value is number => value !== null);
  if (!scored.length) return { score: null, description: "" };
  const score = roundToOneDecimal(scored.reduce((sum, value) => sum + value, 0) / scored.length);
  const asasValues = input.components
    .map((component) => component.asas ?? 0)
    .filter((value) => Number.isFinite(value) && value > 0);
  const asas = asasValues.length
    ? roundToOneDecimal(asasValues.reduce((sum, value) => sum + value, 0) / asasValues.length)
    : null;
  return buildCompetencyDescription({
    phase: input.phase,
    objectives: input.components.flatMap((component) => component.objectives),
    asas,
    scoreOverride: score,
  });
}
