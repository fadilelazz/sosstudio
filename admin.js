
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
const docsTemplate = () => ({ intro: "", steps: [], codeIntro: "", code: "", notes: [] });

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

function renderForm() {
  const a = state.assets[sel];
  if (!a) { $("#form").innerHTML = "<p>Add an asset to start.</p>"; return; }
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
    <div class="two">
      <div>${field(a, "Screenshot", "image", "", "Put the file in the img folder, e.g. img/shot.jpg. Leave empty for a placeholder.")}</div>
      <div>${field(a, "Card symbol", "glyph", "", "Shown when there is no screenshot.")}</div>
    </div>
    ${field(a, "Asset Store link for this asset", "storeUrl", "", "Leave empty to use the global link.")}
    ${field(a, "ID", "id", "", "Unique, no spaces. Used internally.")}

    <h2>Documentation</h2>
    <label class="chk" style="margin-top:.4rem"><input type="checkbox" id="hasDocs" ${a.docs ? "checked" : ""}> This asset has documentation (adds Quick Docs and a docs tab)</label>
    ${a.docs ? `
      ${field(a, "Intro", "docs.intro", "", "", "textarea")}
      ${field(a, "Setup steps", "docs.steps", "lines", "One step per line. You can use &lt;strong&gt;bold&lt;/strong&gt;.", "textarea")}
      ${field(a, "API intro", "docs.codeIntro", "", "", "textarea")}
      ${field(a, "C# code (Copy button)", "docs.code", "", "", "textarea")}
      ${field(a, "Render Graph / compatibility notes", "docs.notes", "lines", "One note per line. Use &lt;code&gt;text&lt;/code&gt; for code.", "textarea")}` : ""}`;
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
  if (["name", "status"].includes(el.dataset.p)) { renderList(); if (el.dataset.p === "name") $("#form h1").textContent = v || "Untitled"; }
});
$("#form").addEventListener("change", e => {
  const a = state.assets[sel];
  if (e.target.id === "hasDocs") { if (e.target.checked) a.docs = a.docs || docsTemplate(); else delete a.docs; save(); renderForm(); }
});
$("#form").addEventListener("click", e => {
  const act = e.target.dataset.act, a = state.assets[sel];
  if (act === "del" && confirm(`Delete "${a.name}"?`)) { state.assets.splice(sel, 1); sel = Math.max(0, sel - 1); save(); renderAll(); }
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
