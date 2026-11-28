/**
 * Envío del formulario de contacto mediante Resend (API REST, sin SDK).
 *
 * Es código de servidor: lo ejecuta la Cloudflare Pages Function `functions/api/contact.ts`.
 * No lo importes desde el cliente. La clave de Resend vive solo en el entorno del hosting.
 *
 * Contrato: POST /api/contact  (Content-Type: application/json)
 *   { name, email, message, website?, submissionId? }
 *   200 { ok: true }
 *   400 { ok: false, error: "invalid", fields: { name?, email?, message? } }
 *   403 { ok: false, error: "forbidden" }       origen distinto al del sitio
 *   405 / 413 / 415
 *   429 { ok: false, error: "rate_limited" }
 *   502 { ok: false, error: "send_failed" }     Resend rechazó o no respondió
 *   500 { ok: false, error: "not_configured" }  faltan variables de entorno
 */

export interface Env {
  /** Secreto. `wrangler pages secret put RESEND_API_KEY` o panel de Cloudflare. */
  RESEND_API_KEY?: string;
  /** Destinatario de los mensajes (tu email). */
  CONTACT_TO?: string;
  /** Remitente. Sin dominio verificado en Resend solo sirve "onboarding@resend.dev". */
  CONTACT_FROM?: string;
}

export interface Deps {
  fetch?: typeof fetch;
  now?: () => number;
}

const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "Portfolio <onboarding@resend.dev>";

const LIMITS = {
  nameMin: 2,
  nameMax: 80,
  emailMax: 120,
  messageMin: 10,
  messageMax: 1500,
  bodyBytes: 8 * 1024,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ---------- Límite de frecuencia (por isolate) ----------
 * Es un freno de mejor esfuerzo: cada isolate de Workers tiene su propia memoria.
 * El límite firme se configura en Cloudflare (WAF > Rate limiting rules) sobre /api/contact.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

export function resetRateLimit(): void {
  hits.clear();
}

function rateLimited(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

/* ---------- Utilidades ---------- */

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Quita caracteres de control (incluye saltos de línea) para valores que van en cabeceras o asunto. */
function singleLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Para el cuerpo: conserva saltos de línea y tabulaciones, descarta el resto de controles. */
function multiLine(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
}

interface Parsed {
  name: string;
  email: string;
  message: string;
  honeypot: string;
  submissionId: string | null;
}

function parse(raw: unknown): Parsed | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown): string => (typeof v === "string" ? v : "");
  const id = str(o["submissionId"]);
  return {
    name: singleLine(str(o["name"])),
    email: singleLine(str(o["email"])),
    message: multiLine(str(o["message"])),
    honeypot: str(o["website"]),
    submissionId: UUID_RE.test(id) ? id : null,
  };
}

function validate(p: Parsed): Record<string, string> {
  const fields: Record<string, string> = {};
  if (p.name.length < LIMITS.nameMin || p.name.length > LIMITS.nameMax) fields["name"] = "invalid";
  if (p.email.length > LIMITS.emailMax || !EMAIL_RE.test(p.email)) fields["email"] = "invalid";
  if (p.message.length < LIMITS.messageMin || p.message.length > LIMITS.messageMax) fields["message"] = "invalid";
  return fields;
}

/* ---------- Handler ---------- */

export async function handleContact(request: Request, env: Env, deps: Deps = {}): Promise<Response> {
  const doFetch = deps.fetch ?? fetch;
  const now = (deps.now ?? Date.now)();

  if (request.method !== "POST") {
    const res = json(405, { ok: false, error: "method_not_allowed" });
    res.headers.set("allow", "POST");
    return res;
  }

  // Solo el propio sitio puede enviar (los navegadores siempre mandan Origin en un POST).
  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try {
    sameOrigin = origin !== null && new URL(origin).host === new URL(request.url).host;
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) return json(403, { ok: false, error: "forbidden" });

  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return json(415, { ok: false, error: "unsupported_media_type" });
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return json(400, { ok: false, error: "invalid" });
  }
  if (new TextEncoder().encode(text).length > LIMITS.bodyBytes) {
    return json(413, { ok: false, error: "payload_too_large" });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: "invalid", fields: {} });
  }
  const data = parse(raw);
  if (!data) return json(400, { ok: false, error: "invalid", fields: {} });

  // Honeypot: se responde éxito sin enviar nada para no darle pistas al bot.
  if (data.honeypot.length > 0) return json(200, { ok: true });

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (rateLimited(ip, now)) return json(429, { ok: false, error: "rate_limited" });

  const fields = validate(data);
  if (Object.keys(fields).length > 0) return json(400, { ok: false, error: "invalid", fields });

  const apiKey = env.RESEND_API_KEY;
  const to = env.CONTACT_TO;
  if (!apiKey || !to) {
    console.error("contact: faltan RESEND_API_KEY o CONTACT_TO en el entorno");
    return json(500, { ok: false, error: "not_configured" });
  }

  const headers: Record<string, string> = {
    authorization: `Bearer ${apiKey}`,
    "content-type": "application/json",
  };
  if (data.submissionId) headers["idempotency-key"] = `contact-${data.submissionId}`;

  const payload = {
    from: env.CONTACT_FROM ?? DEFAULT_FROM,
    to: [to],
    reply_to: data.email,
    subject: `Contacto desde el portfolio: ${data.name}`.slice(0, 150),
    // Solo texto plano: nada de lo que escribe la persona se interpreta como HTML.
    text: `Nombre: ${data.name}\nEmail: ${data.email}\n\n${data.message}\n`,
  };

  try {
    const res = await doFetch(RESEND_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`contact: Resend respondió ${res.status}`);
      return json(502, { ok: false, error: "send_failed" });
    }
  } catch (error) {
    console.error("contact: fallo al llamar a Resend", error instanceof Error ? error.name : "error");
    return json(502, { ok: false, error: "send_failed" });
  }

  return json(200, { ok: true });
}
