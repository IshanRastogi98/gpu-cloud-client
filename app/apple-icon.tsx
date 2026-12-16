import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#09090b",
      }}
    >
      <div
        style={{
          width: 124,
          height: 124,
          borderRadius: 30,
          background: "#fafafa",
          color: "#09090b",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 74,
          fontWeight: 900,
          fontFamily: "sans-serif",
        }}
      >
        G
      </div>
    </div>,
    size,
  );
}
