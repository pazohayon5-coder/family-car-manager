import type { Metadata, Viewport } from "next";
import { Heebo, Rubik } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

const heebo = Heebo({ subsets: ["hebrew", "latin"], variable: "--font-heebo" });
const rubik = Rubik({ subsets: ["hebrew", "latin"], variable: "--font-rubik", weight: ["500", "700", "800"] });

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
    <html lang="he" dir="rtl" className={`${heebo.variable} ${rubik.variable}`}>
      <body className="min-h-dvh antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
