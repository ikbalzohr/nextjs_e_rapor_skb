import type { Metadata, Viewport } from "next";
import { Roboto, Roboto_Serif } from "next/font/google";
import "./globals.css";
import "./styles/design-system.css";
import NetworkRuntime from "./components/network-runtime";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-roboto",
  display: "swap",
});

const robotoSerif = Roboto_Serif({
  subsets: ["latin"],
  variable: "--font-roboto-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "E-Rapor SKB Buol",
  description:
    "Sistem pengelolaan nilai dan laporan hasil belajar Paket A, B, dan C UPT SPNF SKB Buol.",
  applicationName: "E-Rapor SKB Buol",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/icon-192.svg", sizes: "any", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "E-Rapor SKB",
  },
  other: {
    "codex-preview": "development",
  },
};

export const viewport: Viewport = {
  themeColor: "#001D3D",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={`${roboto.variable} ${robotoSerif.variable} font-sans antialiased`}>
        {children}
        <NetworkRuntime />
      </body>
    </html>
  );
}