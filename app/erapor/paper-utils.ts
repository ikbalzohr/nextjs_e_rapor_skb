// Pilihan ukuran kertas cetak (permintaan tutor 2026-12-23): semua
// bagian cetak/print di semua role menyediakan A4 dan F4 (folio).
// Logika murni dipisah supaya bisa dites tanpa DOM.

export type PaperSize = "A4" | "F4";

export const PAPER_SIZES: Record<PaperSize, { widthMm: number; heightMm: number; label: string }> = {
  A4: { widthMm: 210, heightMm: 297, label: "A4 (210 × 297 mm)" },
  F4: { widthMm: 215, heightMm: 330, label: "F4 / Folio (215 × 330 mm)" },
};

export const PAPER_SIZE_STORAGE_KEY = "erapor-paper-size";

export function normalizePaperSize(value: unknown): PaperSize {
  return value === "F4" ? "F4" : "A4";
}

// CSS @page untuk ukuran kertas terpilih. Rapor portrait margin 0
// (padding lembar yang mengatur), ledger/Nilai Akhir landscape memakai
// halaman bernama "ledger" margin 8mm seperti sebelumnya.
export function paperPageCss(size: PaperSize, orientation: "portrait" | "landscape" = "portrait"): string {
  const { widthMm, heightMm } = PAPER_SIZES[size];
  // Cetakan tabel (ledger/Nilai Akhir) landscape: aturan @page bawaan
  // dibuat landscape juga, tidak hanya halaman bernama "ledger",
  // supaya orientasinya pasti di semua peramban.
  const defaultPage = orientation === "landscape"
    ? `@page { size: ${heightMm}mm ${widthMm}mm; margin: 8mm; }`
    : `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`;
  return [
    defaultPage,
    `@page ledger { size: ${heightMm}mm ${widthMm}mm; margin: 8mm; }`,
  ].join("\n");
}
