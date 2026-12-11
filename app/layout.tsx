import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "PLAYMUSIC • Music & Ad Station", description: "Music search and advertising slideshow station" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="th"><body>{children}</body></html>; }
