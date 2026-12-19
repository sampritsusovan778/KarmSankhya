import type { Metadata } from "next";
import "./globals.css";
import { getActiveLocale } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "SankhyaKarm — MoSPI Skill Intelligence Platform",
  description:
    "AI-enabled Skill Intelligence and Competency Management Platform for India's Official Statistical System.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getActiveLocale();

  return (
    <html lang={locale}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
