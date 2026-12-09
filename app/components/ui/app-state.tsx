import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, Card } from "./primitives";

export function AppLoadingState() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat data E-Rapor">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-app-blue" role="status">
        <RefreshCw size={16} className="animate-spin" />
        Memuat data periode, mohon tunggu…
      </div>
      <Card className="overflow-hidden p-6 md:p-7">
        <div className="animate-pulse">
          <div className="h-3 w-32 rounded-full bg-app-surface-muted" />
          <div className="mt-4 h-8 w-[min(78%,520px)] rounded-xl bg-app-surface-muted" />
          <div className="mt-3 h-4 w-[min(92%,680px)] rounded-lg bg-app-surface-muted" />
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-24 rounded-2xl border border-app-border bg-app-surface-muted/55" />
            ))}
          </div>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <Card key={item} className="h-64 animate-pulse bg-app-surface-muted/40" />
        ))}
      </div>
      <span className="sr-only">Sedang memuat data periode aktif.</span>
    </div>
  );
}

export function AppLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="mx-auto max-w-2xl p-6 text-center sm:p-8" role="alert">
      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-app-danger/10 text-app-danger">
        <AlertTriangle size={24} />
      </div>
      <h2 className="mt-4 font-serif text-xl font-semibold text-app-ink">Data periode belum dapat dimuat</h2>
      <p className="mx-auto mt-2 max-w-lg text-[13px] leading-6 text-app-muted">{message}</p>
      <Button variant="primary" className="mt-5" onClick={onRetry}>
        <RefreshCw size={16} />
        Coba lagi
      </Button>
    </Card>
  );
}
