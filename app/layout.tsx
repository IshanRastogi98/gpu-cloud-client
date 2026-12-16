import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "GPUCloud — Compute, when you need it",
    template: "%s · GPUCloud",
  },
  description:
    "On-demand GPU sessions, background media & 3D rendering jobs, and transparent pay-as-you-go billing.",
  keywords: [
    "GPU cloud",
    "on-demand GPU",
    "Jupyter GPU",
    "FFmpeg transcoding",
    "Blender rendering",
    "batch compute",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "GPUCloud",
    title: "GPUCloud — Compute, when you need it",
    description:
      "On-demand GPU sessions, background media & 3D rendering jobs, and transparent pay-as-you-go billing.",
  },
  twitter: {
    card: "summary_large_image",
    title: "GPUCloud — Compute, when you need it",
    description:
      "On-demand GPU sessions, background media & 3D rendering jobs, and transparent pay-as-you-go billing.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased bg-[#09090b] text-zinc-50 overflow-x-hidden`}
      >
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
