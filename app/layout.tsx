import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({ subsets: ["thai", "latin"], variable: "--font-noto-sans-thai", display: "swap" });

export const metadata: Metadata = { title: "CM Music • Music & Ad Station", description: "CM Music - Music search and advertising slideshow station" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body className={notoSansThai.className}>{children}</body></html>;
}
