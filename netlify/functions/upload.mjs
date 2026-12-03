// POST /api/upload (admin only): stores one image, returns its URL.
// Only PNG, JPEG and WEBP are accepted, checked by file signature (not by name).
import { randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { json, getConfig, verify } from "../lib/auth.mjs";

function sniff(b) {
  const u = new Uint8Array(b.slice(0, 12));
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return ["png", "image/png"];
  if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return ["jpg", "image/jpeg"];
  if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50) return ["webp", "image/webp"];
  return null;
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const cfg = getConfig();
  if (!cfg) return json({ error: "Admin is not configured yet." }, 500);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!verify(cfg.sec, token)) return json({ error: "Session expired. Log in again." }, 401);

  const buf = await req.arrayBuffer();
  if (buf.byteLength < 100 || buf.byteLength > 3.5e6) return json({ error: "Image must be under 3.5 MB." }, 413);
  const kind = sniff(buf);
  if (!kind) return json({ error: "Only PNG, JPG or WEBP images are allowed." }, 415);

  const store = getStore("sos-img");
  const { blobs } = await store.list();
  if (blobs.length >= 300) return json({ error: "Image limit reached. Remove unused screenshots and publish." }, 400);

  const key = randomBytes(8).toString("hex") + "." + kind[0];
  await store.set(key, buf, { metadata: { type: kind[1] } });
  return json({ url: "/api/img/" + key });
};
export const config = { path: "/api/upload" };
