import type { Metadata } from "next";
import {
  IBM_Plex_Mono,
  Lexend,
  Noto_Sans_Devanagari,
} from "next/font/google";
import "./globals.css";
import { getActiveLocale } from "@/lib/i18n/server";

const lexend = Lexend({
  subsets: ["latin"],
  variable: "--font-lexend",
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
      className={`${lexend.variable} ${ibmMono.variable} ${devanagari.variable}`}
    >
      <body className="min-h-screen bg-[#EEF0F2] font-sans text-[#0F1115] antialiased">
        {children}
      </body>
    </html>
  );
}
