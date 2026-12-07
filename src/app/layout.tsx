import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  variable: "--font-jakarta",
  display: "swap",
  weight: "200 800",
});

const mono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-mono",
  display: "swap",
  weight: "100 800",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B0E11" },
    { media: "(prefers-color-scheme: light)", color: "#F4F7F9" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://p2p-desk-00.vercel.app"
  ),
  applicationName: "P2P Desk",
  manifest: "/manifest.webmanifest",
  title: "P2P Desk — Terminal P2P & Suite Contable Venezuela",
  description:
    "P2P Desk: registro automatizado de ganancias P&L, conciliación multibancos Venezuela, control de jornadas y provisión fiscal SENIAT.",
  appleWebApp: {
    capable: true,
    title: "P2P Desk",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/icons/icon-192x192.png",
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <html
      lang="es-VE"
      suppressHydrationWarning
      className={`dark ${jakarta.variable} ${mono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-alpine-snow font-sans text-alpine-ink dark:bg-[#0B0E11] dark:text-[#EAECEF]"
      >
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
