// -----------------------------
// Link preview image (WhatsApp, Instagram, X): the vector logo on
// burgundy with the tagline. Generated at build time per language.
// -----------------------------
import { ImageResponse } from "next/og";
import { LOGO } from "@/components/brand/logo-paths";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "IZZ / عز";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 36,
        background: "#5A1A24",
        color: "#F3EEE6",
      }}
    >
      <svg viewBox={LOGO.primary.viewBox} width={300} height={303}>
        <path transform={LOGO.primary.arabic} d={LOGO.arabic} fill="#F3EEE6" />
        <path d={LOGO.primary.rule.line} stroke="#B39C6B" strokeWidth={LOGO.strokeWidth} fill="none" />
        <path d={LOGO.primary.rule.diamond} fill="#B39C6B" />
        <path transform={LOGO.primary.latin} d={LOGO.latin} fill="#F3EEE6" />
      </svg>
      <div style={{ fontSize: 44, letterSpacing: 0 }}>Wear your identity</div>
    </div>,
    size,
  );
}
