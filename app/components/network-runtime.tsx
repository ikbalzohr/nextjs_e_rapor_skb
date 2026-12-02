"use client";

import { CheckCircle2, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "./ui/primitives";

export default function PwaRuntime() {
  const [online, setOnline] = useState(true);
  const [restored, setRestored] = useState(false);
  const wasOffline = useRef(false);

  useEffect(() => {
    window.setTimeout(() => setOnline(navigator.onLine), 0);

    const handleOffline = () => {
      wasOffline.current = true;
      setRestored(false);
      setOnline(false);
    };

    const handleOnline = () => {
      setOnline(true);
      if (wasOffline.current) {
        setRestored(true);
        wasOffline.current = false;
        window.setTimeout(() => setRestored(false), 2600);
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (online && !restored) return null;

  return (
    <div
      className={cn(
        "fixed bottom-4 left-1/2 z-[190] flex w-[min(92vw,560px)] -translate-x-1/2 items-center gap-3 rounded-2xl border bg-white px-4 py-3 text-[12.5px] font-medium shadow-[0_16px_48px_rgba(0,8,20,.18)]",
        online ? "border-app-success/25 text-app-success" : "border-app-gold/40 text-app-navy",
      )}
      role={online ? "status" : "alert"}
      aria-live={online ? "polite" : "assertive"}
      aria-atomic="true"
    >
      {online ? <CheckCircle2 size={18} /> : <WifiOff size={18} />}
      <span>
        {online
          ? "Koneksi kembali tersedia. E-Rapor siap disinkronkan."
          : "Anda sedang offline. Data yang belum tersimpan tidak dapat dikirim ke server."}
      </span>
    </div>
  );
}

