import type { Metadata } from "next";
import { InstancesPage } from "@/components/instances/InstancesPage";

export const metadata: Metadata = {
  title: "Instances",
  description:
    "Browse available GPUs, launch isolated Jupyter sessions, and manage running containers.",
  robots: { index: false, follow: false },
};

export default function InstancesRoute() {
  return <InstancesPage />;
}
