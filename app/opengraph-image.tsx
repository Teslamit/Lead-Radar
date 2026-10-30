import { ImageResponse } from "next/og";

// The picture shown when the link is shared on LinkedIn, Slack, X and similar.
export const alt = "Lead Radar: find people who already need what you sell";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          color: "#f5f5f5",
        }}
      >
        <svg width="120" height="120" viewBox="0 0 64 64" fill="none" stroke="#ff1fb4" strokeWidth="4" strokeLinecap="round">
          <circle cx="32" cy="32" r="21" />
          <circle cx="32" cy="32" r="11" />
          <path d="M32 32 50 14" />
        </svg>
        <div style={{ fontSize: 110, fontWeight: 700, marginTop: 24 }}>Lead Radar</div>
        <div style={{ fontSize: 40, color: "#bbbbbb", marginTop: 12 }}>Find people who already need what you sell</div>
        <div style={{ fontSize: 28, color: "#ff5cc8", marginTop: 36 }}>Scored leads. Drafted notes. You press send.</div>
      </div>
    ),
    size
  );
}
