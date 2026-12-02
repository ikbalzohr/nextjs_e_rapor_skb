import Link from "next/link";
import { ArrowLeft, BookOpenCheck, CheckCircle2, Keyboard, Printer } from "lucide-react";
import { Card } from "../components/ui/primitives";

const sections = [
  {
    icon: <BookOpenCheck size={19} />,
    title: "Alur kerja",
    items: [
      "Pilih tahun ajaran dan semester sebelum masuk.",
      "Siapkan Data Master dan penugasan pada periode aktif.",
      "Isi nilai, kehadiran, dan catatan sesuai tugas masing-masing.",
      "Tinjau rapor sebelum verifikasi dan pencetakan.",
    ],
  },
  {
    icon: <Keyboard size={19} />,
    title: "Navigasi keyboard",
    items: [
      "Tab dan Shift+Tab untuk berpindah kontrol.",
      "Enter atau Spasi untuk mengaktifkan tombol.",
      "Esc untuk menutup dialog.",
      "Gunakan tautan Lewati ke konten utama di awal halaman.",
    ],
  },
  {
    icon: <Printer size={19} />,
    title: "Rapor dan PDF",
    items: [
      "Periksa identitas peserta didik sebelum mencetak.",
      "Pastikan nilai, kehadiran, dan catatan sudah lengkap.",
      "Gunakan pratinjau halaman untuk memeriksa susunan rapor.",
    ],
  },
];

export default function PanduanPage() {
  return (
    <main className="min-h-screen bg-app-bg px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl">
        <Link href="/" className="inline-flex items-center gap-2 text-[13px] font-semibold text-app-blue hover:text-app-ink">
          <ArrowLeft size={16} />
          Kembali ke E-Rapor
        </Link>

        <section className="mt-5 rounded-[24px] border border-app-accent/15 bg-gradient-to-br from-app-ink via-app-navy to-app-blue p-6 text-white shadow-[0_18px_42px_rgba(0,8,20,.16)] sm:p-8">
          <span className="text-[11px] font-bold tracking-[0.16em] text-app-accent">PANDUAN PENGGUNA</span>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Panduan E-Rapor SKB Buol</h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-6 text-white/75">
            Ringkasan penggunaan E-Rapor untuk pengelolaan data, penilaian, dan pencetakan laporan hasil belajar.
          </p>
        </section>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {sections.map((section) => (
            <Card key={section.title} className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-app-blue/10 text-app-blue">{section.icon}</span>
                <h2 className="font-serif text-lg font-semibold text-app-ink">{section.title}</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[12.5px] leading-5 text-app-muted">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-app-success" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
