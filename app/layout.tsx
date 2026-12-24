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
    default: "GPUCloud — On-Demand GPU Cloud, JupyterLab & Batch Rendering",
    template: "%s · GPUCloud",
  },
  description:
    "Launch isolated GPU JupyterLab sessions, run background FFmpeg video encoding and Blender 3D rendering jobs, and pay transparently from a prepaid wallet.",
  keywords: [
    "GPU cloud",
    "on-demand GPU rental",
    "GPU cloud India",
    "isolated JupyterLab GPU",
    "cloud FFmpeg video encoding",
    "cloud Blender rendering",
    "pay-as-you-go GPU compute",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32 48x48", type: "image/x-icon" },
      { url: "/icon", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "GPUCloud",
    title: "GPUCloud — On-Demand GPU Cloud, JupyterLab & Batch Rendering",
    description:
      "Launch isolated GPU JupyterLab sessions, run background FFmpeg video encoding and Blender 3D rendering jobs, and pay transparently from a prepaid wallet.",
  },
  twitter: {
    card: "summary_large_image",
    title: "GPUCloud — On-Demand GPU Cloud, JupyterLab & Batch Rendering",
    description:
      "Launch isolated GPU JupyterLab sessions, run background FFmpeg video encoding and Blender 3D rendering jobs, and pay transparently from a prepaid wallet.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased bg-[#09090b] text-zinc-50 overflow-x-hidden`}
      >
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
