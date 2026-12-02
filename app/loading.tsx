export default function Loading() {
  return (
    <main className="min-h-screen bg-app-bg px-4 py-8 text-app-ink sm:px-6" aria-busy="true">
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-2xl bg-app-accent font-bold text-app-ink">ER</div>
          <div>
            <strong className="block font-serif text-lg">E-Rapor SKB Buol</strong>
            <span className="text-xs text-app-muted">Menyiapkan aplikasi...</span>
          </div>
        </div>
        <div className="mt-8 animate-pulse space-y-5">
          <div className="h-44 rounded-[24px] border border-app-border bg-white" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 rounded-2xl border border-app-border bg-white" />)}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-64 rounded-2xl border border-app-border bg-white" />
            <div className="h-64 rounded-2xl border border-app-border bg-white" />
          </div>
        </div>
        <span className="sr-only">Memuat E-Rapor SKB Buol.</span>
      </div>
    </main>
  );
}
