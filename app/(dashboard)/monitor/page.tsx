import type { Metadata } from "next";
import { MonitorPage } from "@/components/monitor/MonitorPage";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Monitor",
  description: "Inspect registered host node health and container diagnostics.",
  robots: { index: false, follow: false },
};

export default function MonitorRoute() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MonitorPage />;
}
