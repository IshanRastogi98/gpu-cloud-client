import { MonitorPage } from "@/components/monitor/MonitorPage";
import { notFound } from "next/navigation";

export default function MonitorRoute() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MonitorPage />;
}
