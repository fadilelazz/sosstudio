// POST /api/login -> checks the admin password, returns a 12-hour signed token.
// Locks an IP out for 15 minutes after 5 wrong attempts.
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { json, getConfig, safeEqual, sign } from "../lib/auth.mjs";

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const cfg = getConfig();
  if (!cfg) return json({ error: "Admin is not configured. Set ADMIN_PASSWORD (12+ chars) and SESSION_SECRET (32+ chars) in Netlify." }, 500);

  const store = getStore("sos-auth");
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const key = "fail-" + createHash("sha256").update(ip).digest("hex").slice(0, 32);
  const rec = (await store.get(key, { type: "json" })) || { count: 0, until: 0 };
  if (rec.until > Date.now()) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);

  let pw = "";
  try { pw = String((await req.json()).password || "").slice(0, 200); } catch {}
  if (!safeEqual(pw, cfg.pw)) {
    rec.count++;
    if (rec.count >= 5) { rec.until = Date.now() + 15 * 60e3; rec.count = 0; }
    await store.setJSON(key, rec);
    await new Promise(r => setTimeout(r, 700)); // slows guessing
    return json({ error: "Wrong password." }, 401);
  }
  if (rec.count || rec.until) await store.delete(key);
  return json({ token: sign(cfg.sec) });
};
export const config = { path: "/api/login" };
