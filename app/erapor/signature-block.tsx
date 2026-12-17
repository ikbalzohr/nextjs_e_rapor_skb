"use client";

import { formatReportDate } from "./report-utils";

// Blok tanda tangan dua kolom untuk cetakan Nilai Akhir tutor dan
// Ledger wali kelas (permintaan tutor 2026-12-17), mengikuti pola
// tanda tangan rapor: kiri penandatangan dokumen (Pengampu Mata
// Pelajaran / Wali Kelas) didahului tempat dan tanggal rapor, kanan
// Kepala satuan pendidikan dari pengaturan periode. Hanya tampil pada
// cetakan (kelas ledger-signature disembunyikan di layar lewat CSS),
// dengan ruang kosong untuk tanda tangan basah.
type Props = {
  leftLabel: string;
  leftName?: string;
  leftNip?: string;
  schoolName: string;
  principalName?: string;
  principalNip?: string;
  reportPlace?: string;
  reportDate?: string;
  // Redaksi "Mengetahui," di atas kedua blok tanda tangan (permintaan
  // tutor untuk cetakan Nilai Akhir pamong/tutor, 2026-12-17).
  mengetahui?: boolean;
};

export default function SignatureBlock({
  leftLabel,
  leftName,
  leftNip,
  schoolName,
  principalName,
  principalNip,
  reportPlace,
  reportDate,
  mengetahui = false,
}: Props) {
  const placeDate = [reportPlace, reportDate ? formatReportDate(reportDate) : ""]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="ledger-signature" aria-hidden="true">
      <div>
        <span>{mengetahui ? "Mengetahui," : placeDate || " "}</span>
        <span>{leftLabel}</span>
        <b>({leftName || "........................................"})</b>
        {leftNip ? <small>NIP. {leftNip}</small> : null}
      </div>
      <div>
        <span>{mengetahui ? placeDate || " " : "Mengetahui,"}</span>
        <span>Kepala {schoolName}</span>
        <b>({principalName || "........................................"})</b>
        <small>NIP. {principalNip || "................................"}</small>
      </div>
    </div>
  );
}
