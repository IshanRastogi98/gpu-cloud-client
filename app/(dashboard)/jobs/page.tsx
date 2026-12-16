import type { Metadata } from "next";
import { JobsPage } from "@/components/jobs/JobsPage";

export const metadata: Metadata = {
  title: "Jobs",
  description:
    "Submit FFmpeg video encoding and Blender 3D rendering jobs, track progress, and download outputs.",
  robots: { index: false, follow: false },
};

export default function JobsRoute() {
  return <JobsPage />;
}
