"use client";

import {
  BookOpenCheck,
  CircleHelp,
  Database,
  FileText,
  GraduationCap,
  Keyboard,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { DialogFrame } from "./ui/dialog";
import { Button, Card } from "./ui/primitives";
import type { CurrentUser } from "../erapor/types";

type Props = {
  open: boolean;
  currentUser: CurrentUser;
  academicYear: string;
  semester: number;
  onClose: () => void;
};

const roleGuides = {
  admin: [
    "Kelola peserta, PTK, rombel, mata pelajaran, dan penugasan melalui Data Master.",
    "Pantau kelengkapan nilai, catatan wali kelas, dan pilihan mapel dari Ringkasan.",
    "Finalisasi periode melalui Verifikasi, lalu tinjau dan cetak rapor dari Rapor & PDF.",
  ],
  teacher: [
    "Buka ATP & TP untuk memastikan tujuan pembelajaran yang digunakan pada periode aktif.",
    "Masuk ke Input Nilai, pilih program, kelas, mata pelajaran, lalu simpan nilai per TP.",
    "Gunakan Ringkasan untuk melihat pekerjaan yang masih perlu dilengkapi.",
  ],
  homeroom: [
    "Pantau peserta binaan dan kelengkapan rapor dari Ringkasan.",
    "Lengkapi kehadiran, catatan wali kelas, dan informasi rapor yang menjadi kewenangan wali kelas.",
    "Tinjau hasil akhir pada Rapor & PDF setelah data dinyatakan lengkap.",
  ],
} as const;

export default function HelpDialog({
  open,
  currentUser,
  academicYear,
  semester,
  onClose,
}: Props) {
  const roleKey = currentUser.role === "admin"
    ? "admin"
    : currentUser.role === "teacher"
      ? "teacher"
      : "homeroom";

  const titleId = "erapor-help-title";
  const descriptionId = "erapor-help-description";

  return (
    <DialogFrame
      open={open}
      onClose={onClose}
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      className="w-[min(94vw,760px)]"
    >
      <Card className="max-h-[88vh] overflow-hidden shadow-[0_24px_80px_rgba(0,8,20,.24)]">
        <header className="flex items-start justify-between gap-4 border-b border-app-border px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-app-accent-soft text-app-navy">
              <CircleHelp size={23} />
            </div>
            <div>
              <span className="text-[11px] font-bold tracking-[0.12em] text-app-blue">
                PANDUAN CEPAT
              </span>
              <h2
                id={titleId}
                className="mt-1 font-serif text-xl font-semibold tracking-[-0.03em] text-app-ink"
              >
                Menggunakan E-Rapor SKB Buol
              </h2>
              <p id={descriptionId} className="mt-1 text-[12.5px] text-app-muted">
                {currentUser.roleLabel} {"\u00B7"} Semester {semester === 1 ? "Ganjil" : "Genap"} {academicYear}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup panduan">
            <X size={18} />
          </Button>
        </header>

        <div className="max-h-[calc(88vh-132px)] overflow-y-auto p-5 sm:p-6">
          <section>
            <div className="mb-3 flex items-center gap-2">
              <BookOpenCheck size={17} className="text-app-blue" />
              <h3 className="font-serif text-base font-semibold text-app-ink">Alur kerja peran Anda</h3>
            </div>
            <ol className="grid gap-3">
              {roleGuides[roleKey].map((item, index) => (
                <li
                  key={item}
                  className="grid grid-cols-[32px_minmax(0,1fr)] gap-3 rounded-xl border border-app-border bg-app-surface-muted/45 p-3"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-app-navy text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <p className="self-center text-[13px] leading-5 text-app-muted">{item}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-app-border p-4">
              <div className="flex items-center gap-2 text-app-navy">
                <Database size={17} />
                <strong className="text-[13px]">Periode aktif</strong>
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-app-muted">
                Data yang Anda ubah mengikuti periode login saat ini. Periksa tahun ajaran dan semester di bagian atas sebelum menyimpan.
              </p>
            </div>
            <div className="rounded-xl border border-app-border p-4">
              <div className="flex items-center gap-2 text-app-navy">
                <ShieldCheck size={17} />
                <strong className="text-[13px]">Hak akses</strong>
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-app-muted">
                Menu dan aksi dibatasi sesuai peran. Jika sebuah data tidak dapat diubah, periksa status penguncian periode atau hubungi administrator.
              </p>
            </div>
            <div className="rounded-xl border border-app-border p-4">
              <div className="flex items-center gap-2 text-app-navy">
                <FileText size={17} />
                <strong className="text-[13px]">{roleKey === "teacher" ? "Status penyimpanan" : "Rapor & PDF"}</strong>
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-app-muted">
                {roleKey === "teacher" ? "Pastikan status Semua nilai tersimpan muncul sebelum berpindah kelas, mata pelajaran, atau bab ATP." : "Gunakan pratinjau rapor untuk memeriksa identitas, nilai, kehadiran, catatan, dan susunan halaman sebelum mencetak."}
              </p>
            </div>
            <div className="rounded-xl border border-app-border p-4">
              <div className="flex items-center gap-2 text-app-navy">
                <Keyboard size={17} />
                <strong className="text-[13px]">Navigasi keyboard</strong>
              </div>
              <p className="mt-2 text-[12.5px] leading-5 text-app-muted">
                Gunakan Tab dan Shift+Tab untuk berpindah kontrol, Enter/Spasi untuk mengaktifkan tombol, dan Esc untuk menutup dialog.
              </p>
            </div>
          </section>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link href="/panduan" onClick={onClose} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-app-border bg-white px-4 text-[13px] font-semibold text-app-blue transition hover:border-app-gold hover:bg-app-accent-soft hover:text-app-ink">Buka panduan lengkap</Link>
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-xl border border-app-blue/15 bg-app-blue/5 p-4">
            <GraduationCap size={20} className="shrink-0 text-app-blue" />
            <p className="text-[12.5px] leading-5 text-app-muted">
              E-Rapor menyimpan data melalui layanan database periode aktif. Tunggu notifikasi berhasil sebelum berpindah dari aksi penyimpanan penting.
            </p>
          </div>
        </div>
      </Card>
    </DialogFrame>
  );
}




