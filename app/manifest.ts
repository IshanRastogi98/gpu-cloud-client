import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GPUCloud — On-Demand GPU Compute",
    short_name: "GPUCloud",
    description:
      "On-demand GPU sessions, background media & 3D rendering jobs, and transparent pay-as-you-go billing.",
    start_url: "/instances",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
