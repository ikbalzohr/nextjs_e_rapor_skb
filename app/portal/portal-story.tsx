"use client";

import { CalendarDays, GraduationCap, LockKeyhole, Users } from "lucide-react";

export default function PortalStory() {
  const features = [
    { icon: CalendarDays, title: "Data terpisah per periode", detail: "Riwayat semester lama tetap aman" },
    { icon: Users, title: "Akses sesuai tugas pada SK", detail: "Admin, pengampu, dan wali kelas" },
    { icon: LockKeyhole, title: "Sesi kerja terkunci", detail: "Periode tidak berubah setelah login" },
  ];

  return (
    <section className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-app-ink via-app-navy to-app-blue px-[clamp(34px,5vw,78px)] py-11 text-white lg:flex lg:flex-col">
      <div className="relative z-10 flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-app-accent text-app-ink shadow-[0_12px_28px_rgba(255,214,10,.18)]">
          <GraduationCap size={28} />
        </div>
        <div>
          <strong className="block font-serif text-xl font-semibold tracking-[-0.035em]">E-Rapor</strong>
          <span className="mt-1 block text-[11px] font-bold tracking-[0.23em] text-app-accent">SKB BUOL</span>
        </div>
      </div>

      <div className="relative z-10 my-auto max-w-2xl py-16">
        <span className="text-[11px] font-bold tracking-[0.12em] text-app-accent">
          KURIKULUM MERDEKA - PENDIDIKAN KESETARAAN
        </span>
        <h1 className="mt-5 max-w-xl font-serif text-[clamp(40px,4.6vw,66px)] font-semibold leading-[1.04] tracking-[-0.055em]">
          Satu periode, satu ruang kerja yang tertib.
        </h1>
        <p className="mt-5 max-w-xl text-[14px] leading-7 text-white/72">
          Data warga belajar, wali kelas, pengampu, nilai, kehadiran, dan rapor dipisahkan berdasarkan tahun ajaran serta semester.
        </p>

        <div className="mt-9 space-y-4">
          {features.map(({ icon: Icon, title, detail }) => (
            <div className="flex items-center gap-3" key={title}>
              <span className="grid size-10 place-items-center rounded-xl bg-white/[0.07] text-app-accent">
                <Icon size={19} />
              </span>
              <span>
                <strong className="block text-[12.5px] font-semibold">{title}</strong>
                <small className="mt-1 block text-[11px] text-white/52">{detail}</small>
              </span>
            </div>
          ))}
        </div>
      </div>

      <small className="relative z-10 text-[11px] text-white/45">
        UPT SPNF SKB Mopani Buol - Kabupaten Buol
      </small>
    </section>
  );
}
