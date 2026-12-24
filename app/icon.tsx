import { ImageResponse } from "next/og";

// 192x192 is a 4x multiple of Google Search's required 48x48 square favicon size.
export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#fafafa",
        borderRadius: 48,
        color: "#09090b",
        fontSize: 118,
        fontWeight: 900,
        fontFamily: "sans-serif",
      }}
    >
      G
    </div>,
    size,
  );
}
