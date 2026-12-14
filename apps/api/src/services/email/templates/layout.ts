import { escapeHtml, formatDateTime, siteLink } from "./format.js";
import { STORE, STORE_WHATSAPP_URL } from "./store.js";

/**
 * Plantilla HTML de marca Total Kids y su alternativa de texto (RF-21). El
 * contenido se describe con bloques y se pinta dos veces (HTML y texto), así
 * ambas versiones dicen lo mismo. Todo texto pasa por `escapeHtml`: las
 * plantillas nunca concatenan HTML con datos.
 *
 * Pensada para Gmail, Outlook y móviles: maquetación con tablas, CSS en línea,
 * ancho máximo de 600 px (tabla fantasma para Outlook), fuentes del sistema, sin
 * JavaScript ni formularios. El logo es una imagen con URL absoluta y texto
 * alternativo: si el cliente no la carga (p. ej. localhost), se lee «Total Kids».
 */

/** Fila etiqueta → valor. `total` la destaca (el total del pedido). */
export type Row = readonly [label: string, value: string] | readonly [string, string, "total"];

/** Estado de un paso de la barra de avance del pedido. */
export type StepState = "done" | "current" | "todo" | "error";

export interface ProgressStep {
  label: string;
  state: StepState;
}

/** Línea de producto de la tarjeta de productos. */
export interface ItemLine {
  /** Cantidad ("2"). */
  quantity: number;
  name: string;
  /** Variante y extras, en letra secundaria ("Roble natural, 90 cm · + Armado"). */
  detail?: string | undefined;
  /** Etiqueta destacada ("A pedido · 10 días hábiles"). */
  badge?: string | undefined;
  price: string;
  /** Misma línea en el texto plano ("2 × Cama casita (…) · a pedido"). */
  textLabel: string;
}

export type Block =
  /** Párrafo. */
  | { kind: "p"; text: string }
  /** Tarjeta con filas etiqueta → valor y líneas separadoras finas. `icon`: emoji junto al título. */
  | { kind: "rows"; title?: string; icon?: string; rows: readonly Row[] }
  /** Barra de avance del pedido (Recibido → Pagado → En camino → Entregado). */
  | { kind: "progress"; steps: readonly ProgressStep[] }
  /** Tarjeta de productos: una fila por producto, montos y el total destacado. */
  | {
      kind: "items";
      title: string;
      lines: readonly ItemLine[];
      amounts: readonly Row[];
      total: readonly [label: string, value: string];
    }
  /** Lista con viñetas. */
  | { kind: "list"; items: readonly string[] }
  /** Botón principal con enlace absoluto. */
  | { kind: "action"; label: string; url: string }
  /** Nota secundaria, en letra más pequeña. */
  | { kind: "note"; text: string };

export interface EmailContent {
  subject: string;
  /** Texto de vista previa en la bandeja (oculto en el cuerpo). */
  preheader: string;
  /** Título grande del evento. */
  heading: string;
  /** Frase corta bajo el título. */
  intro: string;
  /** Ícono del evento (emoji) en un círculo sobre el título. */
  icon?: string;
  /** Color del círculo del ícono. Por defecto "brand" (amarillo). */
  tone?: "brand" | "success" | "warning" | "info";
  blocks: readonly Block[];
  /** "team": correo interno al equipo (tono interno, enlace al panel). */
  audience?: "customer" | "team";
  /** Solo en el newsletter: enlace de baja en el pie. */
  unsubscribeUrl?: string;
  /**
   * Bloque «¿Necesitas ayuda?» con ventas@, WhatsApp, contacto@ y el taller en el
   * pie. Por defecto, solo en los correos a clientes.
   */
  storeContact?: boolean;
}

/** Marco común: sitio (logo y enlaces), datos de la tienda para el pie y fecha de envío. */
export interface LayoutFrame {
  siteUrl: string;
  /** Dirección y horario de retiro (settings.pickup_details), si está configurada. */
  pickupDetails?: string | null | undefined;
  /** Contacto de la tienda (STORE_CONTACT), si está configurado. */
  contact?: string | null | undefined;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Ruta pública del logo para correos (apps/web/public/email). */
export const EMAIL_LOGO_PATH = "/email/total-kids-logo.png";

// Tokens del tema clásico (apps/web/src/app/globals.css, @theme).
export const BRAND = {
  navy: "#1f2a44",
  blue: "#1a5299",
  blueDeep: "#103b70",
  yellow: "#ffc21f",
  yellowDeep: "#d9a21e",
  background: "#fff9ee",
  surface: "#ffffff",
  softYellow: "#ffe9a8",
  cream: "#fff3cc",
  textPrimary: "#1f2a44",
  textBody: "#3d4660",
  textSecondary: "#5b6478",
  border: "#f0e6d2",
  onBlue: "#e0e9ff",
  onDark: "#d5dae6",
  onDarkMuted: "#b4bcd0",
  muted: "#ece4d3",
  success: "#2f8a5b",
  successSoft: "#dcf2e5",
  danger: "#c2412d",
  dangerSoft: "#fde4de",
  infoSoft: "#e0e9ff",
} as const;

const TONES: Record<NonNullable<EmailContent["tone"]>, string> = {
  brand: BRAND.softYellow,
  success: BRAND.successSoft,
  warning: BRAND.dangerSoft,
  info: BRAND.infoSoft,
};

const CARD = `background:${BRAND.surface};border:1px solid ${BRAND.border};border-radius:16px;`;

/** Pila de fuentes seguras (sin fuentes externas). */
const FONT_STACK = "'Trebuchet MS',Verdana,Arial,Helvetica,sans-serif";
const FONT = `font-family:${FONT_STACK};`;

export const FOOTER_NOTE = "Importes en CLP y fechas en hora de Chile";
const TAGLINE = "Aprender jugando";

function rowHtml([label, value, style]: Row, last: boolean): string {
  const total = style === "total";
  const border = last ? "" : `border-bottom:1px solid ${BRAND.border};`;
  const size = total ? "17px" : "15px";
  return `<tr><td valign="top" style="padding:10px 12px 10px 0;${border}${FONT}font-size:${size};line-height:1.4;color:${total ? BRAND.textPrimary : BRAND.textSecondary};${total ? "font-weight:bold;" : ""}">${escapeHtml(label)}</td><td valign="top" align="right" style="padding:10px 0;${border}${FONT}font-size:${size};line-height:1.4;font-weight:bold;color:${BRAND.textPrimary};">${escapeHtml(value)}</td></tr>`;
}

/** Título de tarjeta en versalitas, con ícono opcional. */
function cardTitle(title: string, icon?: string, colspan = 2): string {
  const mark = icon
    ? `<span style="display:inline-block;width:26px;height:26px;margin-right:8px;border-radius:13px;background:${BRAND.cream};text-align:center;line-height:26px;font-size:14px;vertical-align:middle;">${escapeHtml(icon)}</span>`
    : "";
  return `<tr><td colspan="${String(colspan)}" style="padding:0 0 8px;${FONT}font-size:12px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:${BRAND.textSecondary};">${mark}<span style="vertical-align:middle;">${escapeHtml(title)}</span></td></tr>`;
}

const STEP_STYLE: Record<StepState, { bg: string; ink: string; bar: string; label: string }> = {
  done: { bg: BRAND.blue, ink: "#ffffff", bar: BRAND.blue, label: BRAND.textPrimary },
  current: { bg: BRAND.yellow, ink: BRAND.navy, bar: BRAND.yellow, label: BRAND.textPrimary },
  todo: { bg: BRAND.muted, ink: BRAND.textSecondary, bar: BRAND.muted, label: BRAND.textSecondary },
  error: { bg: BRAND.danger, ink: "#ffffff", bar: BRAND.danger, label: BRAND.danger },
};

function progressHtml(steps: readonly ProgressStep[]): string {
  const width = `${String(Math.floor(100 / steps.length))}%`;
  const cells = steps
    .map((step, i) => {
      const s = STEP_STYLE[step.state];
      const mark = step.state === "done" ? "✓" : step.state === "error" ? "✕" : String(i + 1);
      const weight = step.state === "current" || step.state === "error" ? "bold" : "normal";
      return `<td width="${width}" align="center" valign="top" style="padding:0 3px;">
<div style="height:5px;line-height:5px;font-size:0;border-radius:3px;background:${s.bar};">&nbsp;</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:10px auto 6px;"><tr><td width="30" height="30" align="center" bgcolor="${s.bg}" style="width:30px;height:30px;border-radius:15px;background:${s.bg};${FONT}font-size:14px;font-weight:bold;line-height:30px;color:${s.ink};">${mark}</td></tr></table>
<p style="margin:0;${FONT}font-size:12px;line-height:1.3;font-weight:${weight};color:${s.label};">${escapeHtml(step.label)}</p>
</td>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;${CARD}"><tr><td style="padding:16px 12px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr></table>`;
}

function itemHtml(line: ItemLine, last: boolean): string {
  const border = last ? "" : `border-bottom:1px solid ${BRAND.border};`;
  const detail = line.detail
    ? `<p style="margin:3px 0 0;${FONT}font-size:13px;line-height:1.4;color:${BRAND.textSecondary};">${escapeHtml(line.detail)}</p>`
    : "";
  const badge = line.badge
    ? `<p style="margin:6px 0 0;"><span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${BRAND.cream};${FONT}font-size:11px;font-weight:bold;line-height:1.4;color:${BRAND.navy};">${escapeHtml(line.badge)}</span></p>`
    : "";
  return `<tr>
<td width="48" valign="top" style="padding:12px 12px 12px 0;${border}"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="44" height="44" align="center" bgcolor="${BRAND.softYellow}" style="width:44px;height:44px;border-radius:12px;background:${BRAND.softYellow};${FONT}font-size:15px;font-weight:bold;line-height:44px;color:${BRAND.navy};">${String(line.quantity)}×</td></tr></table></td>
<td valign="top" style="padding:12px 12px 12px 0;${border}"><p style="margin:0;${FONT}font-size:15px;line-height:1.35;font-weight:bold;color:${BRAND.textPrimary};">${escapeHtml(line.name)}</p>${detail}${badge}</td>
<td valign="top" align="right" style="padding:12px 0;${border}white-space:nowrap;${FONT}font-size:15px;line-height:1.35;font-weight:bold;color:${BRAND.textPrimary};">${escapeHtml(line.price)}</td>
</tr>`;
}

function itemsHtml(block: Extract<Block, { kind: "items" }>): string {
  const lines = block.lines.map((line, i) => itemHtml(line, i === block.lines.length - 1)).join("");
  const amounts = block.amounts
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 0;${FONT}font-size:14px;line-height:1.4;color:${BRAND.textSecondary};">${escapeHtml(label)}</td><td align="right" style="padding:4px 0;${FONT}font-size:14px;line-height:1.4;color:${BRAND.textPrimary};">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const [totalLabel, totalValue] = block.total;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border-collapse:separate;${CARD}overflow:hidden;">
<tr><td style="padding:16px 18px 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${cardTitle(block.title, "🛍️", 3)}${lines}</table></td></tr>
<tr><td style="padding:8px 18px 12px;border-top:1px dashed ${BRAND.border};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${amounts}</table></td></tr>
<tr><td bgcolor="${BRAND.cream}" style="background:${BRAND.cream};padding:14px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="${FONT}font-size:16px;font-weight:bold;color:${BRAND.textPrimary};">${escapeHtml(totalLabel)}</td><td align="right" style="${FONT}font-size:22px;font-weight:bold;color:${BRAND.navy};">${escapeHtml(totalValue)}</td></tr></table></td></tr>
</table>`;
}

function blockHtml(block: Block, team: boolean): string {
  switch (block.kind) {
    case "p":
      return `<p style="margin:0 0 16px;${FONT}font-size:16px;line-height:1.55;color:${BRAND.textBody};">${escapeHtml(block.text)}</p>`;
    case "note":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;"><tr><td style="padding:10px 14px;border-left:3px solid ${BRAND.yellow};background:${BRAND.surface};border-radius:0 10px 10px 0;${FONT}font-size:13px;line-height:1.5;color:${BRAND.textSecondary};">${escapeHtml(block.text)}</td></tr></table>`;
    case "list":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">${block.items
        .map(
          (item) =>
            `<tr><td width="30" valign="top" style="padding:0 0 10px;"><span style="display:inline-block;width:22px;height:22px;border-radius:11px;background:${BRAND.softYellow};text-align:center;${FONT}font-size:12px;font-weight:bold;line-height:22px;color:${BRAND.navy};">✓</span></td><td valign="top" style="padding:1px 0 10px;${FONT}font-size:15px;line-height:1.5;color:${BRAND.textBody};">${escapeHtml(item)}</td></tr>`,
        )
        .join("")}</table>`;
    case "rows": {
      const title = block.title ? cardTitle(block.title, block.icon) : "";
      const rows = block.rows.map((row, i) => rowHtml(row, i === block.rows.length - 1)).join("");
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border-collapse:separate;${CARD}"><tr><td style="padding:16px 18px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${title}${rows}</table></td></tr></table>`;
    }
    case "progress":
      return progressHtml(block.steps);
    case "items":
      return itemsHtml(block);
    case "action": {
      // Botón "a prueba de Outlook": el color va en la celda y el enlace con padding.
      const bg = team ? BRAND.blue : BRAND.yellow;
      const shadow = team ? BRAND.blueDeep : BRAND.yellowDeep;
      const ink = team ? "#ffffff" : BRAND.navy;
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 22px;"><tr><td align="center" bgcolor="${bg}" style="border-radius:999px;background:${bg};border-bottom:3px solid ${shadow};"><a href="${escapeHtml(block.url)}" target="_blank" style="display:inline-block;padding:14px 30px;${FONT}font-size:16px;font-weight:bold;line-height:1.2;color:${ink};text-decoration:none;border-radius:999px;">${escapeHtml(block.label)}</a></td></tr></table>`;
    }
  }
}

function blockText(block: Block): string {
  switch (block.kind) {
    case "p":
    case "note":
      return block.text;
    case "list":
      return block.items.map((item) => `- ${item}`).join("\n");
    case "rows": {
      const rows = block.rows.map(([label, value]) => `${label}: ${value}`);
      return (block.title ? [block.title.toUpperCase(), ...rows] : rows).join("\n");
    }
    case "action":
      return `${block.label}: ${block.url}`;
    case "progress": {
      const marks: Record<StepState, string> = { done: "✓", current: "●", todo: "○", error: "✕" };
      return `Avance: ${block.steps.map((s) => `${marks[s.state]} ${s.label}`).join(" · ")}`;
    }
    case "items":
      return [
        block.title.toUpperCase(),
        ...block.lines.map((line) => `${line.textLabel}: ${line.price}`),
        ...[...block.amounts, block.total].map(([label, value]) => `${label}: ${value}`),
      ].join("\n");
  }
}

interface HelpLine {
  label: string;
  value: string;
  /** Enlace del valor (mailto: o WhatsApp). */
  href?: string;
}

/** Contacto de la tienda para clientes: a quién escribir según el tema. */
function helpLines(frame: LayoutFrame): HelpLine[] {
  const lines: HelpLine[] = [
    {
      label: "Pedidos, despacho y cambios",
      value: STORE.salesEmail,
      href: `mailto:${STORE.salesEmail}`,
    },
    { label: "WhatsApp", value: STORE.phone, href: STORE_WHATSAPP_URL },
    {
      label: "Consultas y proyectos a medida",
      value: STORE.generalEmail,
      href: `mailto:${STORE.generalEmail}`,
    },
  ];
  // Con retiro configurado, el pie ya muestra la dirección y el horario del taller.
  if (!frame.pickupDetails) {
    lines.push({ label: "Taller", value: `${STORE.workshop} · ${STORE.hours}` });
  }
  return lines;
}

function helpHtml(lines: readonly HelpLine[]): string {
  const rows = lines
    .map((line) => {
      const value = line.href
        ? `<a href="${escapeHtml(line.href)}" target="_blank" style="color:#ffffff;font-weight:bold;text-decoration:underline;">${escapeHtml(line.value)}</a>`
        : `<span style="color:#ffffff;">${escapeHtml(line.value)}</span>`;
      return `<tr><td style="padding:0 0 6px;${FONT}font-size:13px;line-height:1.5;color:${BRAND.onDark};">${escapeHtml(line.label)}: ${value}</td></tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;"><tr><td style="padding:0 0 14px;border-bottom:1px solid #34405e;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 0 8px;${FONT}font-size:15px;font-weight:bold;color:${BRAND.yellow};">¿Necesitas ayuda?</td></tr>${rows}</table></td></tr></table>`;
}

function helpText(lines: readonly HelpLine[]): string[] {
  return [
    "¿Necesitas ayuda?",
    ...lines.map((line) =>
      line.href?.startsWith("https://")
        ? `${line.label}: ${line.value} (${line.href})`
        : `${line.label}: ${line.value}`,
    ),
    "",
  ];
}

function footerLines(content: EmailContent, frame: LayoutFrame): string[] {
  const lines: string[] = [];
  if (content.audience === "team") {
    lines.push("Correo interno para el equipo de Total Kids. No lo reenvíes a clientes.");
  }
  if (frame.pickupDetails) lines.push(`Retiro en taller: ${frame.pickupDetails}`);
  if (frame.contact) lines.push(`Contacto: ${frame.contact}`);
  lines.push(FOOTER_NOTE);
  return lines;
}

/** Fecha de envío para la tarjeta («Enviado el»): nunca la del pedido, que el payload no trae. */
export function sentAtRow(now: Date): Row {
  return ["Enviado el", formatDateTime(now)];
}

export function renderLayout(content: EmailContent, frame: LayoutFrame): RenderedEmail {
  const team = content.audience === "team";
  const logoUrl = siteLink(frame.siteUrl, EMAIL_LOGO_PATH);
  const brandLine = team ? "Panel Total Kids" : "Total Kids";
  const footer = footerLines(content, frame);
  const help = (content.storeContact ?? !team) ? helpLines(frame) : [];

  const badge = team
    ? `<tr><td align="center" style="padding:0 0 12px;"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${BRAND.cream};${FONT}font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:${BRAND.navy};">Aviso interno</span></td></tr>`
    : "";

  const iconBg = TONES[content.tone ?? "brand"];
  const hero = content.icon
    ? `<tr><td align="center" style="padding:0 0 14px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td width="64" height="64" align="center" bgcolor="${iconBg}" style="width:64px;height:64px;border-radius:32px;background:${iconBg};border:4px solid ${BRAND.surface};font-size:30px;line-height:64px;">${escapeHtml(content.icon)}</td></tr></table></td></tr>`
    : "";

  const unsubscribe = content.unsubscribeUrl
    ? `<p style="margin:10px 0 0;${FONT}font-size:12px;line-height:1.5;color:${BRAND.onDarkMuted};">¿No quieres recibir más novedades? <a href="${escapeHtml(content.unsubscribeUrl)}" target="_blank" style="color:#ffffff;text-decoration:underline;">Darte de baja del newsletter</a></p>`
    : "";

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.background};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.background}" style="background:${BRAND.background};">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:${BRAND.surface};border-radius:20px;overflow:hidden;">
<tr><td align="center" bgcolor="${BRAND.blue}" style="background:${BRAND.blue};padding:28px 24px 22px;">
<img src="${escapeHtml(logoUrl)}" width="80" height="80" alt="Total Kids" style="display:block;margin:0 auto;width:80px;height:80px;border:0;outline:none;text-decoration:none;border-radius:40px;${FONT}font-size:20px;font-weight:bold;color:#ffffff;">
<p style="margin:12px 0 0;${FONT}font-size:22px;line-height:1.2;font-weight:bold;color:#ffffff;">${escapeHtml(brandLine)}</p>
<p style="margin:4px 0 0;${FONT}font-size:13px;line-height:1.4;letter-spacing:0.5px;color:${BRAND.onBlue};">${escapeHtml(TAGLINE)}</p>
</td></tr>
<tr><td bgcolor="${BRAND.yellow}" style="background:${BRAND.yellow};height:6px;line-height:6px;font-size:0;">&nbsp;</td></tr>
<tr><td style="padding:30px 24px 8px;background:${BRAND.background};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${badge}
${hero}
<tr><td align="center" style="padding:0 0 10px;"><h1 style="margin:0;${FONT}font-size:28px;line-height:1.2;font-weight:bold;color:${BRAND.textPrimary};">${escapeHtml(content.heading)}</h1></td></tr>
<tr><td align="center" style="padding:0 8px 26px;"><p style="margin:0;${FONT}font-size:16px;line-height:1.55;color:${BRAND.textBody};">${escapeHtml(content.intro)}</p></td></tr>
<tr><td>
${content.blocks.map((block) => blockHtml(block, team)).join("\n")}
</td></tr>
</table>
</td></tr>
<tr><td bgcolor="${BRAND.navy}" style="background:${BRAND.navy};padding:22px 28px;">
${help.length > 0 ? helpHtml(help) : ""}
<p style="margin:0 0 6px;${FONT}font-size:14px;font-weight:bold;color:#ffffff;">Total Kids · ${escapeHtml(TAGLINE)}</p>
${footer.map((line) => `<p style="margin:0 0 4px;${FONT}font-size:12px;line-height:1.5;color:${BRAND.onDark};">${escapeHtml(line)}</p>`).join("\n")}
${unsubscribe}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;

  const text = [
    team ? "TOTAL KIDS · AVISO INTERNO" : "TOTAL KIDS",
    "",
    content.heading,
    content.intro,
    "",
    ...content.blocks.map(blockText).flatMap((part) => [part, ""]),
    "--",
    ...(help.length > 0 ? helpText(help) : []),
    `Total Kids · ${TAGLINE}`,
    ...footer,
    ...(content.unsubscribeUrl ? [`Darte de baja del newsletter: ${content.unsubscribeUrl}`] : []),
  ].join("\n");

  return { subject: content.subject, html, text };
}
