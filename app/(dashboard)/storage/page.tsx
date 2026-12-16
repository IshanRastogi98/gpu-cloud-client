import type { Metadata } from "next";
import { StoragePage } from "@/components/storage/StoragePage";

export const metadata: Metadata = {
  title: "Storage",
  description:
    "Manage uploaded job inputs, completed outputs, workspace files, and storage quota.",
  robots: { index: false, follow: false },
};

export default function StorageRoute() {
  return <StoragePage />;
}
