import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VOXELINK — Riverside 3D QR",
  description:
    "Song-Dynasty ink-wash riverside 3D QR pavilion and blossom tree studio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full overflow-hidden bg-[#E7EDE7] text-[#1C252B] font-sans selection:bg-emerald-900/15 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
