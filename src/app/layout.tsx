import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL("https://beranimudik.sultengprov.go.id"),
  title: "BERANI MUDIK PROV SULTENG 2026 | Dinas Perhubungan",
  description: "Sistem Pendaftaran Mudik Gratis Online Pemerintah Provinsi Sulawesi Tengah Tahun 2026. Aman, Nyaman, dan Gratis.",
  icons: {
    icon: "/logo-sulteng.png",
    shortcut: "/logo-sulteng.png",
    apple: "/logo-sulteng.png",
  },
  openGraph: {
    title: "BERANI MUDIK PROV SULTENG 2026 | Dinas Perhubungan",
    description: "Sistem Pendaftaran Mudik Gratis Online Pemerintah Provinsi Sulawesi Tengah Tahun 2026. Aman, Nyaman, dan Gratis.",
    url: "https://beranimudik.sultengprov.go.id",
    siteName: "BERANI MUDIK PROV SULTENG 2026",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/logo-sulteng.png",
        alt: "Logo Berani Mudik Pemerintah Provinsi Sulawesi Tengah",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "BERANI MUDIK PROV SULTENG 2026 | Dinas Perhubungan",
    description: "Sistem Pendaftaran Mudik Gratis Online Pemerintah Provinsi Sulawesi Tengah Tahun 2026. Aman, Nyaman, dan Gratis.",
    images: ["/logo-sulteng.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} antialiased font-sans`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
