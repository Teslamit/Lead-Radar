import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "./ui";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

const description =
  "Lead Radar finds recent LinkedIn and Reddit posts from people who have a problem you solve, scores each one from 1 to 10, and drafts a short note you send yourself.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "Lead Radar: find people who already need what you sell", template: "%s | Lead Radar" },
  description,
  openGraph: {
    type: "website",
    siteName: "Lead Radar",
    title: "Lead Radar: find people who already need what you sell",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Lead Radar: find people who already need what you sell",
    description,
  },
};

export const viewport: Viewport = { themeColor: "#09090f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
