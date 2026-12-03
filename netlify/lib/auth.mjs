// Shared helpers: password check, signed session tokens, validation.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...extra } });

// Both secrets come from Netlify environment variables (never stored in code).
export function getConfig() {
  const pw = process.env.ADMIN_PASSWORD, sec = process.env.SESSION_SECRET;
  if (!pw || pw.length < 12 || !sec || sec.length < 32) return null;
  return { pw, sec };
}

// Constant-time comparison (hashes first so lengths match)
export function safeEqual(a, b) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

export function sign(secret, ttlMs = 12 * 3600e3) {
  const p = Buffer.from(JSON.stringify({ exp: Date.now() + ttlMs })).toString("base64url");
  return p + "." + createHmac("sha256", secret).update(p).digest("base64url");
}

export function verify(secret, token) {
  const [p, s] = String(token || "").split(".");
  if (!p || !s) return false;
  const e = createHmac("sha256", secret).update(p).digest("base64url");
  if (s.length !== e.length || !timingSafeEqual(Buffer.from(s), Buffer.from(e))) return false;
  try { return JSON.parse(Buffer.from(p, "base64url").toString()).exp > Date.now(); } catch { return false; }
}

/* ---- Server-side validation: only known fields, strict types and sizes ---- */
const S = (v, max, name) => { if (typeof v !== "string" || v.length > max) throw new Error(`${name} must be text under ${max} characters`); return v; };
const L = (v, max, item, name) => { if (!Array.isArray(v) || v.length > max) throw new Error(`${name} has too many items`); return v.map(x => S(x, item, name)); };
const IMG = /^\/api\/img\/[a-f0-9]{16}\.(png|jpg|webp)$/;
const U = (v, name) => { v = S(v ?? "", 500, name); if (v && v !== "#" && !/^https:\/\/[^\s"'<>]+$/.test(v) && !/^img\/[\w./-]+$/.test(v) && !IMG.test(v)) throw new Error(`${name} must be an uploaded image or https:// link`); return v; };

// Per-tab settings: show/hide the tab and its screenshots
function tabs(t = {}) {
  const out = {};
  for (const k of ["setup", "api", "rg"]) {
    const x = t[k] || {};
    const shots = Array.isArray(x.shots) ? x.shots : [];
    if (shots.length > 8) throw new Error("Max 8 screenshots per tab");
    out[k] = { show: x.show !== false, shots: shots.map(sh => ({ url: U(sh.url, "screenshot"), caption: S(sh.caption ?? "", 120, "caption") })) };
  }
  return out;
}

export function validate(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.assets) || d.assets.length > 50) throw new Error("Invalid data");
  const ids = new Set();
  const assets = d.assets.map((a, i) => {
    const n = `Asset ${i + 1}`;
    const id = S(a.id, 60, n + " ID");
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`${n}: ID may only use a-z, 0-9 and dashes`);
    if (ids.has(id)) throw new Error(`${n}: duplicate ID`);
    ids.add(id);
    if (!["live", "soon"].includes(a.status)) throw new Error(`${n}: bad status`);
    const out = { id, name: S(a.name, 80, n + " name"), status: a.status, featured: !!a.featured,
      image: U(a.image, n + " image"), glyph: S(a.glyph ?? "", 6, n + " symbol"), storeUrl: U(a.storeUrl, n + " store link"),
      description: S(a.description ?? "", 600, n + " description"), tags: L(a.tags ?? [], 12, 40, n + " tags") };
    if (a.docs) out.docs = { intro: S(a.docs.intro ?? "", 2000, "intro"), steps: L(a.docs.steps ?? [], 20, 1000, "steps"),
      codeIntro: S(a.docs.codeIntro ?? "", 1000, "API intro"), code: S(a.docs.code ?? "", 20000, "code"), notes: L(a.docs.notes ?? [], 20, 1000, "notes"), tabs: tabs(a.docs.tabs) };
    return out;
  });
  return { store: U(d.store || "#", "Store link"), assets };
}
