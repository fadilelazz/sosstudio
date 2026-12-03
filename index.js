
/* Data: assets.js is the built-in starter data. Once you publish from the
   admin panel, the live data comes from /api/assets (stored on Netlify). */
let STORE_URL = window.SOS_STORE_URL || "#";
let ASSETS = window.SOS_ASSETS || [];
try {
  const r = await fetch("/api/assets", { cache: "no-cache", signal: AbortSignal.timeout(4000) });
  if (r.ok) { const d = await r.json(); if (d && Array.isArray(d.assets)) { ASSETS = d.assets; STORE_URL = d.store || STORE_URL; } }
} catch (e) { /* offline or no backend: starter data is used */ }

/* Safety: data is treated as untrusted when rendered. */
const safeUrl = u => (typeof u === "string" && (u === "#" || /^https:\/\//.test(u))) ? u : "#";
const safeImg = u => (typeof u === "string" && /^(img\/[\w./-]+|\/api\/img\/[a-f0-9]{16}\.(png|jpg|webp)|https:\/\/[^\s"'<>]+)$/.test(u)) ? u : "";
// Docs text: everything is escaped except a few harmless tags (strong, em, code)
const rich = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]))
  .replace(/&lt;(\/?)(strong|em|code)&gt;/g, "<$1$2>");

/* ============================ HELPERS ============================ */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));

// Glass segmented control: moves the glossy thumb under the selected button
function moveThumb(seg) {
  const sel = $('[aria-selected="true"]', seg), th = $(".thumb", seg);
  if (sel && th) { th.style.width = sel.offsetWidth + "px"; th.style.transform = `translateX(${sel.offsetLeft}px)`; sel.scrollIntoView({ block: "nearest", inline: "center" }); }
}
function segHTML(items, active) {
  return `<span class="thumb"></span>` + items.map(([id, label]) =>
    `<button role="tab" data-id="${id}" aria-selected="${id === active}">${esc(label)}</button>`).join("");
}
function bindSeg(seg, onPick) {
  seg.addEventListener("click", e => {
    const b = e.target.closest("button[data-id]"); if (!b) return;
    seg.querySelectorAll("button").forEach(x => x.setAttribute("aria-selected", x === b));
    moveThumb(seg); onPick(b.dataset.id);
  });
}

/* ============================ DOCS ============================ */
// Used by both the Documentation tab and the Quick Docs modal
function renderDocs(a) {
  const d = a.docs, T = d.tabs || {};
  const on = k => T[k]?.show !== false;
  const shots = k => (T[k]?.shots || []).filter(x => safeImg(x.url)).map(x =>
    `<figure><a href="${esc(safeImg(x.url))}" target="_blank" rel="noopener"><img src="${esc(safeImg(x.url))}" alt="${esc(x.caption || "Screenshot")}" loading="lazy" decoding="async"></a>${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ""}</figure>`).join("");
  const gallery = k => shots(k) ? `<div class="shots">${shots(k)}</div>` : "";
  const tabs = [["setup", "Setup"], ["api", "C# API"], ["rg", "Render Graph"]].filter(([k]) => on(k));
  const panes = {
    setup: `<ol>${d.steps.map(s => `<li>${rich(s)}</li>`).join("")}</ol>${gallery("setup")}`,
    api: `<p style="margin-bottom:.8rem">${rich(d.codeIntro)}</p><div class="codeblock"><div class="codebar"><span>C#</span><button class="copy" type="button">Copy</button></div><pre><code>${esc(d.code)}</code></pre></div>${gallery("api")}`,
    rg: `<ul>${d.notes.map(n => `<li>${rich(n)}</li>`).join("")}</ul>${gallery("rg")}`
  };
  return `<p class="intro">${rich(d.intro)}</p>` + (tabs.length ? `<div class="glass seg sub" role="tablist">${segHTML(tabs, tabs[0][0])}</div>` +
    tabs.map(([k], i) => `<div class="pane" data-p="${k}" ${i ? "hidden" : ""}>${panes[k]}</div>`).join("") : "");
}
// Sub-tabs inside any .doc container
function mountDocs(box, a) {
  box.innerHTML = renderDocs(a);
  const sub = $(".sub", box); if (!sub) return;
  bindSeg(sub, id => box.querySelectorAll(".pane").forEach(p => p.hidden = p.dataset.p !== id));
  requestAnimationFrame(() => moveThumb(sub));
}

const documented = ASSETS.filter(a => a.docs);
const assetTabs = $("#assetTabs");
function selectAsset(id) {
  const a = documented.find(x => x.id === id) || documented[0];
  assetTabs.querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.id === a.id));
  moveThumb(assetTabs); mountDocs($("#docPanel"), a);
}
if (documented.length) {
  assetTabs.innerHTML = segHTML(documented.map(a => [a.id, a.name]), documented[0].id);
  bindSeg(assetTabs, selectAsset);
  mountDocs($("#docPanel"), documented[0]);
  requestAnimationFrame(() => moveThumb(assetTabs));
} else { // no asset has docs: hide the section and its nav link
  $("#documentation").remove();
  document.querySelectorAll('a[href="#documentation"]').forEach(a => a.remove());
}

/* ============================ CARDS ============================ */
$("#grid").innerHTML = ASSETS.map(a => {
  const live = a.status === "live";
  const media = safeImg(a.image) ? `<img src="${esc(safeImg(a.image))}" alt="${esc(a.name)} screenshot" loading="lazy" decoding="async">` : `<span class="glyph" aria-hidden="true">${esc(a.glyph || "")}</span>`;
  const actions = live ? `<div class="actions"><a class="btn btn-primary btn-sm" href="${esc(safeUrl(a.storeUrl || STORE_URL))}" target="_blank" rel="noopener">Asset Store</a>${a.docs ? `<button class="btn btn-sm" data-quick="${a.id}">Quick Docs</button>` : ""}</div>` : "";
  return `<article class="glass sheen card ${a.featured ? "featured" : ""} ${live ? "" : "soon"}">
    <div class="media">${media}</div>
    <div class="body"><span class="badge ${live ? "live" : ""}">${live ? "Available Now" : "Coming Soon"}</span>
      <h3>${esc(a.name)}</h3><p>${esc(a.description)}</p>
      <div class="tags">${(a.tags || []).map(t => `<span>${esc(t)}</span>`).join("")}</div>${actions}</div></article>`;
}).join("");

/* ============================ MODAL ============================ */
const modal = $("#modal");
$("#grid").addEventListener("click", e => {
  const b = e.target.closest("[data-quick]"); if (!b) return;
  const a = ASSETS.find(x => x.id === b.dataset.quick);
  $("#mTitle").textContent = a.name + " Quick Docs";
  $("#mFull").onclick = () => { modal.close(); selectAsset(a.id); };
  modal.showModal(); mountDocs($("#mBody"), a);
});
$("#mClose").onclick = () => modal.close();
modal.addEventListener("click", e => { if (e.target === modal) modal.close(); });

/* ============================ COPY BUTTON ============================ */
document.addEventListener("click", async e => {
  const btn = e.target.closest(".copy"); if (!btn) return;
  const text = $("code", btn.closest(".codeblock")).textContent;
  try { await navigator.clipboard.writeText(text); }
  catch { const t = Object.assign(document.createElement("textarea"), { value: text }); document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
  btn.textContent = "Copied"; btn.classList.add("done");
  setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1800);
});

/* ============================ PERFORMANCE-FRIENDLY EXTRAS ============================ */
// Pointer sheen: desktop only, throttled with requestAnimationFrame
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
  let raf = 0;
  document.addEventListener("pointermove", e => {
    const g = e.target.closest(".sheen"); if (!g || raf) return;
    raf = requestAnimationFrame(() => { const r = g.getBoundingClientRect(); g.style.setProperty("--mx", e.clientX - r.left + "px"); g.style.setProperty("--my", e.clientY - r.top + "px"); raf = 0; });
  }, { passive: true });
}
// Hero slider drives one CSS variable (compositor-friendly opacity)
$("#density").addEventListener("input", e => {
  document.documentElement.style.setProperty("--beam", (e.target.value / 100).toFixed(2));
  $("#densityOut").textContent = e.target.value + "%";
}, { passive: true });
// Pause the beam animation when the tab is hidden
document.addEventListener("visibilitychange", () => $(".beam").style.animationPlayState = document.hidden ? "paused" : "running");
// Keep the sliding thumbs aligned on resize
addEventListener("resize", () => document.querySelectorAll(".seg").forEach(moveThumb), { passive: true });

// Mobile menu
const menuBtn = $("#menuBtn"), links = $("#links");
menuBtn.onclick = () => menuBtn.setAttribute("aria-expanded", links.classList.toggle("open"));
links.onclick = e => { if (e.target.closest("a")) { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } };

document.querySelectorAll("[data-store]").forEach(a => a.href = safeUrl(STORE_URL));
$("#year").textContent = new Date().getFullYear();

// Optional logo: if img/logo.png is missing, keep the letter mark
document.querySelector(".mark img")?.addEventListener("error", e => e.target.remove());
