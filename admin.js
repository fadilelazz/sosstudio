
const $ = (s, e = document) => e.querySelector(s);
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));

let state, sel = 0, dirty = false;
let token = sessionStorage.getItem("sos_admin_token") || "";

// Load the live data (public endpoint); fall back to the starter data in assets.js
async function load() {
  let d = null;
  try { const r = await fetch("/api/assets", { cache: "no-store" }); if (r.ok) d = await r.json(); } catch (e) {}
  state = d && Array.isArray(d.assets) ? d : { store: window.SOS_STORE_URL || "#", assets: clone(window.SOS_ASSETS || []) };
  sel = 0; dirty = false; renderAll(); setMsg("");
}

const get = (o, p) => p.split(".").reduce((x, k) => x?.[k], o);
const set = (o, p, v) => { const k = p.split("."); const last = k.pop(); k.reduce((x, key) => x[key], o)[last] = v; };
const slug = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "asset";
const TABS = [["setup", "Setup"], ["api", "C# API"], ["rg", "Render Graph"]];
const tabsTemplate = () => Object.fromEntries(TABS.map(([k]) => [k, { show: true, shots: [] }]));
const docsTemplate = () => ({ intro: "", steps: [], codeIntro: "", code: "", notes: [], tabs: tabsTemplate() });
// Make sure older data has the per-tab settings
function ensureTabs(a) {
  if (!a.docs) return;
  a.docs.tabs = Object.assign(tabsTemplate(), a.docs.tabs || {});
  TABS.forEach(([k]) => { const t = a.docs.tabs[k]; t.show = t.show !== false; t.shots = t.shots || []; });
}

function setMsg(t) { $("#msg").textContent = t; }
function save(note) { dirty = true; setMsg("Unsaved changes. Click Save & publish."); }

function renderList() {
  $("#list").innerHTML = state.assets.map((a, i) => `
    <div class="item ${i === sel ? "on" : ""}" data-i="${i}">
      <b>${esc(a.name) || "Untitled"}</b>
      <span class="dot ${a.status === "live" ? "live" : ""}">${a.status === "live" ? "live" : "soon"}</span>
      <button class="btn sm" data-act="up" title="Move up">&uarr;</button>
      <button class="btn sm" data-act="down" title="Move down">&darr;</button>
    </div>`).join("") || "<p>No assets yet.</p>";
  $("#store").value = state.store;
}

// One text field, bound to a path in the asset. kind: "line" (default), "lines" (one per row), "csv"
function field(a, label, path, kind = "", hint = "", tag = "input") {
  const v = get(a, path);
  const val = kind === "lines" ? (v || []).join("\n") : kind === "csv" ? (v || []).join(", ") : (v ?? "");
  const h = hint ? `<small>${hint}</small>` : "";
  const ctl = tag === "input"
    ? `<input type="text" data-p="${path}" data-k="${kind}" value="${esc(val)}">`
    : `<textarea class="${path === "docs.code" ? "code" : ""}" data-p="${path}" data-k="${kind}" spellcheck="false">${esc(val)}</textarea>`;
  return `<label>${label}${h}</label>${ctl}`;
}

// Screenshot editor for one docs tab (uploads from your computer)
function shotsEditor(a, k) {
  const shots = a.docs.tabs[k].shots;
  return `<label>Screenshots for this tab<small>Optional. Upload from your computer (PNG, JPG, WEBP). Max 8.</small></label>
    <div class="shots-ed">${shots.map((s, i) => `<div class="shot"><img src="${esc(s.url)}" alt="">
      <input type="text" data-p="docs.tabs.${k}.shots.${i}.caption" placeholder="Caption (optional)" value="${esc(s.caption)}">
      <button class="btn sm" data-act="rmshot" data-tab="${k}" data-i="${i}">Remove</button></div>`).join("")}</div>
    ${shots.length < 8 ? `<label class="btn sm">Add screenshots<input type="file" accept="image/*" multiple hidden data-upload="shots" data-tab="${k}"></label>` : ""}`;
}

function renderForm() {
  const a = state.assets[sel];
  if (!a) { $("#form").innerHTML = "<p>Add an asset to start.</p>"; return; }
  ensureTabs(a);
  const tabBlock = ([k, label]) => {
    const t = a.docs.tabs[k];
    const body = k === "setup" ? field(a, "Setup steps", "docs.steps", "lines", "One step per line. You can use &lt;strong&gt;bold&lt;/strong&gt;.", "textarea")
      : k === "api" ? field(a, "API intro", "docs.codeIntro", "", "", "textarea") + field(a, "C# code (Copy button)", "docs.code", "", "", "textarea")
      : field(a, "Compatibility notes", "docs.notes", "lines", "One note per line. Use &lt;code&gt;text&lt;/code&gt; for code.", "textarea");
    return `<div class="tabbox"><label class="chk" style="margin-top:0"><input type="checkbox" data-p="docs.tabs.${k}.show" data-rr="1" ${t.show ? "checked" : ""}> Show the "${label}" tab</label>
      ${t.show ? body + shotsEditor(a, k) : "<small style='margin-top:.4rem'>Hidden on the site. Content is kept.</small>"}</div>`;
  };
  $("#form").innerHTML = `
    <div class="row" style="justify-content:space-between">
      <h1 style="font-size:1.2rem">${esc(a.name) || "Untitled"}</h1>
      <div class="row"><button class="btn sm" data-act="dup">Duplicate</button><button class="btn sm danger" data-act="del">Delete</button></div>
    </div>
    <div class="two">
      <div><label>Status</label>
        <select data-p="status"><option value="live" ${a.status === "live" ? "selected" : ""}>Available now</option><option value="soon" ${a.status !== "live" ? "selected" : ""}>Coming soon</option></select></div>
      <label class="chk"><input type="checkbox" data-p="featured" ${a.featured ? "checked" : ""}> Featured (full-width card)</label>
    </div>
    ${field(a, "Name", "name")}
    ${field(a, "Description", "description", "", "", "textarea")}
    ${field(a, "Tags", "tags", "csv", "Separate with commas.")}

    <label>Card screenshot<small>Upload from your computer. Shown on the asset card.</small></label>
    ${a.image ? `<img class="prev" src="${esc(a.image)}" alt="">` : ""}
    <div class="row"><label class="btn sm" style="margin:0">${a.image ? "Replace" : "Upload"} screenshot<input type="file" accept="image/*" hidden data-upload="card"></label>
      ${a.image ? `<button class="btn sm" data-act="rmcard">Remove</button>` : ""}</div>
    <div class="two">
      <div>${field(a, "Card symbol", "glyph", "", "Shown when there is no screenshot.")}</div>
      <div>${field(a, "Asset Store link for this asset", "storeUrl", "", "Leave empty to use the global link.")}</div>
    </div>
    ${field(a, "ID", "id", "", "Unique. Use a-z, 0-9 and dashes only.")}

    <h2>Documentation</h2>
    <label class="chk" style="margin-top:.4rem"><input type="checkbox" id="hasDocs" ${a.docs ? "checked" : ""}> This asset has documentation (adds Quick Docs and a docs tab)</label>
    ${a.docs ? field(a, "Intro", "docs.intro", "", "", "textarea") + TABS.map(tabBlock).join("") : ""}`;
}

function renderAll() { renderList(); renderForm(); }

// Typing in any field updates the draft instantly
$("#form").addEventListener("input", e => {
  const el = e.target, a = state.assets[sel]; if (!a || !el.dataset.p) return;
  const k = el.dataset.k;
  let v = el.type === "checkbox" ? el.checked : el.value;
  if (k === "lines") v = v.split("\n").map(x => x.trim()).filter(Boolean);
  if (k === "csv") v = v.split(",").map(x => x.trim()).filter(Boolean);
  set(a, el.dataset.p, v); save();
  if (el.dataset.rr) { renderForm(); return; }
  if (["name", "status"].includes(el.dataset.p)) { renderList(); if (el.dataset.p === "name") $("#form h1").textContent = v || "Untitled"; }
});
$("#form").addEventListener("change", e => {
  const a = state.assets[sel];
  if (e.target.id === "hasDocs") { if (e.target.checked) a.docs = a.docs || docsTemplate(); else delete a.docs; save(); renderForm(); }
});
$("#form").addEventListener("click", e => {
  const act = e.target.dataset.act, a = state.assets[sel];
  if (act === "del" && confirm(`Delete "${a.name}"?`)) { state.assets.splice(sel, 1); sel = Math.max(0, sel - 1); save(); renderAll(); }
  if (act === "rmshot") { a.docs.tabs[e.target.dataset.tab].shots.splice(+e.target.dataset.i, 1); save(); renderForm(); }
  if (act === "rmcard") { a.image = ""; save(); renderForm(); }
  if (act === "dup") { const c = clone(a); c.name += " copy"; c.id = slug(c.name) + "-" + Date.now().toString(36).slice(-3); state.assets.splice(sel + 1, 0, c); sel++; save(); renderAll(); }
});
$("#list").addEventListener("click", e => {
  const row = e.target.closest(".item"); if (!row) return;
  const i = +row.dataset.i, act = e.target.dataset.act;
  if (act) {
    const j = act === "up" ? i - 1 : i + 1; if (j < 0 || j >= state.assets.length) return;
    [state.assets[i], state.assets[j]] = [state.assets[j], state.assets[i]]; sel = j; save("Order saved");
  } else sel = i;
  renderAll();
});
$("#add").onclick = () => {
  const n = state.assets.length + 1;
  state.assets.push({ id: "new-asset-" + n, name: "New Asset " + n, status: "soon", glyph: "SOS", description: "Describe this asset.", tags: [] });
  sel = state.assets.length - 1; save(); renderAll();
};
$("#store").addEventListener("input", e => { state.store = e.target.value.trim() || "#"; save(); });
$("#reset").onclick = () => { if (!dirty || confirm("Discard unsaved changes?")) load(); };

// Publish: sends the data to the secure function. Only a valid login token can do this.
$("#export").onclick = async () => {
  setMsg("Saving...");
  try {
    const r = await fetch("/api/assets", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify(state) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { showLogin("Session expired. Log in again."); return; }
    if (!r.ok) { setMsg("Not saved: " + (d.error || "error")); return; }
    dirty = false; setMsg("Published. The live site is updated.");
  } catch (e) { setMsg("Not saved: network error."); }
};
addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ---------------- Screenshot uploads ---------------- */
// Shrinks the image in the browser (max 1600px wide, WEBP) then sends it to the secure upload function.
async function uploadImage(file) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error("Use a PNG, JPG or WEBP image.");
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / bmp.width), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const to = (type, q) => new Promise(r => c.toBlob(r, type, q));
  let blob = await to("image/webp", .85);
  if (!blob || blob.type !== "image/webp") blob = await to("image/jpeg", .85);
  if (blob.size > 3e6) blob = await to("image/jpeg", .7);
  const r = await fetch("/api/upload", { method: "POST", headers: { authorization: "Bearer " + token, "content-type": blob.type }, body: blob });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { showLogin("Session expired. Log in again."); throw new Error("Session expired"); }
  if (!r.ok) throw new Error(d.error || "Upload failed");
  return d.url;
}
$("#form").addEventListener("change", async e => {
  const el = e.target, a = state.assets[sel];
  if (!el.dataset.upload || !el.files.length) return;
  const files = [...el.files]; el.value = "";
  try {
    for (const f of files) {
      setMsg("Uploading...");
      const url = await uploadImage(f);
      if (el.dataset.upload === "card") a.image = url;
      else { const shots = a.docs.tabs[el.dataset.tab].shots; if (shots.length < 8) shots.push({ url, caption: "" }); }
    }
    save(); renderForm();
  } catch (err) { setMsg("Upload failed: " + err.message); }
});

/* ---------------- Login ---------------- */
function showLogin(msg = "") {
  token = ""; sessionStorage.removeItem("sos_admin_token");
  $("#app").hidden = true; $("#login").style.display = "block"; $("#loginMsg").textContent = msg; $("#pw").focus();
}
async function doLogin() {
  $("#loginMsg").textContent = "";
  try {
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: $("#pw").value }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { $("#loginMsg").textContent = d.error || "Login failed."; return; }
    token = d.token; sessionStorage.setItem("sos_admin_token", token); $("#pw").value = "";
    $("#login").style.display = "none"; $("#app").hidden = false; await load();
  } catch (e) { $("#loginMsg").textContent = "Cannot reach the server. Is the site deployed on Netlify?"; }
}
$("#loginBtn").onclick = doLogin;
$("#pw").addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); });
$("#logout").onclick = () => { if (!dirty || confirm("Log out and lose unsaved changes?")) { dirty = false; showLogin(); } };

if (token) { $("#app").hidden = false; await load(); } else showLogin();
