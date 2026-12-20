import type { Metadata } from "next";
import {
  IBM_Plex_Mono,
  Inter,
  Newsreader,
  Noto_Sans_Devanagari,
} from "next/font/google";
import "./globals.css";
import { getActiveLocale } from "@/lib/i18n/server";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SankhyaKarm — MoSPI Skill Intelligence Platform",
  description:
    "AI-enabled Skill Intelligence and Competency Management Platform for India's Official Statistical System.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getActiveLocale();

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${newsreader.variable} ${ibmMono.variable} ${devanagari.variable}`}
    >
      <body className="min-h-screen bg-[#EEF0F2] font-sans text-[#0F1115] antialiased">
        {children}
      </body>
    </html>
  );
}
