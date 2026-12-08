import { ImageResponse } from "next/og";

import { site } from "@/shared/config/site";

/**
 * Imagen por defecto al compartir el sitio (WhatsApp, Facebook, Google Discover).
 * Rige para toda página que no define la suya; las fichas de producto usan su foto.
 */
export const alt = `${site.name}: muebles infantiles fabricados en ${site.locality}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Colores de la marca (globals.css). */
const NAVY = "#1f2a44";
const CREAM = "#fff9ee";
const BLOCKS = ["#ffc21f", "#d0352a", "#2f7a1f", "#1a5299"];

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "72px 88px",
        background: CREAM,
        color: NAVY,
      }}
    >
      <div style={{ display: "flex", gap: 16, marginBottom: 40 }}>
        {BLOCKS.map((color) => (
          <div key={color} style={{ width: 64, height: 64, borderRadius: 16, background: color }} />
        ))}
      </div>
      <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 1 }}>{site.name}</div>
      <div style={{ fontSize: 44, marginTop: 24 }}>
        Muebles infantiles para hogares, jardines y colegios
      </div>
      <div style={{ fontSize: 32, marginTop: 32, color: "#1a5299" }}>
        {`Fabricados en ${site.locality} · ${site.tagline}`}
      </div>
    </div>,
    size,
  );
}
