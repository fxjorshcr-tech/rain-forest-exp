// HTML for the two emails sent when a booking is paid: the confirmation the
// customer receives and the notification the business receives.
//
// Email clients are far stricter than browsers, so the markup is deliberately
// old-fashioned: tables for layout and inline styles for everything that must
// survive. The <style> block only adds what clients may ignore safely (dark
// mode and small-screen tweaks).

export interface BookingData {
  tourSlug: string;
  tourTitle: string;
  date: string;
  formattedDate: string;
  time: string;
  adults: number;
  children: number;
  total: number;
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  phone: string;
  // Absent on bookings started before the pickup field existed.
  pickupLocation?: string;
  locale: string;
  pricePerAdult: number;
  pricePerChild: number;
  orderNumber: string;
}

const SITE_URL = "https://www.rainforestexperiencescr.com";
const LOGO_URL =
  "https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Rain%20Forest%20Ex/rain-forest-exp-logo-trans.png";
const WHATSAPP_URL = "https://wa.me/50685104507";
const WHATSAPP_DISPLAY = "+506 8510-4507";
const BUSINESS_EMAIL = "info@rainforestexperiencescr.com";

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const customerText = {
  en: {
    subject: (tourTitle: string) =>
      `Booking Confirmed: ${tourTitle} — Rain Forest Experiences CR`,
    preheader: (tourTitle: string, date: string, time: string) =>
      `${tourTitle} on ${date} at ${time}. We'll contact you to confirm your pickup time.`,
    badge: "Booking confirmed",
    heading: (name: string) => `Your adventure is booked, ${name}!`,
    intro: "Payment received. Here are the details of your tour with Gabriel.",
    sectionTour: "Your tour",
    tour: "Tour",
    date: "Date",
    time: "Start time",
    guests: "Guests",
    pickup: "Pickup location",
    total: "Total paid",
    order: "Order number",
    adults: (n: number): string => (n === 1 ? "adult" : "adults"),
    children: (n: number): string => (n === 1 ? "child" : "children"),
    pickupTitle: "We'll contact you to confirm your pickup time",
    pickupBody: (place: string) =>
      `Please keep an eye on your WhatsApp and email. Before your tour we'll get in touch to confirm the exact time we'll pick you up at <strong>${place}</strong>.`,
    pickupBodyNoPlace:
      "Please keep an eye on your WhatsApp and email. Before your tour we'll get in touch to arrange where and when we pick you up.",
    sectionTips: "Good to know",
    tips: [
      "Bring comfortable clothing, insect repellent and a rain jacket.",
      "Free cancellation up to 24 hours before the tour.",
    ],
    sectionHelp: "Questions or changes?",
    helpBody: "We're happy to help before and during your trip.",
    whatsappButton: "Message us on WhatsApp",
    orEmail: "or write to",
    closing: "Pura Vida,",
    role: "Certified naturalist guide",
  },
  es: {
    subject: (tourTitle: string) =>
      `Reserva Confirmada: ${tourTitle} — Rain Forest Experiences CR`,
    preheader: (tourTitle: string, date: string, time: string) =>
      `${tourTitle}, ${date}, ${time}. Te contactaremos para confirmar la hora de recogida.`,
    badge: "Reserva confirmada",
    heading: (name: string) => `¡Tu aventura está reservada, ${name}!`,
    intro: "Pago recibido. Estos son los detalles de tu tour con Gabriel.",
    sectionTour: "Tu tour",
    tour: "Tour",
    date: "Fecha",
    time: "Hora de salida",
    guests: "Personas",
    pickup: "Lugar de recogida",
    total: "Total pagado",
    order: "Número de orden",
    adults: (n: number): string => (n === 1 ? "adulto" : "adultos"),
    children: (n: number): string => (n === 1 ? "niño" : "niños"),
    pickupTitle: "Te contactaremos para confirmar la hora de recogida",
    pickupBody: (place: string) =>
      `Mantente pendiente de tu WhatsApp y de tu correo. Antes del tour te escribiremos para confirmar la hora exacta en que pasaremos a recogerte en <strong>${place}</strong>.`,
    pickupBodyNoPlace:
      "Mantente pendiente de tu WhatsApp y de tu correo. Antes del tour te escribiremos para coordinar dónde y a qué hora pasaremos a recogerte.",
    sectionTips: "Para tener en cuenta",
    tips: [
      "Lleva ropa cómoda, repelente de insectos y una chaqueta para lluvia.",
      "Cancelación gratuita hasta 24 horas antes del tour.",
    ],
    sectionHelp: "¿Preguntas o cambios?",
    helpBody: "Con gusto te ayudamos antes y durante tu viaje.",
    whatsappButton: "Escríbenos por WhatsApp",
    orEmail: "o escríbenos a",
    closing: "Pura vida,",
    role: "Guía naturalista certificado",
  },
};

type CustomerText = (typeof customerText)["en"];

function customerTextFor(locale: string): CustomerText {
  return locale === "es" ? customerText.es : customerText.en;
}

export function customerEmailSubject(booking: BookingData): string {
  return customerTextFor(booking.locale).subject(booking.tourTitle);
}

export function businessEmailSubject(booking: BookingData): string {
  const name = `${booking.firstName} ${booking.lastName}`;
  return booking.locale === "es"
    ? `Nueva Reserva: ${booking.tourTitle} de ${name}`
    : `New Booking: ${booking.tourTitle} from ${name}`;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

// Dark colors are repeated for Outlook, which ignores prefers-color-scheme and
// exposes its own dark mode through the data-ogsc / data-ogsb attributes.
const DARK_RULES: [selector: string, declaration: string][] = [
  [".rf-page", "background-color:#0e1613 !important"],
  [".rf-card", "background-color:#16211c !important"],
  [".rf-text", "color:#e9f0ea !important"],
  [".rf-muted", "color:#a3b3a8 !important"],
  [".rf-accent", "color:#95d5b2 !important"],
  [".rf-rule", "border-color:#28382f !important"],
  [".rf-note", "background-color:#2a2411 !important;border-color:#8a6d1b !important"],
  [".rf-note-title", "color:#f6dc8c !important"],
  [".rf-note-text", "color:#eadfbd !important"],
  [".rf-link", "color:#95d5b2 !important"],
];

function headStyles(): string {
  const rules = (prefix: string) =>
    DARK_RULES.map(([sel, decl]) => `${prefix}${sel}{${decl}}`).join("");

  return `
    :root{color-scheme:light dark;supported-color-schemes:light dark}
    body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
    table{border-collapse:collapse}
    img{border:0;line-height:100%;outline:none;text-decoration:none}
    a[x-apple-data-detectors]{color:inherit !important;text-decoration:none !important;font:inherit !important}
    .rf-plain a{color:inherit !important;text-decoration:none !important}
    @media (max-width:620px){
      .rf-pad{padding-left:22px !important;padding-right:22px !important}
      .rf-h1{font-size:24px !important;line-height:30px !important}
    }
    @media (prefers-color-scheme:dark){${rules("")}}
    ${rules("[data-ogsc] ")}${rules("[data-ogsb] ")}
  `.replace(/\n\s+/g, "");
}

function layout(opts: {
  lang: string;
  title: string;
  preheader: string;
  header: string;
  body: string;
  footer: string;
}): string {
  return `<!DOCTYPE html>
<html lang="${opts.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${opts.title}</title>
<style>${headStyles()}</style>
</head>
<body class="rf-page" style="margin:0;padding:0;background-color:#eef2ee;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">${opts.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="rf-page" style="background-color:#eef2ee;">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="rf-card" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;font-family:${FONT};">
<tr><td class="rf-pad" bgcolor="#1b4332" align="center" style="background-color:#1b4332;padding:36px 40px 34px;">
${opts.header}
</td></tr>
<tr><td class="rf-pad" style="padding:32px 40px 36px;">
${opts.body}
</td></tr>
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;font-family:${FONT};">
<tr><td class="rf-muted" align="center" style="padding:20px 24px 4px;font-size:12px;line-height:18px;color:#6b7a70;">
${opts.footer}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function logo(): string {
  return `<img src="${LOGO_URL}" width="76" height="73" alt="Rain Forest Experiences CR" style="display:block;margin:0 auto 18px;width:76px;height:auto;color:#ffffff;font-family:${FONT};font-size:13px;font-weight:600;">`;
}

function badge(text: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 14px;"><tr><td bgcolor="#2d6a4f" style="background-color:#2d6a4f;border-radius:999px;padding:6px 14px;font-size:12px;line-height:16px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#d8f3dc;">${text}</td></tr></table>`;
}

function sectionLabel(text: string): string {
  return `<p class="rf-accent" style="margin:0 0 6px;font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#2d6a4f;">${text}</p>`;
}

type Row = { label: string; value: string; strong?: boolean; mono?: boolean };

function detailRows(rows: Row[]): string {
  const cells = rows
    .map((row, i) => {
      const border =
        i === rows.length - 1 ? "" : "border-bottom:1px solid #e3eae4;";
      const valueStyle = row.strong
        ? "font-size:20px;line-height:26px;font-weight:700;"
        : row.mono
          ? "font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:13px;line-height:20px;font-weight:400;"
          : "font-size:15px;line-height:22px;font-weight:600;";
      return `<tr>
<td class="rf-muted rf-rule" width="38%" valign="top" style="${border}padding:13px 12px 13px 0;font-size:14px;line-height:22px;color:#6b7a70;">${row.label}</td>
<td class="rf-text rf-rule rf-plain" valign="top" align="right" style="${border}padding:13px 0;${valueStyle}color:#14251c;text-align:right;word-break:break-word;">${row.value}</td>
</tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">${cells}</table>`;
}

function note(title: string, body: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:26px 0 0;">
<tr><td class="rf-note" style="background-color:#fff8e1;border:1px solid #f1d58a;border-left:4px solid #e0a100;border-radius:10px;padding:16px 18px;">
<p class="rf-note-title" style="margin:0 0 6px;font-size:16px;line-height:22px;font-weight:700;color:#5b4300;">${title}</p>
<p class="rf-note-text" style="margin:0;font-size:14px;line-height:22px;color:#5b4a1c;">${body}</p>
</td></tr>
</table>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#2d6a4f" style="background-color:#2d6a4f;border-radius:10px;"><a href="${href}" target="_blank" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;white-space:nowrap;">${label}</a></td></tr></table>`;
}

function divider(): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:28px 0 24px;"><tr><td class="rf-rule" style="border-top:1px solid #e3eae4;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
}

function guestSummary(
  booking: BookingData,
  adults: (n: number) => string,
  children: (n: number) => string
): string {
  const parts = [`${booking.adults} ${adults(booking.adults)}`];
  if (booking.children > 0) {
    parts.push(`${booking.children} ${children(booking.children)}`);
  }
  return parts.join(", ");
}

// ---------------------------------------------------------------------------
// Customer confirmation
// ---------------------------------------------------------------------------

export function buildCustomerEmail(booking: BookingData): string {
  const txt = customerTextFor(booking.locale);
  const safe = {
    firstName: escapeHtml(booking.firstName),
    tourTitle: escapeHtml(booking.tourTitle),
    formattedDate: escapeHtml(booking.formattedDate),
    time: escapeHtml(booking.time),
    pickup: escapeHtml((booking.pickupLocation ?? "").trim()),
    orderNumber: escapeHtml(booking.orderNumber),
  };

  const rows: Row[] = [
    { label: txt.date, value: safe.formattedDate },
    { label: txt.time, value: safe.time },
    {
      label: txt.guests,
      value: guestSummary(booking, txt.adults, txt.children),
    },
  ];
  if (safe.pickup) rows.push({ label: txt.pickup, value: safe.pickup });
  rows.push(
    { label: txt.total, value: `$${booking.total}`, strong: true },
    { label: txt.order, value: safe.orderNumber, mono: true }
  );

  const header = `${logo()}${badge(txt.badge)}
<h1 class="rf-h1" style="margin:0;font-size:27px;line-height:34px;font-weight:700;color:#ffffff;">${txt.heading(safe.firstName)}</h1>
<p style="margin:10px 0 0;font-size:15px;line-height:22px;color:#d8f3dc;">${txt.intro}</p>`;

  const tips = txt.tips
    .map(
      (tip) =>
        `<tr><td class="rf-accent" valign="top" width="22" style="padding:4px 0;font-size:15px;line-height:22px;font-weight:700;color:#2d6a4f;">&#10003;</td><td class="rf-text" valign="top" style="padding:4px 0;font-size:14px;line-height:22px;color:#33443a;">${tip}</td></tr>`
    )
    .join("");

  const body = `${sectionLabel(txt.sectionTour)}
<p class="rf-text" style="margin:0 0 10px;font-size:21px;line-height:28px;font-weight:700;color:#14251c;">${safe.tourTitle}</p>
${detailRows(rows)}
${note(txt.pickupTitle, safe.pickup ? txt.pickupBody(safe.pickup) : txt.pickupBodyNoPlace)}
${divider()}
${sectionLabel(txt.sectionTips)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">${tips}</table>
${divider()}
${sectionLabel(txt.sectionHelp)}
<p class="rf-text" style="margin:0 0 16px;font-size:14px;line-height:22px;color:#33443a;">${txt.helpBody}</p>
${button(WHATSAPP_URL, txt.whatsappButton)}
<p class="rf-muted" style="margin:14px 0 0;font-size:13px;line-height:20px;color:#6b7a70;">${WHATSAPP_DISPLAY} &nbsp;·&nbsp; ${txt.orEmail} <a class="rf-link" href="mailto:${BUSINESS_EMAIL}" style="color:#2d6a4f;text-decoration:underline;">${BUSINESS_EMAIL}</a></p>
${divider()}
<p class="rf-text" style="margin:0;font-size:15px;line-height:24px;color:#33443a;">${txt.closing}<br><strong>Gabriel</strong></p>
<p class="rf-muted" style="margin:2px 0 0;font-size:13px;line-height:20px;color:#6b7a70;">${txt.role} · Rain Forest Experiences CR</p>`;

  return layout({
    lang: booking.locale === "es" ? "es" : "en",
    title: escapeHtml(txt.subject(booking.tourTitle)),
    preheader: escapeHtml(
      txt.preheader(booking.tourTitle, booking.formattedDate, booking.time)
    ),
    header,
    body,
    footer: `Rain Forest Experiences CR · La Fortuna de San Carlos, Costa Rica<br><a class="rf-link" href="${SITE_URL}" style="color:#2d6a4f;text-decoration:underline;">rainforestexperiencescr.com</a>`,
  });
}

// ---------------------------------------------------------------------------
// Business notification
// ---------------------------------------------------------------------------

export function buildBusinessEmail(booking: BookingData): string {
  const fullName = `${booking.firstName} ${booking.lastName}`.trim();
  const safe = {
    fullName: escapeHtml(fullName),
    tourTitle: escapeHtml(booking.tourTitle),
    formattedDate: escapeHtml(booking.formattedDate),
    time: escapeHtml(booking.time),
    email: escapeHtml(booking.email),
    phone: escapeHtml(booking.phone),
    country: escapeHtml(booking.country),
    pickup: escapeHtml((booking.pickupLocation ?? "").trim()),
    orderNumber: escapeHtml(booking.orderNumber),
  };
  const guests = guestSummary(
    booking,
    (n) => (n === 1 ? "adult" : "adults"),
    (n) => (n === 1 ? "child" : "children")
  );
  // wa.me takes the number in international format, digits only.
  const phoneDigits = booking.phone.replace(/\D/g, "");

  const header = `${badge("New booking")}
<h1 class="rf-h1" style="margin:0;font-size:27px;line-height:34px;font-weight:700;color:#ffffff;">${safe.tourTitle}</h1>
<p class="rf-plain" style="margin:10px 0 0;font-size:16px;line-height:24px;color:#d8f3dc;">${safe.formattedDate} &nbsp;·&nbsp; ${safe.time}</p>
<p style="margin:4px 0 0;font-size:15px;line-height:22px;color:#b7e4c7;">${guests} &nbsp;·&nbsp; <strong style="color:#ffffff;">$${booking.total} paid</strong></p>`;

  const pickupBlock = safe.pickup
    ? note(
        `Pickup: ${safe.pickup}`,
        "Contact the customer to confirm the pickup time. They have been told to expect your message."
      )
    : note(
        "Pickup location not provided",
        "Ask the customer where to pick them up and confirm the pickup time."
      );

  const actions: string[] = [];
  if (phoneDigits.length >= 8) {
    actions.push(button(`https://wa.me/${phoneDigits}`, "Open WhatsApp"));
  }
  actions.push(
    `<a class="rf-link" href="mailto:${safe.email}" style="font-size:14px;line-height:20px;font-weight:600;color:#2d6a4f;text-decoration:underline;white-space:nowrap;">Send email</a>`
  );
  const actionRow = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0;"><tr>${actions
    .map(
      (action, i) =>
        `<td valign="middle" style="padding:0 ${i === actions.length - 1 ? 0 : 18}px 0 0;">${action}</td>`
    )
    .join("")}</tr></table>`;

  const body = `${sectionLabel("Customer")}
<p class="rf-text" style="margin:0 0 10px;font-size:21px;line-height:28px;font-weight:700;color:#14251c;">${safe.fullName}</p>
${detailRows([
  {
    label: "Phone",
    value: `<a class="rf-link" href="tel:${safe.phone}" style="color:#2d6a4f;text-decoration:none;">${safe.phone}</a>`,
  },
  {
    label: "Email",
    value: `<a class="rf-link" href="mailto:${safe.email}" style="color:#2d6a4f;text-decoration:none;">${safe.email}</a>`,
  },
  { label: "Country", value: safe.country || "—" },
])}
${actionRow}
${pickupBlock}
${divider()}
${sectionLabel("Booking")}
${detailRows([
  { label: "Tour", value: safe.tourTitle },
  { label: "Date", value: safe.formattedDate },
  { label: "Start time", value: safe.time },
  { label: "Guests", value: guests },
  { label: "Total paid", value: `$${booking.total}`, strong: true },
  { label: "Order number", value: safe.orderNumber, mono: true },
])}`;

  return layout({
    lang: "en",
    title: escapeHtml(businessEmailSubject(booking)),
    preheader: escapeHtml(
      `${fullName} · ${booking.formattedDate} ${booking.time} · ${guests} · $${booking.total}`
    ),
    header,
    body,
    footer: `Sent automatically by <a class="rf-link" href="${SITE_URL}" style="color:#2d6a4f;text-decoration:underline;">rainforestexperiencescr.com</a> when a booking is paid.<br>Reply to this email to write to the customer.`,
  });
}
