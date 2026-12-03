// GET /api/img/<id>: serves an uploaded screenshot (public, cached for a year).
import { getStore } from "@netlify/blobs";

export default async (req) => {
  const id = new URL(req.url).pathname.split("/").pop();
  if (req.method !== "GET" || !/^[a-f0-9]{16}\.(png|jpg|webp)$/.test(id)) return new Response("Not found", { status: 404 });
  const hit = await getStore("sos-img").getWithMetadata(id, { type: "arrayBuffer" });
  if (!hit) return new Response("Not found", { status: 404 });
  const type = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" }[id.split(".")[1]];
  return new Response(hit.data, { headers: {
    "content-type": type, "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
};
export const config = { path: "/api/img/*" };
