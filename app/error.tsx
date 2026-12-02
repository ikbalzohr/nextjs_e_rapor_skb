"use client";

import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "./components/ui/primitives";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-app-bg p-4">
      <Card className="w-full max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-app-danger/10 text-app-danger">
          <AlertTriangle size={24} />
        </div>
        <span className="mt-4 block text-[11px] font-bold tracking-[0.14em] text-app-blue">E-RAPOR SKB BUOL</span>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-app-ink">Terjadi kendala pada aplikasi</h1>
        <p className="mx-auto mt-3 max-w-md text-[13px] leading-6 text-app-muted">
          Data Anda tidak otomatis dihapus. Coba muat ulang bagian ini. Jika kendala berulang, kembali ke halaman awal lalu masuk kembali.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button variant="primary" onClick={reset}><RefreshCw size={16} /> Coba lagi</Button>
          <Button onClick={() => router.push("/")}><Home size={16} /> Halaman awal</Button>
        </div>
      </Card>
    </main>
  );
}
