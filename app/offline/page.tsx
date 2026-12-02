import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Card } from "../components/ui/primitives";

export default function OfflinePage() {
  return (
    <main className="grid min-h-screen place-items-center bg-app-bg p-4">
      <Card className="w-full max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-app-accent-soft text-app-navy">
          <WifiOff size={24} />
        </div>
        <span className="mt-4 block text-[11px] font-bold tracking-[0.14em] text-app-blue">MODE OFFLINE</span>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-app-ink">E-Rapor membutuhkan koneksi</h1>
        <p className="mx-auto mt-3 max-w-md text-[13px] leading-6 text-app-muted">
          Halaman ini ditampilkan karena perangkat tidak dapat menjangkau server. Periksa koneksi internet, lalu buka kembali E-Rapor.
        </p>
        <Link href="/" className="mt-6 inline-flex min-h-10 items-center justify-center rounded-xl border border-app-accent bg-app-accent px-4 text-[13px] font-semibold text-app-ink hover:bg-app-gold">
          Coba buka E-Rapor
        </Link>
      </Card>
    </main>
  );
}
