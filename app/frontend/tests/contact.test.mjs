// Pruebas del handler de contacto. Ejecutar: npm test  (Node >= 22.18 ejecuta .ts sin compilar)
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { handleContact, resetRateLimit } from "../src/server/contact.ts";

const ORIGIN = "https://alexis.example";
const URL_ = `${ORIGIN}/api/contact`;
const ENV = { RESEND_API_KEY: "re_test_key", CONTACT_TO: "yo@example.com" };
const VALID = { name: "Ana Pérez", email: "ana@example.com", message: "Hola, me gustaría hablar de una vacante." };

beforeEach(() => resetRateLimit());

function req(body, { method = "POST", origin = ORIGIN, type = "application/json", ip = "1.1.1.1", raw } = {}) {
  const headers = { "cf-connecting-ip": ip };
  if (origin) headers.origin = origin;
  if (type) headers["content-type"] = type;
  return new Request(URL_, { method, headers, body: method === "GET" ? undefined : (raw ?? JSON.stringify(body)) });
}

function fakeFetch(status = 200) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ id: "x" }), { status });
  };
  fn.calls = calls;
  return fn;
}

const run = (request, env = ENV, fetch = fakeFetch(), now) =>
  handleContact(request, env, { fetch, ...(now ? { now } : {}) }).then(async (res) => ({
    status: res.status,
    body: await res.json(),
    fetch,
  }));

test("rechaza métodos distintos de POST", async () => {
  const r = await run(req(null, { method: "GET" }));
  assert.equal(r.status, 405);
});

test("rechaza origen ajeno o ausente", async () => {
  assert.equal((await run(req(VALID, { origin: "https://evil.example" }))).status, 403);
  assert.equal((await run(req(VALID, { origin: null }))).status, 403);
});

test("exige application/json", async () => {
  assert.equal((await run(req(VALID, { type: "text/plain" }))).status, 415);
});

test("rechaza cuerpos enormes", async () => {
  const r = await run(req({ ...VALID, message: "x".repeat(20_000) }));
  assert.equal(r.status, 413);
  assert.equal(r.fetch.calls.length, 0);
});

test("JSON roto -> 400", async () => {
  assert.equal((await run(req(null, { raw: "{no es json" }))).status, 400);
});

test("valida campos en el servidor", async () => {
  const r = await run(req({ name: "A", email: "no-es-email", message: "corto" }));
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.fields).sort(), ["email", "message", "name"]);
  assert.equal(r.fetch.calls.length, 0);
  assert.equal((await run(req({ ...VALID, message: "x".repeat(1501) }))).status, 400);
});

test("honeypot: responde éxito pero no envía", async () => {
  const r = await run(req({ ...VALID, website: "http://spam.example" }));
  assert.equal(r.status, 200);
  assert.equal(r.fetch.calls.length, 0);
});

test("envía a Resend con el formato esperado", async () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const r = await run(req({ ...VALID, submissionId: id }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true });
  assert.equal(r.fetch.calls.length, 1);
  const { url, init } = r.fetch.calls[0];
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.authorization, "Bearer re_test_key");
  assert.equal(init.headers["idempotency-key"], `contact-${id}`);
  const sent = JSON.parse(init.body);
  assert.deepEqual(sent.to, ["yo@example.com"]);
  assert.equal(sent.reply_to, "ana@example.com");
  assert.equal(sent.from, "Portfolio <onboarding@resend.dev>");
  assert.equal(sent.subject, "Contacto desde el portfolio: Ana Pérez");
  assert.match(sent.text, /Hola, me gustaría hablar/);
  assert.equal("html" in sent, false);
});

test("usa CONTACT_FROM si está configurado", async () => {
  const r = await run(req(VALID), { ...ENV, CONTACT_FROM: "Web <web@alexis.example>" });
  assert.equal(JSON.parse(r.fetch.calls[0].init.body).from, "Web <web@alexis.example>");
});

test("ignora submissionId que no sea UUID", async () => {
  const r = await run(req({ ...VALID, submissionId: "../../etc/passwd" }));
  assert.equal("idempotency-key" in r.fetch.calls[0].init.headers, false);
});

test("no permite inyectar cabeceras por el nombre ni por el email", async () => {
  const r = await run(req({ ...VALID, name: "Ana\r\nBcc: robo@evil.example" }));
  const sent = JSON.parse(r.fetch.calls[0].init.body);
  assert.equal(/[\r\n]/.test(sent.subject), false);
  assert.equal(sent.subject.includes("Bcc: robo@evil.example"), true); // queda como texto en una sola línea
  assert.equal("bcc" in sent, false);
  const bad = await run(req({ ...VALID, email: "ana@example.com\r\nBcc: x@evil.example" }));
  // los saltos se colapsan en un espacio: el email resultante contiene espacios y se rechaza
  assert.equal(bad.status, 400);
});

test("sin configuración -> 500 not_configured y sin llamar a Resend", async () => {
  const r = await run(req(VALID), {});
  assert.equal(r.status, 500);
  assert.equal(r.body.error, "not_configured");
  assert.equal(r.fetch.calls.length, 0);
});

test("si Resend falla -> 502 sin filtrar detalles", async () => {
  const r = await run(req(VALID), ENV, fakeFetch(422));
  assert.equal(r.status, 502);
  assert.deepEqual(r.body, { ok: false, error: "send_failed" });
  const boom = await handleContact(req(VALID), ENV, {
    fetch: async () => {
      throw new Error("network down");
    },
  });
  assert.equal(boom.status, 502);
});

test("límite de frecuencia: 5 por ventana y por IP", async () => {
  let t = 1_000_000;
  const fetch = fakeFetch();
  for (let i = 0; i < 5; i++) assert.equal((await run(req(VALID), ENV, fetch, () => t)).status, 200);
  assert.equal((await run(req(VALID), ENV, fetch, () => t)).status, 429);
  // otra IP no se ve afectada
  assert.equal((await run(req(VALID, { ip: "2.2.2.2" }), ENV, fetch, () => t)).status, 200);
  // pasada la ventana, vuelve a permitir
  t += 10 * 60 * 1000 + 1;
  assert.equal((await run(req(VALID), ENV, fetch, () => t)).status, 200);
});
