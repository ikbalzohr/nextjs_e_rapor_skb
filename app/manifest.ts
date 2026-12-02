import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "E-Rapor SKB Buol",
    short_name: "E-Rapor SKB",
    description: "Sistem pengelolaan nilai dan laporan hasil belajar Paket A, B, dan C UPT SPNF SKB Buol.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F7F9",
    theme_color: "#001D3D",
    lang: "id",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}

