"use client";

import { useEffect, useState } from "react";
import { Field, SelectInput } from "../components/ui/controls";
import {
  PAPER_SIZES,
  PAPER_SIZE_STORAGE_KEY,
  normalizePaperSize,
  paperPageCss,
  type PaperSize,
} from "./paper-utils";

// Pilihan kertas diingat di perangkat supaya tutor yang printernya F4
// tidak memilih ulang setiap cetak. Bawaan A4 (perilaku lama).
export function usePaperSize(): [PaperSize, (size: PaperSize) => void] {
  const [paperSize, setPaperSizeState] = useState<PaperSize>("A4");

  useEffect(() => {
    try {
      setPaperSizeState(normalizePaperSize(window.localStorage.getItem(PAPER_SIZE_STORAGE_KEY)));
    } catch {
      // localStorage tidak tersedia: tetap A4.
    }
  }, []);

  const setPaperSize = (size: PaperSize) => {
    setPaperSizeState(size);
    try {
      window.localStorage.setItem(PAPER_SIZE_STORAGE_KEY, size);
    } catch {
      // Abaikan: pilihan tetap berlaku untuk sesi ini.
    }
  };

  return [paperSize, setPaperSize];
}

// Tandai ukuran pada <html> agar CSS lembar rapor menyesuaikan lebar/
// tinggi kertas, lalu suntikkan aturan @page ukuran terpilih sebelum
// dialog cetak dibuka. Aturan suntikan dibersihkan sesudah cetak.
export function printWithPaperSize(size: PaperSize, orientation: "portrait" | "landscape" = "portrait") {
  const root = document.documentElement;
  root.dataset.paper = size;
  let style = document.getElementById("erapor-paper-page") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "erapor-paper-page";
    document.head.appendChild(style);
  }
  style.textContent = paperPageCss(size, orientation);
  const cleanup = () => {
    style?.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

export function PaperSizeField({
  value,
  onChange,
}: {
  value: PaperSize;
  onChange: (size: PaperSize) => void;
}) {
  return (
    <Field label="Ukuran kertas cetak">
      <SelectInput
        value={value}
        onChange={(event) => onChange(normalizePaperSize(event.target.value))}
        aria-label="Ukuran kertas cetak"
      >
        {(Object.keys(PAPER_SIZES) as PaperSize[]).map((size) => (
          <option key={size} value={size}>{PAPER_SIZES[size].label}</option>
        ))}
      </SelectInput>
    </Field>
  );
}
