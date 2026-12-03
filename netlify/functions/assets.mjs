// GET  /api/assets  -> public: the published asset data
// POST /api/assets  -> admin only: validate and save new data
import { getStore } from "@netlify/blobs";
import { json, getConfig, verify, validate } from "../lib/auth.mjs";

export default async (req) => {
  const store = getStore("sos-studio");
  if (req.method === "GET") {
    const data = await store.get("assets", { type: "json" });
    return json(data || { assets: null }, 200, { "cache-control": "public, max-age=30" });
  }
  if (req.method === "POST") {
    const cfg = getConfig();
    if (!cfg) return json({ error: "Admin is not configured yet." }, 500);
    const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (!verify(cfg.sec, token)) return json({ error: "Session expired. Log in again." }, 401);
    const raw = await req.text();
    if (raw.length > 400000) return json({ error: "Data too large." }, 413);
    let clean;
    try { clean = validate(JSON.parse(raw)); await store.setJSON("assets", clean); }
    catch (e) { return json({ error: e.message || "Invalid data" }, 400); }
    // Clean up: delete uploaded images that no asset uses any more
    try {
      const used = new Set([...JSON.stringify(clean).matchAll(/\/api\/img\/([a-f0-9]{16}\.(?:png|jpg|webp))/g)].map(m => m[1]));
      const imgs = getStore("sos-img");
      for (const b of (await imgs.list()).blobs) if (!used.has(b.key)) await imgs.delete(b.key);
    } catch (e) {}
    return json({ ok: true });
  }
  return json({ error: "Method not allowed" }, 405);
};
export const config = { path: "/api/assets" };
