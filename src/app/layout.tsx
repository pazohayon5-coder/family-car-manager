import type { Metadata, Viewport } from "next";
// Fonts are bundled from npm (no Google Fonts download at build time, which failed on Vercel).
import "@fontsource-variable/heebo";
import "@fontsource-variable/rubik";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "הצי של דפנה · ניהול רכבי המשפחה",
  description: "רכבי המשפחה, מסמכי טסט וביטוח ותזכורות במקום אחד",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "הצי של דפנה", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#13203a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl">
      <body className="min-h-dvh antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
