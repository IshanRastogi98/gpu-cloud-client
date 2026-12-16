import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(process.env.NODE_ENV === "development"
    ? {
        allowedDevOrigins: ["192.168.56.1", "127.0.0.1", "localhost"],
      }
    : {}),
};

export default nextConfig;
