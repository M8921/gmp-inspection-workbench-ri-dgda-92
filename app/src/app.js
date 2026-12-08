'use strict';
/* GMP Inspection Workbench: offline single-file app. Data lives in this browser's IndexedDB. */
const APP_VERSION = '1.0 (2026-10)';
const SEED = JSON.parse(document.getElementById('seed').textContent);
/* RED observations (Requirement, Evidence, Deficiency) and the report layout are set by the built-in data of each edition */
const RED = !!SEED.red, RSTYLE = SEED.reportStyle || 'gmp';
const TXTF = ['def', 'note', 'req', 'ev'], TXTSEL = TXTF.map(k => `[data-${k}]`).join(',');
const txtKey = t => TXTF.find(k => t.hasAttribute('data-' + k));
const reqDefault = ref => { // the guideline clauses of the item; inspection aide-memoire rows are left out when a guideline clause is present
  const seg = (ref.t || ref.c || '').split(' | '), g = seg.filter(x => !/^PIC\/S PI 044/.test(x));
  return (g.length ? g : seg).join('\n'); };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const today = () => new Date().toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString();
const clone = o => JSON.parse(JSON.stringify(o));
const fmtDate = d => d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(undefined, {day: '2-digit', month: 'short', year: 'numeric'}) : '';

/* ---------- storage ---------- */
const KV = (() => {
  let dbp = null, mem = new Map(), ok = true;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('gmp-inspection-workbench', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    }).catch(e => { ok = false; console.warn('IndexedDB unavailable', e); return null; });
    return dbp;
  }
  async function tx(mode, fn) {
    const db = await open();
    if (!db) return fn(null);
    return new Promise((res, rej) => {
      const t = db.transaction('kv', mode), st = t.objectStore('kv');
      const out = fn(st);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  return {
    get ok() { return ok; },
    async get(k) { try { const db = await open(); if (!db) return mem.get(k); return await new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); } catch (e) { return mem.get(k); } },
    async set(k, v) { try { await tx('readwrite', st => st ? st.put(v, k) : mem.set(k, v)); } catch (e) { mem.set(k, v); throw e; } },
    async del(k) { try { await tx('readwrite', st => st ? st.delete(k) : mem.delete(k)); } catch (e) { mem.delete(k); } },
    async keys(prefix) { const db = await open(); if (!db) return [...mem.keys()].filter(k => k.startsWith(prefix)); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess = () => res(r.result.filter(k => String(k).startsWith(prefix))); r.onerror = () => rej(r.error); }); }
  };
})();

/* ---------- validation of anything read from a file ---------- */
const SAFE_ID = /^[\w.\-]{1,80}$/;
const RESP_S = ['', 'C', 'D', 'NA'], CLS = ['Critical', 'Major', 'Other'];
const safeImg = d => typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d) ? d : '';
function checkId(v, what) { if (v !== undefined && v !== '' && !SAFE_ID.test(String(v))) throw new Error('unsafe ' + what); }
const ints = a => Array.isArray(a) ? a.map(x => parseInt(x, 10)).filter(x => Number.isFinite(x)) : [];
function sanitizeItem(it, risks) {
  checkId(it.id, 'item id');
  it.risk = risks.includes(it.risk) ? it.risk : 'Major';
  it.act = +it.act === 2 ? 2 : 1; it.sys = Math.min(6, Math.max(1, parseInt(it.sys, 10) || 5));
  it.el = ints(it.el); it.ar = ints(it.ar); if ('pa' in it) it.pa = ints(it.pa);
  for (const k of ['code', 'cat', 'q']) it[k] = String(it[k] ?? '');
  return it;
}
function sanitizeInsp(insp) {
  if (!insp || typeof insp !== 'object' || !Array.isArray(insp.items)) throw new Error('not an inspection');
  for (const k of ['id', 'siteId', 'lead']) checkId(insp[k], k);
  insp.team = (insp.team || []).filter(x => SAFE_ID.test(String(x)));
  const risks = ['Critical', 'Major', 'Minor', 'Others'];
  insp.items.forEach(it => sanitizeItem(it, risks));
  const resp = {};
  for (const [k, r] of Object.entries(insp.resp || {})) {
    checkId(k, 'answer id'); if (!r || typeof r !== 'object') continue;
    r.s = RESP_S.includes(r.s) ? r.s : ''; if (r.cls && !CLS.includes(r.cls)) r.cls = 'Major';
    checkId(r.by, 'inspector id'); checkId(r.as, 'inspector id'); for (const f of TXTF) if (f in r) r[f] = String(r[f] ?? ''); resp[k] = r;
  }
  insp.resp = resp;
  for (const k of ['extra', 'docs', 'interviews', 'samples', 'met', 'photos']) {
    insp[k] = (Array.isArray(insp[k]) ? insp[k] : []).filter(x => x && SAFE_ID.test(String(x.id)));
    insp[k].forEach(x => { checkId(x.item, 'item id'); checkId(x.by, 'inspector id'); });
  }
  insp.extra.forEach(x => { x.cls = CLS.includes(x.cls) ? x.cls : 'Major'; x.el = ints(x.el); x.sys = parseInt(x.sys, 10) || 5; for (const f of ['def', 'req', 'ev', 'ref', 'area']) x[f] = String(x[f] ?? ''); });
  insp.del = (insp.del || []).filter(x => SAFE_ID.test(String(x)));
  insp.scopeCfg = insp.scopeCfg || {}; for (const k of ['paths', 'areas', 'acts', 'elements', 'systems']) insp.scopeCfg[k] = ints(insp.scopeCfg[k]);
  insp.scopeCfg.risks = (insp.scopeCfg.risks || []).filter(r => risks.includes(r));
  insp.report = insp.report && typeof insp.report === 'object' ? insp.report : {};
  insp.status = insp.status === 'Closed' ? 'Closed' : 'In progress';
  return insp;
}
function sanitizeLib(lib) {
  if (!lib || !Array.isArray(lib.items) || !Array.isArray(lib.refs) || !Array.isArray(lib.versions)) throw new Error('no guideline data');
  lib.versions.forEach(v => { v.id = parseInt(v.id, 10); if (!Number.isFinite(v.id)) throw new Error('bad set id'); });
  const risks = Array.isArray(lib.risks) && lib.risks.length ? lib.risks : ['Critical', 'Major', 'Minor', 'Others'];
  lib.items.forEach(it => { sanitizeItem(it, risks); it.v = parseInt(it.v, 10); checkId(it.ref, 'reference id'); });
  lib.refs.forEach(r => { checkId(r.id, 'reference id'); r.v = parseInt(r.v, 10); });
  return lib;
}

/* ---------- state ---------- */
const S = {lib: null, reg: null, index: [], cur: null, me: '', ui: {}};
const pending = new Map();
let saveTimer = null, flushing = Promise.resolve();
function markDirty(key, obj) {
  pending.set(key, obj || (key.startsWith('insp:') && S.cur && 'insp:' + S.cur.id === key ? S.cur : true));
  $('#saveState').textContent = 'Saving…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 350);
}
/* saves run one at a time; a failed save puts its keys back so nothing is silently dropped */
function flush() { clearTimeout(saveTimer); flushing = flushing.then(doFlush, doFlush); return flushing; }
async function doFlush() {
  const batch = [...pending.entries()]; pending.clear();
  if (!batch.length) return;
  const done = [];
  try {
    for (const [k, obj] of batch) {
      if (k === 'lib') await KV.set('lib', S.lib);
      else if (k === 'reg') await KV.set('reg', S.reg);
      else if (k === 'index') await KV.set('index', S.index);
      else if (k.startsWith('insp:') && typeof obj === 'object') {
        obj.updated = nowIso(); obj.names = obj.names || {};
        for (const id of [obj.lead, ...(obj.team || [])]) { const n = S.reg.inspectors.find(x => x.id === id); if (n) obj.names[id] = n.name; }
        await KV.set(k, obj); updateIndex(obj); await KV.set('index', S.index);
      }
      done.push(k);
    }
    $('#saveState').textContent = (KV.ok ? 'Saved on this device ' : 'Not stored (browser storage blocked) ') + new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  } catch (e) {
    for (const [k, obj] of batch) if (!done.includes(k) && !pending.has(k)) pending.set(k, obj);
    $('#saveState').textContent = 'Save failed: ' + e.message; toast('Could not save (' + e.message + '). Make a backup from "Backup & sharing" now.');
  }
}
window.addEventListener('beforeunload', e => { if (pending.size) { flush(); e.preventDefault(); e.returnValue = ''; } });

const L = {
  get items() { return S.lib.items; },
  el: i => S.lib.elements[i - 1] || '?',
  sys: i => S.lib.systems[i - 1] || '?',
  area: i => S.lib.areas[i - 1] || '?',
  act: i => i === 2 ? 'Site tour' : 'Document review',
  ver: id => S.lib.versions.find(v => v.id === id),
  ref: id => S.refMap.get(id),
  path: id => S.lib.paths.find(p => p.id === id)
};
function pathLabel(p, long) {
  if (!p) return '?';
  const l = p.l.filter(Boolean);
  if (long) return l.join(' > ');
  const kind = l[0];
  if (/Drug Substance-/.test(l[2] || '')) return (kind === 'Biological' ? '' : kind + ' ') + 'DS ' + l[2].replace(/^Drug Substance-/, '') + (l[3] ? ': ' + l[3].replace(/^Vaccine-/, '') : '');
  if (/Drug Product-/.test(l[2] || '')) return 'DP ' + l[2].replace(/^Drug Product-/, '') + (l[3] ? ': ' + l[3] : '');
  return kind + ' ' + l.slice(1).join(': ').replace('Chemical Drug Product', 'DP').replace('Chemical Drug Substance', 'DS');
}
function rebuildRefMap() { S.refMap = new Map(S.lib.refs.map(r => [r.id, r])); }
function suggestedClass(risk) { return risk === 'Critical' ? 'Critical' : risk === 'Major' ? 'Major' : 'Other'; }

/* ---------- boot ---------- */
async function boot() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  S.lib = await KV.get('lib');
  if (!S.lib) { S.lib = clone(SEED); markDirty('lib'); }
  S.reg = await KV.get('reg') || {sites: [], inspectors: []};
  S.index = await KV.get('index') || [];
  try { S.me = localStorage.getItem('gmp-me') || ''; } catch (e) {}
  rebuildRefMap();
  if (!S.reg.inspectors.length && !S.index.length && !(await KV.get('sampleShown'))) { seedExample(); await KV.set('sampleShown', 1); }
  renderMe();
  window.addEventListener('hashchange', route);
  route();
}
function seedExample() {
  const ins = {id: uid(), name: 'Example Inspector (edit or delete)', position: 'Senior GMP Inspector', institution: 'National Regulatory Authority', phone: '', email: '', expertise: 'Vaccines, sterile products', active: true, example: true};
  S.reg.inspectors.push(ins);
  S.reg.sites.push({id: uid(), company: 'Example Biologics Ltd (sample record)', name: 'Vaccine plant, Block B', address: 'Industrial Area, Plot 12', gps: '', license: 'MFG-0000', phone: '', email: '', contact: 'Head of Quality', activities: 'Bulk antigen (toxoid) production, formulation, aseptic filling of liquid vaccines', example: true});
  markDirty('reg');
}

/* ---------- routing ---------- */
function route() {
  const h = (location.hash || '#dashboard').slice(1).split('/');
  const [view, a, b] = h;
  $$('.rail a').forEach(x => x.classList.toggle('on', x.dataset.nav === (view === 'insp' ? 'inspections' : view)));
  $('#rail').classList.remove('open');
  closeDrawer();
  const m = {dashboard: viewDashboard, inspections: viewInspections, new: viewNewInspection, insp: () => viewInspection(a, b || 'checklist'), sites: viewSites, inspectors: viewInspectors, guidelines: () => viewGuidelines(a), data: viewData};
  (m[view] || viewDashboard)();
  updateNavCount();
  window.scrollTo(0, 0);
}
function setMain(html) { $('#main').innerHTML = '<div class="wrap">' + html + '</div>'; }
new MutationObserver(() => $$('tr.click:not([tabindex])').forEach(tr => tr.tabIndex = 0)).observe(document.body, {childList: true, subtree: true});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr.click')) e.target.click(); });
function updateNavCount() { const n = S.index.filter(x => x.status !== 'Closed').length; $('#navOpen').textContent = n || ''; }
function renderMe() {
  const sel = $('#meSel');
  sel.innerHTML = '<option value="">Not set</option>' + S.reg.inspectors.filter(i => i.active !== false).map(i => `<option value="${i.id}"${i.id === S.me ? ' selected' : ''}>${esc(i.name)}</option>`).join('');
}
$('#meSel').addEventListener('change', e => { S.me = e.target.value; try { localStorage.setItem('gmp-me', S.me); } catch (x) {} });
$('#menuBtn').addEventListener('click', () => $('#rail').classList.toggle('open'));
function inspName(id) { const i = S.reg.inspectors.find(x => x.id === id); return i ? i.name : ((S.cur && S.cur.names && S.cur.names[id]) || ''); }

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}
function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], {type: type || 'application/octet-stream'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 30000);
}
function fileSafe(s) { return String(s || 'file').replace(/[^\w\-]+/g, '_').replace(/_+/g, '_').slice(0, 60); }
/* in-page two-step confirm: first click arms the button, second click within 4s runs it */
function armed(btn, fn) {
  if (btn.dataset.armed) { delete btn.dataset.armed; fn(); return; }
  const t = btn.textContent; btn.dataset.armed = 1; btn.textContent = 'Click again to confirm';
  setTimeout(() => { if (btn.isConnected && btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = t; } }, 4000);
}

/* ---------- drawer ---------- */
function openDrawer(html, onMount) {
  closeDrawer();
  const sc = document.createElement('div'); sc.className = 'scrim'; sc.onclick = closeDrawer;
  const d = document.createElement('aside'); d.className = 'drawer'; d.innerHTML = html; d.setAttribute('role', 'dialog');
  document.body.append(sc, d);
  if (onMount) onMount(d);
  const f = d.querySelector('input,select,textarea'); if (f) f.focus();
}
function closeDrawer() { $$('.drawer,.scrim').forEach(x => x.remove()); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

/* ---------- index of inspections ---------- */
function stats(insp) {
  const s = {total: insp.items.length, C: 0, D: 0, NA: 0, open: 0, Critical: 0, Major: 0, Other: 0, byEl: {}};
  for (const it of insp.items) {
    const r = insp.resp[it.id] || {};
    if (r.s === 'C') s.C++; else if (r.s === 'D') { s.D++; s[r.cls || suggestedClass(it.risk)]++; it.el.forEach(e => s.byEl[e] = (s.byEl[e] || 0) + 1); } else if (r.s === 'NA') s.NA++; else s.open++;
  }
  for (const x of insp.extra || []) { s.D++; s[x.cls || 'Major']++; (x.el || []).forEach(e => s.byEl[e] = (s.byEl[e] || 0) + 1); }
  return s;
}
function updateIndex(insp) {
  const site = S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const st = stats(insp);
  const row = {id: insp.id, ref: insp.ref, site: site.name || '', company: site.company || '', siteId: insp.siteId, from: insp.dateFrom, to: insp.dateTo, type: insp.type, status: insp.status, lead: insp.lead, team: insp.team || [], total: st.total, done: st.total - st.open, C: st.C, D: st.D, Critical: st.Critical, Major: st.Major, Other: st.Other, byEl: st.byEl, updated: insp.updated};
  const i = S.index.findIndex(x => x.id === insp.id);
  if (i >= 0) S.index[i] = row; else S.index.push(row);
}
/* photo images live under their own keys ("ph:<id>") so answering an item does not rewrite every photo */
async function loadInsp(id) {
  if (S.cur && S.cur.id === id) return S.cur;
  if (pending.size) await flush();
  const insp = await KV.get('insp:' + id) || null;
  S.ph = new Map();
  if (insp) {
    let moved = false;
    for (const p of insp.photos || []) {
      if (p.data) { await KV.set('ph:' + p.id, p.data); S.ph.set(p.id, p.data); delete p.data; moved = true; }
      else S.ph.set(p.id, await KV.get('ph:' + p.id) || '');
    }
    S.cur = insp;
    if (moved) markDirty('insp:' + insp.id, insp);
  } else S.cur = null;
  return S.cur;
}
const phSrc = id => safeImg(S.ph && S.ph.get(id));
async function withPhotoData(insp) {
  const c = clone(insp);
  for (const p of c.photos || []) p.data = (S.cur && S.cur.id === insp.id && S.ph.get(p.id)) || await KV.get('ph:' + p.id) || '';
  return c;
}
async function storePhotoData(insp) {
  for (const p of insp.photos || []) { const d = safeImg(p.data); delete p.data; if (d) await KV.set('ph:' + p.id, d); }
}

/* ---------- dashboard ---------- */
function viewDashboard() {
  const yr = String(new Date().getFullYear());
  const thisYear = S.index.filter(x => (x.from || '').startsWith(yr));
  const sum = k => thisYear.reduce((a, x) => a + (x[k] || 0), 0);
  const elTot = {};
  thisYear.forEach(x => Object.entries(x.byEl || {}).forEach(([k, v]) => elTot[k] = (elTot[k] || 0) + v));
  const elRows = Object.entries(elTot).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = Math.max(1, ...elRows.map(r => r[1]));
  const open = S.index.filter(x => x.status !== 'Closed').sort((a, b) => (b.from || '').localeCompare(a.from || ''));
  const upd = SEED.stamp && S.lib.stamp !== SEED.stamp;
  setMain(`${upd ? `<div class="banner row" style="justify-content:space-between"><span>An updated built-in checklist (${esc(SEED.stamp)}) is included in this app file. Updating replaces the built-in guideline sets only; your own sets and all inspections stay as they are.</span><button class="btn sm primary" type="button" id="seedUpd">Update built-in sets</button></div>` : ''}
  <div class="spread"><div><h1>Dashboard</h1><p class="muted" style="margin:4px 0 0">Inspections and deficiencies recorded on this device in ${yr}.</p></div>
  <a class="btn primary" href="#new">Start an inspection</a></div>
  <div class="tiles">
    <div class="tile"><div class="k">Inspections ${yr}</div><div class="v">${thisYear.length}</div></div>
    <div class="tile"><div class="k">In progress</div><div class="v">${open.length}</div></div>
    <div class="tile"><div class="k">Critical</div><div class="v" style="color:var(--crit)">${sum('Critical')}</div></div>
    <div class="tile"><div class="k">Major</div><div class="v" style="color:var(--maj)">${sum('Major')}</div></div>
    <div class="tile"><div class="k">Other</div><div class="v" style="color:var(--oth)">${sum('Other')}</div></div>
    <div class="tile"><div class="k">Sites on file</div><div class="v">${S.reg.sites.length}</div></div>
  </div>
  <div class="grid2">
    <div class="panel"><h2>Open inspections</h2>
      ${open.length ? `<div class="tbl"><table><tr><th>Site</th><th>Dates</th><th class="n">Done</th><th class="n">Deficiencies</th></tr>
      ${open.map(x => `<tr class="click" data-go="#insp/${x.id}"><td><b>${esc(x.site)}</b><br><span class="muted">${esc(x.company)}</span></td><td>${fmtDate(x.from)}</td><td class="n">${x.total ? Math.round(100 * x.done / x.total) : 0}%</td><td class="n">${x.D}</td></tr>`).join('')}</table></div>`
      : `<div class="empty">No open inspections. <a href="#new">Start one</a> by choosing a site, the product types and the checklist scope.</div>`}
    </div>
    <div class="panel"><h2>Deficiencies by GMP element, ${yr}</h2>
      ${elRows.length ? elRows.map(([k, v]) => `<div class="bar"><span>${k}. ${esc(L.el(+k))}</span><span class="track"><i style="width:${100 * v / max}%;background:var(--accent)"></i></span><span class="num">${v}</span></div>`).join('')
      : '<div class="empty">Deficiencies will be summarised here against the 17 WHO essential GMP elements (TRS 986 Annex 2).</div>'}
    </div>
  </div>
  <div class="panel"><h2>Guideline sets loaded</h2>
    <div class="tbl"><table><tr><th>Set</th><th class="n">Active items</th><th class="n">References</th></tr>
    ${S.lib.versions.map(v => `<tr class="click" data-go="#guidelines/${v.id}"><td>${esc(v.name)}</td><td class="n">${S.lib.items.filter(i => i.v === v.id && i.on).length}</td><td class="n">${S.lib.refs.filter(r => r.v === v.id).length}</td></tr>`).join('')}
    </table></div></div>`);
}
function applySeedUpdate() {
  const ids = new Set(SEED.versions.map(v => v.id));
  S.lib.versions = [...SEED.versions.map(v => clone(v)), ...S.lib.versions.filter(v => !ids.has(v.id))].sort((a, b) => a.id - b.id);
  S.lib.items = [...clone(SEED.items), ...S.lib.items.filter(i => !ids.has(i.v))];
  S.lib.refs = [...clone(SEED.refs), ...S.lib.refs.filter(r => !ids.has(r.v))];
  for (const k of ['elements', 'systems', 'risks', 'activities', 'areas', 'paths', 'defClasses']) S.lib[k] = clone(SEED[k]);
  S.lib.stamp = SEED.stamp; rebuildRefMap(); markDirty('lib');
}
document.addEventListener('click', e => { if (e.target.id === 'seedUpd') { applySeedUpdate(); toast('Built-in guideline sets updated'); viewDashboard(); } });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && !e.target.closest('button,input,select,a')) location.hash = g.dataset.go; });

/* ---------- inspections list ---------- */
function viewInspections() {
  const rows = [...S.index].sort((a, b) => (b.from || '').localeCompare(a.from || ''));
  setMain(`<div class="spread"><h1>Inspections</h1><div class="row"><button class="btn" id="impInsp" type="button">Open an inspection file</button><a class="btn primary" href="#new">Start an inspection</a></div></div>
  ${rows.length ? `<div class="tbl"><table><tr><th>Reference</th><th>Site</th><th>Dates</th><th>Type</th><th>Status</th><th class="n">Done</th><th class="n">Crit.</th><th class="n">Major</th><th class="n">Other</th></tr>
  ${rows.map(x => `<tr class="click" data-go="#insp/${x.id}"><td class="mono">${esc(x.ref)}</td><td><b>${esc(x.site)}</b><br><span class="muted">${esc(x.company)}</span></td><td>${fmtDate(x.from)}${x.to && x.to !== x.from ? ' to ' + fmtDate(x.to) : ''}</td><td>${esc(x.type)}</td><td><span class="pill ${x.status === 'Closed' ? 'ok' : 'acc'}">${esc(x.status)}</span></td><td class="n">${x.total ? Math.round(100 * x.done / x.total) : 0}%</td><td class="n">${x.Critical || 0}</td><td class="n">${x.Major || 0}</td><td class="n">${x.Other || 0}</td></tr>`).join('')}
  </table></div>` : '<div class="panel empty">No inspections yet. Start one, or open an inspection file a colleague shared with you.</div>'}`);
  $('#impInsp').onclick = () => pickFile('.json', importTeamFile);
}

/* ---------- new inspection ---------- */
function selectItems(cfg) {
  return S.lib.items.filter(it => it.v === cfg.version && it.on
    && (!it.pa.length || it.pa.some(p => cfg.paths.includes(p)))
    && (!it.ar.length || it.ar.some(a => cfg.areas.includes(a)))
    && cfg.acts.includes(it.act) && cfg.risks.includes(it.risk) && cfg.systems.includes(it.sys)
    && (!it.el.length || it.el.some(e => cfg.elements.includes(e)))
    && (!cfg.cats || !cfg.cats.length || cfg.cats.includes(it.cat)));
}
function checks(name, list, sel, labelFn) {
  return `<div class="checks">${list.map((v, i) => { const val = typeof v === 'object' ? v.val : v; const lab = typeof v === 'object' ? v.lab : (labelFn ? labelFn(v, i) : v);
    return `<label class="chk"><input type="checkbox" name="${name}" value="${esc(val)}"${sel.includes(val) ? ' checked' : ''}>${esc(lab)}</label>`; }).join('')}</div>`;
}
function readChecks(root, name, num) { return $$(`input[name="${name}"]:checked`, root).map(x => num ? +x.value : x.value); }
function viewNewInspection(prefill) {
  const p = prefill || {};
  const vers = S.lib.versions.filter(v => v.ready !== false);
  const defVer = p.version || (vers.find(v => v.id === 2) || vers[vers.length - 1] || {}).id;
  const yr = new Date().getFullYear();
  let seq = S.index.filter(x => (x.from || '').startsWith(String(yr))).length + 1, nextRef;
  do { nextRef = `GMP/${yr}/${String(seq++).padStart(3, '0')}`; } while (S.index.some(x => x.ref === nextRef));
  const insps = S.reg.inspectors.filter(i => i.active !== false);
  setMain(`<div><h1>Start an inspection</h1><p class="muted" style="margin:4px 0 0">Pick the site and scope. The checklist is built from the guideline set using the product paths, areas, GMP elements, FDA systems and risk levels you tick.</p></div>
  <form id="nf" class="grid2" autocomplete="off">
    <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Inspection</h2>
      <label class="f">Reference number<input type="text" id="nf-ref" value="${esc(p.ref || nextRef)}" required></label>
      <label class="f">Manufacturing site<select id="nf-site" required><option value="">Choose a site</option>${S.reg.sites.map(s => `<option value="${s.id}"${s.id === p.siteId ? ' selected' : ''}>${esc(s.name)} (${esc(s.company)})</option>`).join('')}</select></label>
      <div class="row"><button class="btn sm" type="button" id="nf-addsite">Add a new site</button></div>
      <div class="grid3"><label class="f">From<input type="date" id="nf-from" value="${p.dateFrom || today()}" required></label><label class="f">To<input type="date" id="nf-to" value="${p.dateTo || today()}"></label></div>
      <label class="f">Inspection type<select id="nf-type">${['Routine (full)', 'Pre-licensing / pre-approval', 'Follow-up', 'CAPA verification', 'For-cause', 'WHO PQ-related', 'Variation / new line'].map(t => `<option${t === p.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="f">Lead inspector<select id="nf-lead">${insps.map(i => `<option value="${i.id}"${i.id === (p.lead || S.me) ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
      <div><div class="muted" style="font-size:.8rem;font-weight:500;margin-bottom:4px">Inspection team</div>${insps.length ? checks('team', insps.map(i => ({val: i.id, lab: i.name})), p.team || [S.me]) : '<span class="muted">Add inspectors under Inspectors first.</span>'}</div>
      <label class="f">Products / blocks / lines in scope<textarea id="nf-scope" placeholder="e.g. DTP bulk antigen (Block B), aseptic filling line 2, QC laboratory">${esc(p.scope || '')}</textarea></label>
    </div>
    <div class="panel" style="display:grid;gap:12px;align-content:start"><h2>Checklist scope</h2>
      <label class="f">Guideline set<select id="nf-ver">${vers.map(v => `<option value="${v.id}"${v.id === defVer ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <div><h3>Product paths (product-inherent risk)</h3>${checks('paths', S.lib.paths.map(x => ({val: String(x.id), lab: pathLabel(x)})), (p.paths || [10, 15]).map(String))}</div>
      <div><h3>Inspected areas</h3>${checks('areas', S.lib.areas.map((a, i) => ({val: String(i + 1), lab: a})), (p.areas || [1, 2, 3, 4]).map(String))}</div>
      <div><h3>Inspection activity</h3>${checks('acts', [{val: '1', lab: 'Document review'}, {val: '2', lab: 'Site tour (+ layout review)'}], (p.acts || [1, 2]).map(String))}</div>
      <div><h3>Risk levels</h3>${checks('risks', S.lib.risks, p.risks || S.lib.risks)}</div>
      <details><summary>GMP elements and FDA systems (all ticked)</summary>
        <div style="display:grid;gap:10px;margin-top:8px"><div><h3>17 essential GMP elements (TRS 986 Annex 2)</h3>${checks('els', S.lib.elements.map((e, i) => ({val: String(i + 1), lab: (i + 1) + '. ' + e})), (p.elements || S.lib.elements.map((e, i) => i + 1)).map(String))}</div>
        <div><h3>FDA six systems</h3>${checks('sys', S.lib.systems.map((e, i) => ({val: String(i + 1), lab: e})), (p.systems || [1, 2, 3, 4, 5, 6]).map(String))}</div></div>
      </details>
      <details><summary>Limit to checklist categories</summary><div id="nf-cats" style="margin-top:8px"></div></details>
      <div class="panel" style="background:var(--accent-soft);border-color:var(--accent)"><b id="nf-count">0</b> checklist items will be included. <span id="nf-split" class="muted"></span></div>
    </div>
    <div class="row" style="grid-column:1/-1;justify-content:flex-end"><a class="btn" href="#inspections">Cancel</a><button class="btn primary" type="submit">Create checklist and start</button></div>
  </form>`);
  const f = $('#nf');
  const cfg = () => ({version: +$('#nf-ver').value, paths: readChecks(f, 'paths', 1), areas: readChecks(f, 'areas', 1), acts: readChecks(f, 'acts', 1), risks: readChecks(f, 'risks'), elements: readChecks(f, 'els', 1), systems: readChecks(f, 'sys', 1), cats: readChecks(f, 'cats')});
  const drawCats = () => { const v = +$('#nf-ver').value; const cats = [...new Set(S.lib.items.filter(i => i.v === v).map(i => i.cat))]; $('#nf-cats').innerHTML = checks('cats', cats, []) + '<p class="muted" style="font-size:.8rem;margin:6px 0 0">None ticked means every category.</p>'; };
  const recount = () => { const c = cfg(); const its = selectItems(c); $('#nf-count').textContent = its.length; const r = {}; its.forEach(i => r[i.risk] = (r[i.risk] || 0) + 1); $('#nf-split').textContent = S.lib.risks.map(k => `${r[k] || 0} ${k}`).join(' · '); };
  drawCats(); recount();
  f.addEventListener('change', e => { if (e.target.id === 'nf-ver') drawCats(); recount(); });
  $('#nf-addsite').onclick = () => editSite(null, s => { viewNewInspection(Object.assign(collectNew(), {siteId: s.id})); });
  function collectNew() { const c = cfg(); return {ref: $('#nf-ref').value.trim(), siteId: $('#nf-site').value, dateFrom: $('#nf-from').value, dateTo: $('#nf-to').value, type: $('#nf-type').value, lead: $('#nf-lead').value, team: readChecks(f, 'team'), scope: $('#nf-scope').value, ...c}; }
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const n = collectNew();
    if (!n.siteId) { toast('Choose a manufacturing site first.'); return; }
    if (!n.lead) { toast('Add the lead inspector under Inspectors first.'); return; }
    if (S.index.some(x => x.ref === n.ref)) { toast('Reference ' + n.ref + ' is already used. Give this inspection its own number.'); return; }
    const its = selectItems(n);
    if (!its.length) { toast('No checklist items match this scope. Tick more product paths, areas or risk levels.'); return; }
    const site = S.reg.sites.find(s => s.id === n.siteId);
    const insp = {id: uid(), ref: n.ref, status: 'In progress', siteId: n.siteId, siteSnap: clone(site), dateFrom: n.dateFrom, dateTo: n.dateTo || n.dateFrom, type: n.type, lead: n.lead, team: [...new Set([n.lead, ...n.team])].filter(Boolean),
      version: n.version, versionName: L.ver(n.version).name, scopeCfg: {paths: n.paths, areas: n.areas, acts: n.acts, risks: n.risks, elements: n.elements, systems: n.systems, cats: n.cats}, scope: n.scope,
      items: its.map(it => { const r = L.ref(it.ref) || {}; return {id: it.id, code: it.code, cat: it.cat, q: it.q, act: it.act, risk: it.risk, sys: it.sys, el: it.el, ar: it.ar, ref: {c: r.c || '', t: r.t || '', vb: r.vb}}; }),
      resp: {}, extra: [], docs: [], interviews: [], samples: [], met: [], photos: [], report: {}, created: nowIso(), updated: nowIso()};
    if (pending.size) await flush();
    S.cur = insp; S.ph = new Map(); updateIndex(insp); markDirty('insp:' + insp.id, insp); await flush();
    location.hash = '#insp/' + insp.id;
  });
}

/* ---------- inspection workspace ---------- */
const TABS = [['checklist', 'Checklist'], ['deficiencies', 'Deficiencies'], ['coverage', 'Coverage'], ['evidence', 'Evidence log'], ['report', 'Report & close'], ['details', 'Details']];
async function viewInspection(id, tab) {
  const insp = await loadInsp(id);
  if (!insp) { setMain('<div class="panel empty">This inspection is not on this device. <a href="#inspections">Back to inspections</a></div>'); return; }
  const site = S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  setMain(`<div class="ihead" id="ihead"></div><div id="itab"></div>`);
  S.ui.tab = tab;
  drawHead(insp, site);
  ({checklist: tabChecklist, deficiencies: tabDeficiencies, coverage: tabCoverage, evidence: tabEvidence, report: tabReport, details: tabDetails}[tab] || tabChecklist)(insp);
}
function drawHead(insp, site) {
  site = site || S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const st = stats(insp), pct = v => st.total ? (100 * v / st.total) : 0;
  $('#ihead').innerHTML = `<div class="spread"><div style="min-width:0"><div class="muted mono">${esc(insp.ref)} · ${esc(insp.versionName)}</div><h1>${esc(site.name)}</h1><div class="muted">${esc(site.company)} · ${fmtDate(insp.dateFrom)}${insp.dateTo !== insp.dateFrom ? ' to ' + fmtDate(insp.dateTo) : ''} · ${esc(insp.type)}${insp.status === 'Closed' ? ' · <span class="pill ok">Closed</span>' : ''}</div></div>
    <div class="counts num"><span class="pill ok">${st.C} compliant</span><span class="pill Critical">${st.Critical} critical</span><span class="pill Major">${st.Major} major</span><span class="pill Other">${st.Other} other</span><span class="pill">${st.NA} N/A</span><span class="pill acc">${st.open} to do</span></div></div>
    <div class="prog" title="${st.total - st.open} of ${st.total} items answered"><i style="width:${pct(st.C)}%;background:var(--ok)"></i><i style="width:${pct(st.D - (insp.extra || []).length)}%;background:var(--crit)"></i><i style="width:${pct(st.NA)}%;background:var(--na)"></i></div>
    <nav class="tabs">${TABS.map(([k, l]) => `<a href="#insp/${insp.id}/${k}" class="${S.ui.tab === k ? 'on' : ''}">${l}${k === 'deficiencies' && st.D ? ` (${st.D})` : ''}</a>`).join('')}</nav>`;
}
function touch(insp) { markDirty('insp:' + insp.id); drawHead(insp); }
const locked = insp => insp.status === 'Closed';

/* checklist tab */
const PAGE = 40;
function tabChecklist(insp) {
  const f = S.ui.f && S.ui.f.id === insp.id ? S.ui.f : (S.ui.f = {id: insp.id, q: '', st: 'open', risk: '', el: '', sys: '', area: '', act: '', cat: '', mine: false, page: 0});
  const cats = [...new Set(insp.items.map(i => i.cat))];
  const opt = (v, l, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`;
  $('#itab').innerHTML = `${locked(insp) ? '<div class="banner">This inspection is closed. Reopen it from Report &amp; close to make changes.</div>' : ''}
  <div class="panel" style="display:grid;gap:8px;margin-top:12px">
    <div class="filters">
      <input type="search" id="f-q" placeholder="Search items, codes or references" value="${esc(f.q)}" aria-label="Search">
      <select id="f-st" aria-label="Status">${opt('', 'All statuses', f.st)}${opt('open', 'To do', f.st)}${opt('C', 'Compliant', f.st)}${opt('D', 'Deficiency', f.st)}${opt('NA', 'Not applicable', f.st)}${opt('notes', 'Has notes', f.st)}${opt('conflict', 'Merge conflicts', f.st)}</select>
      <select id="f-risk" aria-label="Risk">${opt('', 'All risk levels', f.risk)}${S.lib.risks.map(r => opt(r, r, f.risk)).join('')}</select>
      <select id="f-act" aria-label="Activity">${opt('', 'Docs and site tour', f.act)}${opt('1', 'Document review', f.act)}${opt('2', 'Site tour', f.act)}</select>
      <select id="f-area" aria-label="Area">${opt('', 'All areas', f.area)}${S.lib.areas.map((a, i) => opt(i + 1, a, f.area)).join('')}</select>
    </div>
    <div class="filters2">
      <select id="f-cat" aria-label="Category">${opt('', 'All categories', f.cat)}${cats.map(c => opt(c, c, f.cat)).join('')}</select>
      <select id="f-el" aria-label="GMP element">${opt('', 'All 17 GMP elements', f.el)}${S.lib.elements.map((e, i) => opt(i + 1, (i + 1) + '. ' + e, f.el)).join('')}</select>
      <select id="f-sys" aria-label="System">${opt('', 'All six systems', f.sys)}${S.lib.systems.map((e, i) => opt(i + 1, e, f.sys)).join('')}</select>
      <label class="chk" style="justify-self:start"><input type="checkbox" id="f-mine"${f.mine ? ' checked' : ''}>Assigned to me</label>
    </div>
  </div>
  <div id="cl" style="display:grid;gap:10px;margin-top:12px"></div>`;
  const read = () => { Object.assign(f, {q: $('#f-q').value.trim().toLowerCase(), st: $('#f-st').value, risk: $('#f-risk').value, act: $('#f-act').value, area: $('#f-area').value, cat: $('#f-cat').value, el: $('#f-el').value, sys: $('#f-sys').value, mine: $('#f-mine').checked, page: 0}); drawList(insp); };
  $$('#itab .filters select,#itab .filters2 select,#f-mine').forEach(x => x.addEventListener('change', read));
  let t; $('#f-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(read, 220); });
  drawList(insp);
}
function filtered(insp) {
  const f = S.ui.f;
  return insp.items.filter(it => {
    const r = insp.resp[it.id] || {};
    if (f.st === 'open' && r.s) return false;
    if (f.st && !['open', 'notes', 'conflict'].includes(f.st) && r.s !== f.st) return false;
    if (f.st === 'conflict' && !r.conflict) return false;
    if (f.st === 'notes' && !r.note) return false;
    if (f.risk && it.risk !== f.risk) return false;
    if (f.act && it.act !== +f.act) return false;
    if (f.area && it.ar.length && !it.ar.includes(+f.area)) return false;
    if (f.cat && it.cat !== f.cat) return false;
    if (f.el && !it.el.includes(+f.el)) return false;
    if (f.sys && it.sys !== +f.sys) return false;
    if (f.mine && (r.as || insp.lead) !== S.me) return false;
    if (f.q && !(it.q + ' ' + it.code + ' ' + it.ref.c + ' ' + (r.note || '')).toLowerCase().includes(f.q)) return false;
    return true;
  });
}
function drawList(insp) {
  const f = S.ui.f, list = filtered(insp), pages = Math.max(1, Math.ceil(list.length / PAGE));
  if (f.page >= pages) f.page = pages - 1;
  const slice = list.slice(f.page * PAGE, f.page * PAGE + PAGE);
  let lastCat = null, html = '';
  for (const it of slice) { if (it.cat !== lastCat) { html += `<div class="grp">${esc(it.cat)}</div>`; lastCat = it.cat; } html += cardHtml(insp, it); }
  const pager = pages > 1 ? `<div class="pager"><button class="btn sm" data-pg="-1" type="button"${f.page ? '' : ' disabled'}>Previous</button><span class="muted num">Page ${f.page + 1} of ${pages} · ${list.length} items</span><button class="btn sm" data-pg="1" type="button"${f.page < pages - 1 ? '' : ' disabled'}>Next</button></div>` : `<div class="muted" style="font-size:.82rem">${list.length} item${list.length === 1 ? '' : 's'} shown</div>`;
  $('#cl').innerHTML = pager + (html || `<div class="panel empty">${f.st === 'open' ? 'Every item in this view has been answered. Change the status filter to review them.' : 'No items match these filters.'}</div>`) + (pages > 1 ? pager : '');
  $$('#cl [data-pg]').forEach(b => b.onclick = () => { f.page += +b.dataset.pg; drawList(insp); $('#cl').scrollIntoView(); });
}
function cardHtml(insp, it) {
  const r = insp.resp[it.id] || {}, lk = locked(insp);
  const cls = r.cls || suggestedClass(it.risk);
  const photos = (insp.photos || []).filter(p => p.item === it.id);
  const docs = insp.docs.filter(d => d.item === it.id);
  const team = insp.team.map(id => ({id, n: inspName(id)})).filter(x => x.n);
  const open = r.s === 'D' || r.note || photos.length || docs.length;
  return `<article class="card s-${esc(r.s || '')}" data-item="${esc(it.id)}">
    <div class="meta"><span class="mono" style="color:var(--ink)">${esc(it.code)}</span><span class="pill ${esc(it.risk)}">${esc(it.risk)}</span><span>${L.act(it.act)}</span><span>· ${esc(L.sys(it.sys))}</span><span>· Element ${it.el.join(', ') || '-'}</span>${r.by ? `<span>· ${esc(inspName(r.by) || 'answered')} ${r.ts ? new Date(r.ts).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) : ''}</span>` : ''}</div>
    ${r.conflict ? `<div class="banner" style="font-size:.84rem">Conflict from merging: ${esc(inspName(r.conflict.by) || 'another inspector')} answered <b>${esc({C: 'Compliant', D: 'Deficiency', NA: 'N/A'}[r.conflict.s] || r.conflict.s)}</b>${r.conflict.def ? ': ' + esc(r.conflict.def) : ''}. Confirm the right answer below${lk ? '' : ' or <button class="btn sm" type="button" data-keep>Keep current answer</button>'}.</div>` : ''}
    <div class="q">${esc(it.q)}</div>
    <details class="cite-d"><summary>${esc(it.ref.c || 'No reference')}${it.ref.vb === 0 ? ' · paraphrase, verify against the source' : ''}</summary><div class="cite" style="margin-top:6px">${esc(it.ref.t || '')}</div></details>
    <div class="row">
      <div class="seg" role="group" aria-label="Result">${[['C', 'Compliant'], ['D', 'Deficiency'], ['NA', 'N/A']].map(([k, l]) => `<button type="button" data-s="${k}" class="${k}${r.s === k ? ' on' : ''}"${lk ? ' disabled' : ''}>${l}</button>`).join('')}</div>
      ${r.s ? `<button class="btn sm" type="button" data-s=""${lk ? ' disabled' : ''}>Clear</button>` : ''}
      ${team.length > 1 ? `<select data-as aria-label="Assigned inspector" style="width:auto;padding:4px 8px;font-size:.82rem"${lk ? ' disabled' : ''}>${team.map(x => `<option value="${x.id}"${(r.as || insp.lead) === x.id ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select>` : ''}
    </div>
    ${r.s === 'D' ? `<div class="defbox">
      <div class="row"><span style="font-size:.8rem;font-weight:600">Classification</span><div class="seg">${['Critical', 'Major', 'Other'].map(k => `<button type="button" data-cls="${k}" class="cls-${k}${cls === k ? ' on' : ''}"${lk ? ' disabled' : ''}>${k}</button>`).join('')}</div>
      <label class="chk"><input type="checkbox" data-rep${r.rep ? ' checked' : ''}${lk ? ' disabled' : ''}>Repeat from last inspection</label>${cls !== suggestedClass(it.risk) ? `<span class="muted" style="font-size:.78rem">Item risk is ${it.risk}; justify the change in the statement.</span>` : ''}</div>
      ${RED ? redFields(r, lk) : `<label class="f">Deficiency statement (as it will appear in the report)<textarea data-def rows="3" placeholder="State what was observed, with evidence (document number, room, batch)."${lk ? ' disabled' : ''}>${esc(r.def || '')}</textarea></label>`}
    </div>` : ''}
    <details${open ? ' open' : ''}><summary>Notes, photos and documents${photos.length || docs.length ? ` (${photos.length} photo${photos.length === 1 ? '' : 's'}, ${docs.length} doc${docs.length === 1 ? '' : 's'})` : ''}</summary>
      <div style="display:grid;gap:8px;margin-top:8px">
        <label class="f">Inspector notes (internal)<textarea data-note rows="2"${lk ? ' disabled' : ''}>${esc(r.note || '')}</textarea></label>
        <div class="thumbs">${photos.map(p => `<div class="thumb"><img src="${phSrc(p.id)}" alt="${esc(p.cap || 'Photo')}" data-view="${esc(p.id)}"><button type="button" data-delphoto="${esc(p.id)}" aria-label="Remove photo"${lk ? ' disabled' : ''}>x</button><small>${esc(p.cap || '')}</small></div>`).join('')}</div>
        ${docs.length ? `<div style="font-size:.84rem">${docs.map(d => `<div>Document reviewed: <b>${esc(d.name)}</b> ${esc(d.no || '')} ${d.date ? '(' + fmtDate(d.date) + ')' : ''}</div>`).join('')}</div>` : ''}
        <div class="row">${lk ? '' : `<label class="btn sm">Add photo<input type="file" accept="image/*" capture="environment" data-photo hidden multiple></label><button class="btn sm" type="button" data-adddoc>Log a document reviewed</button>`}</div>
      </div>
    </details>
  </article>`;
}
function redFields(r, lk, idp) {
  const ta = (k, lab, ph, rows) => `<label class="f"><span><b class="redk">${k === 'req' ? 'R' : k === 'ev' ? 'E' : 'D'}</b> ${lab}</span><textarea ${idp ? `id="${idp}${k}"` : `data-${k}`} rows="${rows}" placeholder="${esc(ph)}"${lk ? ' disabled' : ''}>${esc(r[k] || '')}</textarea></label>`;
  return `<div class="red" style="display:grid;gap:8px">
    ${ta('req', 'Requirement: what the guideline requires (filled from the item reference; shorten or edit it)', 'Clause and requirement, e.g. WHO TRS 1025 Annex 7, 12.36: storage areas should be temperature mapped.', 3)}
    ${ta('ev', 'Evidence: what was seen or reviewed (document and number, batch, location, date, person)', 'e.g. Cold room 2 temperature log 1 to 15 Nov 2025 had no readings for 8 and 9 Nov; data logger SN 1234 last calibrated March 2023.', 3)}
    ${ta('def', 'Deficiency: the gap, as it will appear in the report', 'e.g. The temperature of cold room 2 was not monitored continuously, and the monitoring device was not calibrated.', 2)}
  </div>`;
}
function redrawCard(insp, id) {
  const el = $(`[data-item="${CSS.escape(id)}"]`); if (!el) return;
  const it = insp.items.find(x => x.id === id);
  const tmp = document.createElement('div'); tmp.innerHTML = cardHtml(insp, it); el.replaceWith(tmp.firstElementChild);
}
function tomb(insp, id) { (insp.del = insp.del || []).push(id); }
function respOf(insp, id) { return insp.resp[id] || (insp.resp[id] = {}); }
function stamp(r) { r.by = S.me || r.by || ''; r.ts = nowIso(); delete r.conflict; }
document.addEventListener('click', e => {
  const card = e.target.closest('[data-item]'); if (!card || !S.cur) return;
  const insp = S.cur, id = card.dataset.item, it = insp.items.find(x => x.id === id);
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.s !== undefined) {
    const r = respOf(insp, id);
    r.s = b.dataset.s === r.s ? '' : b.dataset.s;
    if (r.s === 'D' && !r.cls) r.cls = suggestedClass(it.risk);
    if (r.s === 'D' && RED && !r.req) r.req = reqDefault(it.ref);
    stamp(r); touch(insp); redrawCard(insp, id);
    if (r.s === 'D') { const t = $(`[data-item="${CSS.escape(id)}"] [data-${RED ? 'ev' : 'def'}]`); if (t) t.focus(); }
  } else if (b.dataset.cls) { const r = respOf(insp, id); r.cls = b.dataset.cls; stamp(r); touch(insp); redrawCard(insp, id); }
  else if (b.dataset.delphoto) { armed(b, () => { const pid = b.dataset.delphoto; insp.photos = insp.photos.filter(p => p.id !== pid); tomb(insp, pid); S.ph.delete(pid); KV.del('ph:' + pid); touch(insp); redrawCard(insp, id); }); }
  else if (b.dataset.adddoc !== undefined) docDrawer(insp, id);
  else if (b.dataset.keep !== undefined) { const r = respOf(insp, id); delete r.conflict; touch(insp); redrawCard(insp, id); }
});
document.addEventListener('change', async e => {
  const card = e.target.closest('[data-item]'); if (!card || !S.cur) return;
  const insp = S.cur, id = card.dataset.item, t = e.target;
  if (t.matches(TXTSEL)) { const r = respOf(insp, id); r[txtKey(t)] = t.value; stamp(r); touch(insp); }
  else if (t.matches('[data-rep]')) { respOf(insp, id).rep = t.checked; touch(insp); }
  else if (t.matches('[data-as]')) { respOf(insp, id).as = t.value; touch(insp); }
  else if (t.matches('[data-photo]')) { await addPhotos(insp, id, t.files); redrawCard(insp, id); }
});
document.addEventListener('input', e => {
  const card = e.target.closest('[data-item]'); if (!card || !S.cur) return;
  const t = e.target; if (!t.matches(TXTSEL)) return;
  const r = respOf(S.cur, card.dataset.item); r[txtKey(t)] = t.value; markDirty('insp:' + S.cur.id);
});
document.addEventListener('click', e => { const im = e.target.closest('img[data-view]'); if (!im || !S.cur) return; const p = S.cur.photos.find(x => x.id === im.dataset.view); if (!p) return;
  openDrawer(`<div class="spread"><h2>Photo</h2><button class="btn sm" type="button" data-close>Close</button></div><img src="${phSrc(p.id)}" alt="" style="width:100%;border-radius:6px"><label class="f">Caption<input type="text" id="pcap" value="${esc(p.cap || '')}"${locked(S.cur) ? ' disabled' : ''}></label><div class="muted" style="font-size:.8rem">Taken ${new Date(p.ts).toLocaleString()} by ${esc(inspName(p.by) || 'unknown')}</div>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    d.querySelector('#pcap').onchange = ev => { if (locked(S.cur)) return; p.cap = ev.target.value; p.ts = nowIso(); markDirty('insp:' + S.cur.id); if (p.item) redrawCard(S.cur, p.item); };
  }); });
async function shrink(file) {
  const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const s = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.78);
}
async function addPhotos(insp, itemId, files) {
  for (const f of files) {
    try { const data = await shrink(f), id = uid(); await KV.set('ph:' + id, data); S.ph.set(id, data); insp.photos.push({id, item: itemId, cap: f.name.replace(/\.[^.]+$/, ''), ts: nowIso(), by: S.me}); }
    catch (e) { toast('Could not read ' + f.name + '. Use a JPEG or PNG image.'); }
  }
  touch(insp);
}
function docDrawer(insp, itemId) {
  const it = insp.items.find(x => x.id === itemId);
  openDrawer(`<h2>Log a document reviewed</h2>${it ? `<p class="muted" style="margin:0">For ${esc(it.code)}: ${esc(it.q)}</p>` : ''}
  <form id="docf" style="display:grid;gap:10px"><label class="f">Document title<input type="text" id="d-name" required placeholder="e.g. Media fill validation report, line 2"></label>
  <div class="grid3"><label class="f">Document number / version<input type="text" id="d-no"></label><label class="f">Date<input type="date" id="d-date"></label></div>
  <div class="row"><button class="btn primary" type="submit">Add document</button><button class="btn" type="button" data-close>Cancel</button></div></form>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    d.querySelector('#docf').onsubmit = e => { e.preventDefault(); insp.docs.push({id: uid(), item: itemId || '', name: $('#d-name').value.trim(), no: $('#d-no').value.trim(), date: $('#d-date').value, by: S.me, ts: nowIso()}); touch(insp); closeDrawer(); if (itemId) redrawCard(insp, itemId); else tabEvidence(insp); };
  });
}

/* deficiencies tab */
function defList(insp) {
  const out = [];
  for (const it of insp.items) { const r = insp.resp[it.id]; if (r && r.s === 'D') out.push({key: it.id, item: it, cls: r.cls || suggestedClass(it.risk), def: r.def || '', req: r.req || '', ev: r.ev || '', rep: r.rep, ref: it.ref.c, el: it.el, sys: it.sys, code: it.code, q: it.q, cat: it.cat}); }
  for (const x of insp.extra || []) out.push({key: x.id, extra: x, cls: x.cls, def: x.def, req: x.req || '', ev: x.ev || '', rep: x.rep, ref: x.ref, el: x.el || [], sys: x.sys, code: 'Additional', q: '', cat: x.area || ''});
  const ord = {Critical: 0, Major: 1, Other: 2};
  out.sort((a, b) => ord[a.cls] - ord[b.cls] || (a.el[0] || 99) - (b.el[0] || 99));
  let n = 0; out.forEach(d => d.no = ++n);
  if (RED) { // numbered as in GSDP reports: class (1 critical, 2 major, 3 minor) . element group . item
    const ci = {Critical: 1, Major: 2, Other: 3}; let lc, lg, g = 0, k = 0;
    out.forEach(d => { if (d.cls !== lc) { lc = d.cls; lg = undefined; g = 0; } const gk = d.el[0] || 0; if (gk !== lg) { lg = gk; g++; k = 0; } d.grp = `${ci[d.cls]}.${g}`; d.no = `${d.grp}.${++k}`; });
  }
  return out;
}
function tabDeficiencies(insp) {
  const list = defList(insp), lk = locked(insp);
  const dc = S.lib.defClasses || [];
  $('#itab').innerHTML = `<div style="display:grid;gap:12px;margin-top:12px">
  <div class="spread"><p class="muted" style="margin:0;max-width:70ch">Every item marked Deficiency, plus any additional observations not covered by a checklist item. Numbering follows classification, then GMP element, as in the report.</p>
  ${lk ? '' : '<button class="btn primary" type="button" id="addx">Add an observation not in the checklist</button>'}</div>
  ${list.length ? '' : '<div class="panel empty">No deficiencies recorded yet.</div>'}
  ${['Critical', 'Major', 'Other'].map(c => { const g = list.filter(d => d.cls === c); return g.length ? `<div class="panel"><h2><span class="pill ${c}">${c}</span> ${g.length} deficienc${g.length === 1 ? 'y' : 'ies'}</h2><div style="display:grid;gap:10px">${g.map(d => `
    <div style="display:grid;gap:4px;border-top:1px solid var(--line);padding-top:10px">
      <div class="meta muted" style="font-size:.78rem;display:flex;gap:8px;flex-wrap:wrap"><b class="num" style="color:var(--ink)">${d.no}.</b><span class="mono">${esc(d.code)}</span><span>${esc(d.ref || '')}</span><span>Element ${d.el.join(', ') || '-'}</span><span>${esc(d.sys ? L.sys(d.sys) : '')}</span>${d.rep ? '<span class="pill Major">Repeat</span>' : ''}</div>
      ${d.q ? `<div class="muted" style="font-size:.85rem">${esc(d.q)}</div>` : ''}
      ${RED ? redView(d) : `<div>${d.def ? esc(d.def) : '<span style="color:var(--crit)">No deficiency statement written yet.</span>'}</div>`}
      <div class="row">${d.extra ? `<button class="btn sm" type="button" data-editx="${d.key}"${lk ? ' disabled' : ''}>Edit</button>` : `<a class="btn sm" href="#insp/${insp.id}/checklist" data-jump="${d.key}">Open in checklist</a>`}</div>
    </div>`).join('')}</div></div>` : ''; }).join('')}
  ${dc.length ? `<details class="panel"><summary>Classification guidance (PIC/S PI 040-1)</summary><div style="display:grid;gap:6px;margin-top:8px;font-size:.86rem">${dc.map(r => `<div><b>${esc(r[0])}:</b> ${esc(r[1])}</div>`).join('')}</div></details>` : ''}
  </div>`;
  const ax = $('#addx'); if (ax) ax.onclick = () => extraDrawer(insp, null);
  $$('[data-editx]').forEach(b => b.onclick = () => extraDrawer(insp, insp.extra.find(x => x.id === b.dataset.editx)));
  $$('[data-jump]').forEach(a => a.onclick = () => { const it = insp.items.find(x => x.id === a.dataset.jump); S.ui.f = {id: insp.id, q: it.code.toLowerCase(), st: '', risk: '', el: '', sys: '', area: '', act: '', cat: '', mine: false, page: 0}; });
}
function redView(d) {
  const miss = t => `<span style="color:var(--crit)">${t}</span>`, br = s => esc(s).replace(/\n/g, '<br>');
  return `<div style="display:grid;gap:3px;font-size:.9rem"><div><b class="redk">R</b> ${d.req ? br(d.req) : miss('No requirement written yet.')}</div><div><b class="redk">E</b> ${d.ev ? br(d.ev) : miss('No evidence recorded yet.')}</div><div><b class="redk">D</b> ${d.def ? br(d.def) : miss('No deficiency statement written yet.')}</div></div>`;
}
function extraDrawer(insp, x) {
  const isNew = !x; x = x || {id: uid(), cls: 'Major', def: '', ref: '', el: [], sys: 5, area: '', rep: false};
  openDrawer(`<h2>${isNew ? 'Add an observation' : 'Edit observation'}</h2>
  <form id="xf" style="display:grid;gap:10px">
    ${RED ? redFields(x, false, 'x-').replace('id="x-def"', 'id="x-def" required') : `<label class="f">Deficiency statement<textarea id="x-def" rows="4" required>${esc(x.def)}</textarea></label>`}
    <label class="f">Classification<select id="x-cls">${['Critical', 'Major', 'Other'].map(c => `<option${c === x.cls ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="f">Guideline reference<input type="text" id="x-ref" value="${esc(x.ref)}" placeholder="e.g. WHO TRS 1044, Annex 2, 8.12"></label>
    <label class="f">Area or location<input type="text" id="x-area" value="${esc(x.area)}"></label>
    <label class="f">FDA system<select id="x-sys">${S.lib.systems.map((s, i) => `<option value="${i + 1}"${x.sys === i + 1 ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
    <div><div class="muted" style="font-size:.8rem;font-weight:500">GMP elements</div>${checks('xel', S.lib.elements.map((e, i) => ({val: String(i + 1), lab: (i + 1) + '. ' + e})), x.el.map(String))}</div>
    <label class="chk" style="justify-self:start"><input type="checkbox" id="x-rep"${x.rep ? ' checked' : ''}>Repeat from last inspection</label>
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-close>Cancel</button>${isNew ? '' : '<button class="btn danger" type="button" id="x-del">Delete</button>'}</div>
  </form>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const del = d.querySelector('#x-del'); if (del) del.onclick = () => armed(del, () => { insp.extra = insp.extra.filter(y => y.id !== x.id); tomb(insp, x.id); touch(insp); closeDrawer(); tabDeficiencies(insp); });
    d.querySelector('#xf').onsubmit = e => { e.preventDefault();
      Object.assign(x, RED ? {req: $('#x-req').value.trim(), ev: $('#x-ev').value.trim()} : {}, {def: $('#x-def').value.trim(), cls: $('#x-cls').value, ref: $('#x-ref').value.trim(), area: $('#x-area').value.trim(), sys: +$('#x-sys').value, el: readChecks(d, 'xel', 1), rep: $('#x-rep').checked, by: S.me, ts: nowIso()});
      if (isNew) insp.extra.push(x); touch(insp); closeDrawer(); tabDeficiencies(insp); };
  });
}

/* coverage tab */
function coverageRows(insp, keyFn, labels) {
  const rows = labels.map((l, i) => ({id: i + 1, l, n: 0, C: 0, D: 0, NA: 0, crit: 0, maj: 0, oth: 0}));
  for (const it of insp.items) {
    const r = insp.resp[it.id] || {};
    for (const k of keyFn(it)) { const row = rows[k - 1]; if (!row) continue; row.n++; if (r.s === 'C') row.C++; else if (r.s === 'NA') row.NA++; else if (r.s === 'D') { row.D++; const c = r.cls || suggestedClass(it.risk); row[c === 'Critical' ? 'crit' : c === 'Major' ? 'maj' : 'oth']++; } }
  }
  return rows;
}
function covTable(title, rows) {
  return `<div class="panel"><h2>${title}</h2><div class="tbl"><table><tr><th></th><th class="n">Items</th><th class="n">Done</th><th style="min-width:120px">Progress</th><th class="n">Crit.</th><th class="n">Major</th><th class="n">Other</th><th class="n">N/A</th></tr>
  ${rows.map(r => { const done = r.C + r.D + r.NA, p = x => r.n ? 100 * x / r.n : 0; return `<tr${r.n ? '' : ' class="muted"'}><td>${esc(r.l)}</td><td class="n">${r.n}</td><td class="n">${r.n ? Math.round(p(done)) + '%' : '-'}</td><td><div class="prog"><i style="width:${p(r.C)}%;background:var(--ok)"></i><i style="width:${p(r.D)}%;background:var(--crit)"></i><i style="width:${p(r.NA)}%;background:var(--na)"></i></div></td><td class="n">${r.crit || ''}</td><td class="n">${r.maj || ''}</td><td class="n">${r.oth || ''}</td><td class="n">${r.NA || ''}</td></tr>`; }).join('')}
  </table></div></div>`;
}
function tabCoverage(insp) {
  $('#itab').innerHTML = `<div style="display:grid;gap:14px;margin-top:12px">
  ${covTable('17 essential GMP elements (WHO TRS 986 Annex 2)', coverageRows(insp, it => it.el, S.lib.elements.map((e, i) => (i + 1) + '. ' + e)))}
  ${covTable('FDA six-system model', coverageRows(insp, it => [it.sys], S.lib.systems))}
  ${covTable('Inspected areas', coverageRows(insp, it => it.ar, S.lib.areas))}
  ${covTable('Risk level of items', coverageRows(insp, it => [S.lib.risks.indexOf(it.risk) + 1], S.lib.risks))}
  </div>`;
}

/* evidence tab */
function tabEvidence(insp) {
  const lk = locked(insp);
  const tbl = (key, cols, title, hint) => `<div class="panel"><div class="spread"><h2>${title}</h2>${lk ? '' : `<button class="btn sm" type="button" data-addrow="${key}">Add row</button>`}</div><p class="muted" style="margin:4px 0 8px;font-size:.84rem">${hint}</p>
    ${insp[key].length ? `<div class="tbl"><table><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr>${insp[key].map(row => `<tr data-row="${key}:${row.id}">${cols.map(c => `<td><input type="${c[2] || 'text'}" data-k="${c[0]}" value="${esc(row[c[0]] || '')}" aria-label="${c[1]}"${lk ? ' disabled' : ''}></td>`).join('')}<td>${lk ? '' : `<button class="btn sm danger" type="button" data-delrow>Remove</button>`}</td></tr>`).join('')}</table></div>` : '<div class="muted" style="font-size:.86rem">Nothing logged yet.</div>'}</div>`;
  $('#itab').innerHTML = `<div style="display:grid;gap:14px;margin-top:12px">
    ${tbl('met', [['name', 'Name'], ['position', 'Position'], ['when', 'Meeting']], 'Persons met', 'Key personnel at the opening and closing meetings and during the inspection.')}
    ${tbl('docs', [['name', 'Document'], ['no', 'Number / version'], ['date', 'Date', 'date']], 'Documents reviewed', 'Documents logged from checklist items appear here too.')}
    ${tbl('interviews', [['name', 'Person interviewed'], ['position', 'Position'], ['topic', 'Topic']], 'Interviews', 'Operators, analysts and managers interviewed, with the topic.')}
    ${tbl('samples', [['product', 'Product / material'], ['batch', 'Batch number'], ['qty', 'Quantity'], ['purpose', 'Purpose']], 'Samples collected', 'Samples taken for official testing.')}
    <div class="panel"><h2>All photos (${insp.photos.length})</h2>${insp.photos.length ? `<div class="thumbs">${insp.photos.map(p => `<div class="thumb"><img src="${phSrc(p.id)}" alt="${esc(p.cap)}" data-view="${esc(p.id)}"><small>${esc((insp.items.find(i => i.id === p.item) || {}).code || 'General')}: ${esc(p.cap)}</small></div>`).join('')}</div>` : '<div class="muted" style="font-size:.86rem">Photos added to checklist items appear here.</div>'}
    ${lk ? '' : '<div class="row" style="margin-top:8px"><label class="btn sm">Add a general photo<input type="file" accept="image/*" capture="environment" id="genphoto" hidden multiple></label></div>'}</div>
  </div>`;
  $$('[data-addrow]').forEach(b => b.onclick = () => { insp[b.dataset.addrow].push({id: uid(), by: S.me, ts: nowIso()}); touch(insp); tabEvidence(insp); const rows = $$(`[data-row^="${b.dataset.addrow}:"]`); const last = rows[rows.length - 1]; if (last) last.querySelector('input').focus(); });
  $$('#itab [data-row] input').forEach(i => i.addEventListener('change', () => { const [k, id] = i.closest('[data-row]').dataset.row.split(':'); const row = insp[k].find(r => r.id === id); row[i.dataset.k] = i.value; touch(insp); }));
  $$('#itab [data-delrow]').forEach(b => b.onclick = () => armed(b, () => { const [k, id] = b.closest('[data-row]').dataset.row.split(':'); insp[k] = insp[k].filter(r => r.id !== id); tomb(insp, id); touch(insp); tabEvidence(insp); }));
  const gp = $('#genphoto'); if (gp) gp.onchange = async () => { await addPhotos(insp, '', gp.files); tabEvidence(insp); };
}

/* details tab */
function tabDetails(insp) {
  const lk = locked(insp), cfg = insp.scopeCfg;
  const insps = S.reg.inspectors;
  $('#itab').innerHTML = `<form id="detf" class="grid2" style="margin-top:12px">
   <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Inspection details</h2>
    <label class="f">Reference number<input type="text" id="dt-ref" value="${esc(insp.ref)}"></label>
    <div class="grid3"><label class="f">From<input type="date" id="dt-from" value="${insp.dateFrom}"></label><label class="f">To<input type="date" id="dt-to" value="${insp.dateTo}"></label></div>
    <label class="f">Inspection type<input type="text" id="dt-type" value="${esc(insp.type)}"></label>
    <label class="f">Lead inspector<select id="dt-lead">${insps.map(i => `<option value="${i.id}"${i.id === insp.lead ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select></label>
    <div><div class="muted" style="font-size:.8rem;font-weight:500;margin-bottom:4px">Team</div>${checks('dteam', insps.map(i => ({val: i.id, lab: i.name})), insp.team)}</div>
    <label class="f">Products / blocks / lines in scope<textarea id="dt-scope">${esc(insp.scope)}</textarea></label>
   </div>
   <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Checklist scope</h2>
    <div style="font-size:.88rem;display:grid;gap:6px">
      <div><b>Guideline set:</b> ${esc(insp.versionName)}</div>
      <div><b>Product paths:</b> ${cfg.paths.map(p => esc(pathLabel(L.path(p)))).join('; ')}</div>
      <div><b>Areas:</b> ${cfg.areas.map(a => esc(L.area(a))).join(', ')}</div>
      <div><b>Activities:</b> ${cfg.acts.map(L.act).join(', ')}</div>
      <div><b>Risk levels:</b> ${cfg.risks.join(', ')}</div>
      <div><b>Items:</b> ${insp.items.length}</div>
    </div>
    <p class="muted" style="font-size:.84rem;margin:0">To widen the scope, add the items the new settings would bring in. Answers already given are kept.</p>
    <div class="row"><button class="btn" type="button" id="widen"${lk ? ' disabled' : ''}>Add items for more product paths or areas</button></div>
   </div>
   <div class="row" style="grid-column:1/-1;justify-content:space-between"><button class="btn danger" type="button" id="delinsp">Delete this inspection from this device</button><button class="btn primary" type="submit"${lk ? ' disabled' : ''}>Save details</button></div>
  </form>`;
  $('#detf').onsubmit = e => { e.preventDefault(); Object.assign(insp, {ref: $('#dt-ref').value.trim(), dateFrom: $('#dt-from').value, dateTo: $('#dt-to').value || $('#dt-from').value, type: $('#dt-type').value, lead: $('#dt-lead').value, team: [...new Set([$('#dt-lead').value, ...readChecks($('#detf'), 'dteam')])], scope: $('#dt-scope').value}); touch(insp); toast('Details saved'); };
  $('#delinsp').onclick = e => armed(e.target, async () => { pending.delete('insp:' + insp.id); for (const p of insp.photos || []) await KV.del('ph:' + p.id); await KV.del('insp:' + insp.id); S.index = S.index.filter(x => x.id !== insp.id); await KV.set('index', S.index); S.cur = null; location.hash = '#inspections'; toast('Inspection deleted from this device'); });
  $('#widen').onclick = () => {
    openDrawer(`<h2>Add items to this checklist</h2><form id="wf" style="display:grid;gap:10px">
      <div><h3>Product paths</h3>${checks('paths', S.lib.paths.map(x => ({val: String(x.id), lab: pathLabel(x)})), cfg.paths.map(String))}</div>
      <div><h3>Areas</h3>${checks('areas', S.lib.areas.map((a, i) => ({val: String(i + 1), lab: a})), cfg.areas.map(String))}</div>
      <div><h3>Activities</h3>${checks('acts', [{val: '1', lab: 'Document review'}, {val: '2', lab: 'Site tour'}], cfg.acts.map(String))}</div>
      <div><h3>Risk levels</h3>${checks('risks', S.lib.risks, cfg.risks)}</div>
      <div class="row"><button class="btn primary" type="submit">Add matching items</button><button class="btn" type="button" data-close>Cancel</button></div></form>`, d => {
      d.querySelector('[data-close]').onclick = closeDrawer;
      d.querySelector('#wf').onsubmit = e => { e.preventDefault();
        const c = Object.assign({}, cfg, {version: insp.version, paths: readChecks(d, 'paths', 1), areas: readChecks(d, 'areas', 1), acts: readChecks(d, 'acts', 1), risks: readChecks(d, 'risks')});
        const have = new Set(insp.items.map(i => i.id)); let n = 0;
        for (const it of selectItems(c)) if (!have.has(it.id)) { const r = L.ref(it.ref) || {}; insp.items.push({id: it.id, code: it.code, cat: it.cat, q: it.q, act: it.act, risk: it.risk, sys: it.sys, el: it.el, ar: it.ar, ref: {c: r.c || '', t: r.t || '', vb: r.vb}}); n++; }
        insp.scopeCfg = {paths: c.paths, areas: c.areas, acts: c.acts, risks: c.risks, elements: c.elements, systems: c.systems, cats: c.cats};
        const order = new Map(S.lib.items.map((x, i) => [x.id, i])); insp.items.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9));
        touch(insp); closeDrawer(); tabDetails(insp); toast(n + ' items added'); };
    });
  };
}

/* report tab */
const COMPLIANCE = ['Operating at an acceptable level of compliance with GMP', 'Acceptable level of compliance, subject to satisfactory CAPA', 'Not operating at an acceptable level of compliance with GMP', 'Decision deferred pending CAPA review'];
function tabReport(insp) {
  const R = insp.report || (insp.report = {}), lk = locked(insp), st = stats(insp);
  const ta = (k, l, ph) => `<label class="f">${l}<textarea data-r="${k}" rows="3" placeholder="${esc(ph || '')}"${lk ? ' disabled' : ''}>${esc(R[k] || '')}</textarea></label>`;
  const noStmt = defList(insp).filter(d => !d.def).length, noEv = RED ? defList(insp).filter(d => !d.ev).length : 0;
  const G = RSTYLE === 'gsdp', cats = [...new Set(insp.items.map(i => i.cat))];
  $('#itab').innerHTML = `<div class="grid2" style="margin-top:12px">
   <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Report content</h2>
    ${G ? ta('activities', 'Brief description of the inspection activities undertaken', 'e.g. Visited receiving, storage and dispatch areas; reviewed temperature monitoring, security, status labelling, quarantine and the server room.') + ta('general', 'General information about the site', 'e.g. Started operation in 2019; 324 customers and 49 suppliers; rented building of about 4,500 sq ft on three floors; about 3,200 products; 2 refrigerators.') : ''}
    ${ta('past', 'Summary of previous inspection', 'Date, outcome and key deficiencies of the last inspection')}
    ${ta('changes', 'Major changes since the previous inspection')}
    ${ta('recalls', 'Recalls and complaints in the last two years')}
    ${ta('outscope', 'Areas or activities not inspected')}
    ${ta('limits', 'Limitations of this inspection')}
    ${ta('summary', G ? 'Overall summary (optional, shown before the area summaries)' : 'Summary of inspection findings', 'Brief narrative of what was inspected and the main findings')}
    ${G ? `<h3>Part 2: findings and comments by area</h3><p class="muted" style="margin:0;font-size:.8rem">One short narrative per area, as in the report's Part 2. Leave an area empty to leave it out.</p>${lk ? '' : '<div class="row"><button class="btn sm" type="button" id="o-draft">Draft empty areas from the recorded evidence</button></div>'}${cats.map(c => ta('sum:' + c, c, '')).join('')}` : ''}
    <label class="f">Compliance conclusion<select data-r="compliance"${lk ? ' disabled' : ''}><option value="">Not decided</option>${COMPLIANCE.map(c => `<option${R.compliance === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    ${ta('conclusion', 'Inspectors\' conclusion')}
    <h3>Recommendation for the next inspection</h3>
    <div class="grid3"><label class="f">Suggested date or interval<input type="text" data-r="nextWhen" value="${esc(R.nextWhen || '')}"${lk ? ' disabled' : ''}></label><label class="f">Duration (days)<input type="text" data-r="nextDays" value="${esc(R.nextDays || '')}"${lk ? ' disabled' : ''}></label><label class="f">Number of inspectors<input type="text" data-r="nextNo" value="${esc(R.nextNo || '')}"${lk ? ' disabled' : ''}></label></div>
    ${ta('nextFocus', 'Focus areas and competence needed')}
   </div>
   <div style="display:grid;gap:14px;align-content:start">
    <div class="panel" style="display:grid;gap:10px"><h2>Outputs</h2>
      <div class="counts num"><span class="pill Critical">${st.Critical} critical</span><span class="pill Major">${st.Major} major</span><span class="pill Other">${st.Other} other</span><span class="pill acc">${st.open} items not answered</span></div>
      ${noEv ? `<div class="banner">${noEv} deficienc${noEv === 1 ? 'y has' : 'ies have'} no evidence recorded yet.</div>` : ''}
      ${noStmt ? `<div class="banner">${noStmt} deficienc${noStmt === 1 ? 'y has' : 'ies have'} no statement yet. The report will show the checklist question instead.</div>` : ''}
      <button class="btn primary" type="button" id="o-word">Inspection report (Word)</button>
      <button class="btn" type="button" id="o-capa">Deficiency list for the company's CAPA (Excel)</button>
      <button class="btn" type="button" id="o-xlsx">Full checklist with results (Excel)</button>
      <button class="btn" type="button" id="o-print">Print or save report as PDF</button>
      <button class="btn" type="button" id="o-share">Inspection file for a team member</button>
      <p class="muted" style="font-size:.8rem;margin:0">The Word report includes all photos as an annex. Files go to your browser's Downloads folder.</p>
    </div>
    <div class="panel" style="display:grid;gap:8px"><h2>${lk ? 'Inspection closed' : 'Close the inspection'}</h2>
      <p class="muted" style="margin:0;font-size:.86rem">${lk ? 'Closed on ' + new Date(insp.closedAt).toLocaleString() + '. Answers are locked.' : 'Closing locks answers so the report matches the record. You can reopen it.'}</p>
      <div class="row"><button class="btn${lk ? '' : ' primary'}" type="button" id="o-close">${lk ? 'Reopen inspection' : 'Close inspection'}</button></div>
    </div>
   </div></div>`;
  $$('#itab [data-r]').forEach(x => x.addEventListener('change', () => { R[x.dataset.r] = x.value; touch(insp); }));
  const dr = $('#o-draft'); if (dr) dr.onclick = () => { let n = 0;
    for (const c of cats) { if ((R['sum:' + c] || '').trim()) continue; const t = draftSummary(insp, c); if (t) { R['sum:' + c] = t; n++; } }
    touch(insp); tabReport(insp); toast(n ? `Drafted ${n} area summaries. Edit them before issuing the report.` : 'Nothing to draft: no answers recorded in the empty areas.'); };
  $('#o-word').onclick = () => exportWord(insp);
  $('#o-capa').onclick = () => exportCapa(insp);
  $('#o-xlsx').onclick = () => exportChecklistXlsx(insp);
  $('#o-print').onclick = () => { $('#print-area').innerHTML = reportHtml(insp, 'print'); window.print(); };
  $('#o-share').onclick = () => exportTeamFile(insp);
  $('#o-close').onclick = e => armed(e.target, () => { if (locked(insp)) { insp.status = 'In progress'; delete insp.closedAt; } else { insp.status = 'Closed'; insp.closedAt = nowIso(); const live = S.reg.sites.find(x => x.id === insp.siteId); if (live) insp.siteSnap = clone(live); } touch(insp); tabReport(insp); updateNavCount(); });
}

function draftSummary(insp, cat) {
  const its = insp.items.filter(i => i.cat === cat), rs = its.map(i => [i, insp.resp[i.id] || {}]);
  const D = rs.filter(([, r]) => r.s === 'D'), done = rs.filter(([, r]) => r.s).length;
  const ex = (insp.extra || []).filter(x => (x.area || '') === cat);
  const parts = [...D.map(([i, r]) => (r.ev || r.def || i.q).trim()), ...ex.map(x => (x.ev || x.def).trim())].filter(Boolean).map(t => /[.!?]$/.test(t) ? t : t + '.');
  if (parts.length) return parts.join(' ');
  return done ? `No deficiencies were observed in the ${done} item${done === 1 ? '' : 's'} assessed.` : '';
}
/* ---------- report generation ---------- */
function reportHtml(insp, mode) {
  if (RSTYLE === 'gsdp') return reportHtmlGsdp(insp, mode);
  const site = (locked(insp) && insp.siteSnap) || S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const R = insp.report || {}, st = stats(insp), defs = defList(insp), cfg = insp.scopeCfg;
  const p = s => esc(s || '').replace(/\n/g, '<br>');
  const imgSrc = ph => mode === 'word' ? `file:///C:/gmp/${esc(ph.id)}.jpg` : phSrc(ph.id);
  const T = 'border-collapse:collapse;width:100%;font-size:9.5pt', C = 'border:1px solid #888;padding:4px 6px;vertical-align:top', H = C + ';background:#e6ecf0;font-weight:bold';
  const kv = rows => `<table style="${T}">${rows.map(([k, v]) => `<tr><td style="${H};width:32%">${k}</td><td style="${C}">${v}</td></tr>`).join('')}</table>`;
  const sec = (n, t) => `<h2 style="font-size:13pt;color:#145a74;margin:18pt 0 6pt">${n}. ${t}</h2>`;
  const cov = (rows) => `<table style="${T}"><tr><th style="${H}"></th><th style="${H}">Items</th><th style="${H}">Compliant</th><th style="${H}">Critical</th><th style="${H}">Major</th><th style="${H}">Other</th><th style="${H}">N/A</th><th style="${H}">Not covered</th></tr>${rows.filter(r => r.n).map(r => `<tr><td style="${C}">${esc(r.l)}</td><td style="${C};text-align:right">${r.n}</td><td style="${C};text-align:right">${r.C}</td><td style="${C};text-align:right">${r.crit}</td><td style="${C};text-align:right">${r.maj}</td><td style="${C};text-align:right">${r.oth}</td><td style="${C};text-align:right">${r.NA}</td><td style="${C};text-align:right">${r.n - r.C - r.D - r.NA}</td></tr>`).join('')}</table>`;
  const list = (arr, cols, heads) => arr.length ? `<table style="${T}"><tr>${heads.map(h => `<th style="${H}">${h}</th>`).join('')}</tr>${arr.map(r => `<tr>${cols.map(c => `<td style="${C}">${esc(c === 'date' ? fmtDate(r[c]) : r[c])}</td>`).join('')}</tr>`).join('')}</table>` : '<p>None recorded.</p>';
  const defRows = defs.map(d => `<tr><td style="${C};text-align:right">${d.no}</td><td style="${C}">${p(d.def || d.q)}${d.rep ? ' <i>(repeat deficiency)</i>' : ''}</td><td style="${C}">${esc(d.cls)}</td><td style="${C}">${esc(d.ref)}</td><td style="${C}">${esc(d.el.join(', '))}</td><td style="${C}">${esc(d.sys ? L.sys(d.sys) : '')}</td></tr>`).join('');
  const photos = (insp.photos || []).filter(ph => phSrc(ph.id));
  return `<div style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#000">
  <p style="font-size:9pt;color:#555;margin:0">${esc(insp.ref)} · Generated ${new Date().toLocaleString()} with GMP Inspection Workbench</p>
  <h1 style="font-size:18pt;margin:6pt 0 2pt">GMP Inspection Report</h1>
  <p style="margin:0 0 10pt;font-size:12pt">${esc(site.name)}, ${esc(site.company)}</p>
  ${sec(1, 'General information')}
  ${kv([['Manufacturer', esc(site.company)], ['Site', esc(site.name)], ['Address', p(site.address)], ['Manufacturing licence no.', esc(site.license)], ['GPS', esc(site.gps)], ['Contact', esc([site.contact, site.phone, site.email].filter(Boolean).join(', '))], ['Activities of the site', p(site.activities)], ['Inspection dates', fmtDate(insp.dateFrom) + (insp.dateTo !== insp.dateFrom ? ' to ' + fmtDate(insp.dateTo) : '')], ['Type of inspection', esc(insp.type)], ['Lead inspector', esc(inspName(insp.lead))], ['Inspection team', esc(insp.team.map(inspName).filter(Boolean).join(', '))], ['Products / blocks / lines inspected', p(insp.scope)], ['Product paths (risk category)', esc(cfg.paths.map(x => pathLabel(L.path(x), true)).join('; '))], ['Areas inspected', esc(cfg.areas.map(L.area).join(', '))], ['Guideline set and references', esc(insp.versionName)]])}
  ${sec(2, 'Background')}
  ${kv([['Summary of previous inspection', p(R.past) || 'Not recorded'], ['Major changes since previous inspection', p(R.changes) || 'Not recorded'], ['Recalls and complaints (last 2 years)', p(R.recalls) || 'Not recorded']])}
  ${sec(3, 'Scope and limitations')}
  ${kv([['Areas not inspected', p(R.outscope) || 'None'], ['Limitations', p(R.limits) || 'None']])}
  ${sec(4, 'Persons met')}${list(insp.met, ['name', 'position', 'when'], ['Name', 'Position', 'Meeting'])}
  ${sec(5, 'Summary of findings')}<p>${p(R.summary) || ''}</p>
  <p>${st.total} checklist items were in scope; ${st.total - st.open} were assessed (${st.C} compliant, ${st.NA} not applicable). ${st.D} deficiencies were recorded: ${st.Critical} critical, ${st.Major} major and ${st.Other} other.</p>
  ${sec(6, 'Deficiencies')}
  <p style="font-size:9pt">Classified according to WHO and PIC/S PI 040-1 definitions: Critical, Major and Other.</p>
  ${defs.length ? `<table style="${T}"><tr><th style="${H}">No.</th><th style="${H}">Deficiency</th><th style="${H}">Class</th><th style="${H}">Reference</th><th style="${H}">GMP element</th><th style="${H}">System</th></tr>${defRows}</table>` : '<p>No deficiencies were recorded.</p>'}
  ${sec(7, 'Coverage by GMP element and system')}
  ${cov(coverageRows(insp, it => it.el, S.lib.elements.map((e, i) => (i + 1) + '. ' + e)))}<p></p>
  ${cov(coverageRows(insp, it => [it.sys], S.lib.systems))}
  ${sec(8, 'Documents reviewed')}${list(insp.docs, ['name', 'no', 'date'], ['Document', 'Number / version', 'Date'])}
  ${sec(9, 'Interviews and samples')}${list(insp.interviews, ['name', 'position', 'topic'], ['Person', 'Position', 'Topic'])}<p></p>${list(insp.samples, ['product', 'batch', 'qty', 'purpose'], ['Product / material', 'Batch', 'Quantity', 'Purpose'])}
  ${sec(10, 'Conclusion')}
  ${kv([['Compliance status', esc(R.compliance) || 'Not decided'], ['Inspectors\' conclusion', p(R.conclusion)], ['Next inspection: timing', esc(R.nextWhen)], ['Next inspection: duration (days)', esc(R.nextDays)], ['Next inspection: number of inspectors', esc(R.nextNo)], ['Next inspection: focus and competence', p(R.nextFocus)]])}
  <p style="margin-top:24pt">Signatures:</p>
  <table style="${T}">${insp.team.map(id => `<tr><td style="${C};width:40%">${esc(inspName(id))}</td><td style="${C};height:28pt"></td><td style="${C};width:20%">Date:</td></tr>`).join('')}</table>
  ${photos.length ? `<h2 style="font-size:13pt;color:#145a74;margin:18pt 0 6pt;page-break-before:always">Annex: Photographs</h2>${photos.map((ph, i) => { const it = insp.items.find(x => x.id === ph.item); return `<p style="page-break-inside:avoid"><img src="${imgSrc(ph)}" width="420" style="max-width:100%"><br><b>Photo ${i + 1}.</b> ${esc(ph.cap || '')}${it ? ' (' + esc(it.code) + ')' : ''}</p>`; }).join('')}` : ''}
  </div>`;
}
function reportHtmlGsdp(insp, mode) {
  /* layout of the GSDP inspection reports used by the inspectorate: Part 1 general information, Part 2 findings by area, Part 3 deficiencies in RED form */
  const site = (locked(insp) && insp.siteSnap) || S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const R = insp.report || {}, st = stats(insp), defs = defList(insp), cfg = insp.scopeCfg;
  const p = s => esc(s || '').replace(/\n/g, '<br>');
  const imgSrc = ph => mode === 'word' ? `file:///C:/gmp/${esc(ph.id)}.jpg` : phSrc(ph.id);
  const T = 'border-collapse:collapse;width:100%;font-size:10pt', C = 'border:1px solid #888;padding:4px 6px;vertical-align:top', H = C + ';background:#e6ecf0;font-weight:bold', SH = C + ';background:#145a74;color:#fff;font-weight:bold';
  const row = (k, v) => `<tr><td style="${H};width:30%">${k}</td><td style="${C}">${v}</td></tr>`, head = t => `<tr><td colspan="2" style="${SH}">${t}</td></tr>`;
  const sec = t => `<h2 style="font-size:13pt;color:#145a74;margin:18pt 0 6pt">${t}</h2>`;
  const photos = (insp.photos || []).filter(ph => phSrc(ph.id));
  const phNo = new Map(photos.map((ph, i) => [ph.id, i + 1]));
  const insName = id => { const i = S.reg.inspectors.find(x => x.id === id); return i ? esc(i.name) + (i.position ? ', ' + esc(i.position) : '') : ''; };
  const dates = fmtDate(insp.dateFrom) + (insp.dateTo !== insp.dateFrom ? ' to ' + fmtDate(insp.dateTo) : '');
  const ver = L.ver(insp.version) || {};
  const scope = [p(insp.scope), cfg.paths.length ? 'Storage conditions and activities: ' + esc(cfg.paths.map(x => pathLabel(L.path(x))).join('; ')) : '', cfg.areas.length ? 'Areas: ' + esc(cfg.areas.map(L.area).join('; ')) : '', R.outscope ? 'Not inspected: ' + p(R.outscope) : '', R.limits ? 'Limitations: ' + p(R.limits) : ''].filter(Boolean).join('<br>');
  const cats = [...new Set(insp.items.map(i => i.cat))];
  const part2 = cats.filter(c => (R['sum:' + c] || '').trim()).map(c => `<p style="margin:8pt 0 2pt"><b>${esc(c)}</b></p><p style="margin:0">${p(R['sum:' + c])}</p>`).join('');
  const cl = {Critical: 'Critical', Major: 'Major', Other: 'Minor'};
  const redCell = d => { const ph = (insp.photos || []).filter(x => d.item && x.item === d.item.id && phNo.has(x.id)).map(x => phNo.get(x.id));
    return `<b>Requirement:</b> ${p(d.req) || '<i>not recorded</i>'}<br><b>Evidence:</b> ${p(d.ev) || '<i>not recorded</i>'}${ph.length ? ` (see photo${ph.length > 1 ? 's' : ''} ${ph.join(', ')})` : ''}<br><b>Deficiency:</b> ${p(d.def || d.q)}${d.rep ? ' <i>(repeat deficiency)</i>' : ''}`; };
  let part3 = '';
  for (const c of ['Critical', 'Major', 'Other']) {
    const g = defs.filter(d => d.cls === c);
    part3 += `<tr><td style="${H}">${cl[c]}</td><td colspan="2" style="${H}">${g.length ? g.length + ' deficienc' + (g.length === 1 ? 'y' : 'ies') : 'None'}</td></tr>`;
    let lg = null;
    for (const d of g) {
      if (d.grp !== lg) { lg = d.grp; part3 += `<tr><td style="${C};font-weight:bold">${d.grp}</td><td colspan="2" style="${C};font-weight:bold">${d.el[0] ? esc(L.el(d.el[0])) + ' was found deficient in:' : 'Other observations:'}</td></tr>`; }
      part3 += `<tr><td style="${C}">${d.no}</td><td style="${C}">${redCell(d)}</td><td style="${C};width:22%">${esc(d.ref)}</td></tr>`;
    }
  }
  const dc = (S.lib.defClasses || []).filter(r => !/^source$/i.test(r[0]));
  const concl = R.conclusion || `The site was inspected to assess its compliance with ${ver.name || 'the applicable GSDP guidelines'}. The company is asked to submit a corrective and preventive action (CAPA) plan addressing the deficiencies listed above within 30 working days, for assessment by the inspectors. After reviewing the CAPA, the inspection team will conclude on the site's level of compliance.`;
  return `<div style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#000">
  <p style="font-size:8.5pt;color:#555;margin:0">${esc(insp.ref)} · Generated ${new Date().toLocaleString()} with GSDP Inspection Workbench</p>
  <h1 style="font-size:18pt;margin:8pt 0 4pt;text-align:center">GSDP Inspection Report</h1>
  <p style="margin:0;font-size:13pt;text-align:center;font-weight:bold">${esc((site.company || site.name || '').toUpperCase())}</p>
  <p style="margin:0 0 10pt;text-align:center">${p(site.address)}</p>
  ${sec('Part 1: General information')}
  <table style="${T}">
  ${head('Warehouse details')}${row('Name of distributor', esc(site.company))}${row('Contact person', p([site.contact, site.phone && 'Phone: ' + site.phone, site.email].filter(Boolean).join('\n')))}
  ${head('Inspected site')}${row('Site', esc(site.name))}${row('Address of inspected site', p(site.address))}${row('Facility registration / licence number', esc(site.license))}${site.gps ? row('GPS', esc(site.gps)) : ''}
  ${head('Inspection details')}${row('Date of inspection', dates)}${row('Inspection reference', esc(insp.ref))}${row('Type of inspection', esc(insp.type))}${row('Inspector(s)', [insName(insp.lead) + ' (lead)', ...insp.team.filter(id => id !== insp.lead).map(insName)].filter(x => x && x !== ' (lead)').join('<br>'))}
  ${head('Introduction')}${row('References', esc(insp.versionName) + (ver.text ? '<br><span style="font-size:9pt">' + esc(ver.text) + '</span>' : ''))}${row('Brief description of the inspection activities undertaken', p(R.activities))}${row('General information', p([site.activities, R.general].filter(Boolean).join('\n')))}${row('Inspection scope', scope)}${row('Key persons met', (insp.met || []).map(m => esc(m.name) + (m.position ? ', ' + esc(m.position) : '')).join('<br>'))}
  ${R.past ? row('Previous inspection', p(R.past)) : ''}${R.changes ? row('Changes since the previous inspection', p(R.changes)) : ''}${R.recalls ? row('Recalls and complaints (last 2 years)', p(R.recalls)) : ''}
  </table>
  ${sec('Part 2: Brief summary of findings and comments')}
  ${R.summary ? `<p>${p(R.summary)}</p>` : ''}${part2 || (R.summary ? '' : '<p>No area summaries were written.</p>')}
  <p style="font-size:9.5pt;color:#333">${st.total} checklist items were in scope and ${st.total - st.open} were assessed (${st.C} compliant, ${st.NA} not applicable). ${st.D} deficiencies were recorded: ${st.Critical} critical, ${st.Major} major and ${st.Other} minor.</p>
  ${sec('Part 3: List of deficiencies')}
  <p style="font-size:9pt;margin:0 0 4pt">Each deficiency gives the Requirement, the Evidence seen and the Deficiency (RED).</p>
  <table style="${T}"><tr><th style="${SH};width:9%">No.</th><th style="${SH}">Deficiency</th><th style="${SH};width:22%">Reference(s)</th></tr>${part3}</table>
  ${dc.length ? `<h3 style="font-size:11pt;margin:12pt 0 4pt">Definitions</h3>${dc.map(r => `<p style="margin:0 0 4pt;font-size:9.5pt"><b>${esc(r[0])}:</b> ${esc(r[1])}</p>`).join('')}<p style="margin:0 0 4pt;font-size:9.5pt">Classification of a deficiency depends on the assessed risk and may vary with the nature of the products.</p>` : ''}
  ${sec('Conclusion')}
  ${R.compliance ? `<p><b>Compliance status:</b> ${esc(R.compliance)}</p>` : ''}<p>${p(concl)}</p>
  ${R.nextWhen || R.nextFocus ? `<p><b>Next inspection:</b> ${esc([R.nextWhen, R.nextDays && R.nextDays + ' days', R.nextNo && R.nextNo + ' inspectors'].filter(Boolean).join(', '))}${R.nextFocus ? '<br>' + p(R.nextFocus) : ''}</p>` : ''}
  <p style="margin-top:20pt">Signatures:</p>
  <table style="${T}">${insp.team.map(id => `<tr><td style="${C};width:40%">${insName(id)}</td><td style="${C};height:28pt"></td><td style="${C};width:20%">Date:</td></tr>`).join('')}</table>
  ${insp.docs.length || insp.samples.length ? `<h2 style="font-size:13pt;color:#145a74;margin:18pt 0 6pt;page-break-before:always">Annex: Documents reviewed and samples</h2>
  ${insp.docs.length ? `<table style="${T}"><tr><th style="${H}">Document</th><th style="${H}">Number / version</th><th style="${H}">Date</th></tr>${insp.docs.map(d => `<tr><td style="${C}">${esc(d.name)}</td><td style="${C}">${esc(d.no)}</td><td style="${C}">${esc(fmtDate(d.date))}</td></tr>`).join('')}</table><p></p>` : ''}
  ${insp.samples.length ? `<table style="${T}"><tr><th style="${H}">Product</th><th style="${H}">Batch</th><th style="${H}">Quantity</th><th style="${H}">Purpose</th></tr>${insp.samples.map(d => `<tr><td style="${C}">${esc(d.product)}</td><td style="${C}">${esc(d.batch)}</td><td style="${C}">${esc(d.qty)}</td><td style="${C}">${esc(d.purpose)}</td></tr>`).join('')}</table>` : ''}` : ''}
  ${photos.length ? `<h2 style="font-size:13pt;color:#145a74;margin:18pt 0 6pt;page-break-before:always">Annex: Photographs</h2>${photos.map((ph, i) => { const it = insp.items.find(x => x.id === ph.item); return `<p style="page-break-inside:avoid"><img src="${imgSrc(ph)}" width="420" style="max-width:100%"><br><b>Photo ${i + 1}.</b> ${esc(ph.cap || '')}${it ? ' (' + esc(it.code) + ')' : ''}</p>`; }).join('')}` : ''}
  </div>`;
}
function b64utf8(s) { const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); }
function wrap76(s) { return s.replace(/.{1,76}/g, '$&\r\n'); }
function exportWord(insp) {
  const site = S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const body = reportHtml(insp, 'word');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>GMP Inspection Report</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>@page{size:21cm 29.7cm;margin:2cm 1.8cm}body{font-family:Calibri,Arial,sans-serif}</style></head><body>${body}</body></html>`;
  const B = '----=_GMPWB_' + Date.now();
  let m = `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${B}"; type="text/html"\r\n\r\n--${B}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/gmp/report.htm\r\n\r\n${wrap76(b64utf8(html))}\r\n`;
  for (const ph of (insp.photos || []).filter(x => phSrc(x.id))) m += `--${B}\r\nContent-Type: image/jpeg\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/gmp/${ph.id}.jpg\r\n\r\n${wrap76(phSrc(ph.id).split(',')[1])}\r\n`;
  m += `--${B}--\r\n`;
  download(`GMP_Report_${fileSafe(insp.ref)}_${fileSafe(site.name)}.doc`, m, 'application/msword');
  toast('Word report downloaded');
}
function xlsxOk() { if (typeof XLSX === 'undefined') { toast('The Excel library did not load. Re-open the app file.'); return false; } return true; }
function sheet(rows, widths) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({wch: w})); return ws; }
function exportCapa(insp) {
  if (!xlsxOk()) return;
  const site = S.reg.sites.find(x => x.id === insp.siteId) || insp.siteSnap || {};
  const red = d => RED ? [d.req, d.ev] : [];
  const rows = [['No.', 'Classification', ...(RED ? ['Requirement', 'Evidence'] : []), 'Deficiency', 'Guideline reference', 'GMP element', 'System', 'Repeat', 'Root cause (company)', 'Corrective action (company)', 'Preventive action (company)', 'Responsible', 'Target date', 'Evidence submitted', 'Inspector assessment']];
  defList(insp).forEach(d => rows.push([d.no, RSTYLE === 'gsdp' && d.cls === 'Other' ? 'Minor' : d.cls, ...red(d), d.def || d.q, d.ref, d.el.map(e => e + '. ' + L.el(e)).join('; '), d.sys ? L.sys(d.sys) : '', d.rep ? 'Yes' : '', '', '', '', '', '', '', '']));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet([[`Deficiencies: ${site.name}, ${site.company}`], [`Inspection ${insp.ref}, ${fmtDate(insp.dateFrom)} to ${fmtDate(insp.dateTo)}`], [], ...rows], [7, 12, ...(RED ? [50, 50] : []), 70, 28, 30, 24, 8, 30, 30, 30, 16, 12, 24, 24]), 'CAPA');
  XLSX.writeFile(wb, `CAPA_${fileSafe(insp.ref)}_${fileSafe(site.name)}.xlsx`);
}
function exportChecklistXlsx(insp) {
  if (!xlsxOk()) return;
  const lab = {C: 'Compliant', D: 'Deficiency', NA: 'Not applicable'};
  const rows = [['Code', 'Category', 'GMP item', 'Activity', 'Risk', 'System', 'GMP element(s)', 'Area(s)', 'Reference', 'Citation', 'Result', 'Classification', ...(RED ? ['Requirement', 'Evidence'] : []), 'Deficiency statement', 'Notes', 'Answered by', 'Time', 'Photos']];
  for (const it of insp.items) { const r = insp.resp[it.id] || {};
    rows.push([it.code, it.cat, it.q, L.act(it.act), it.risk, L.sys(it.sys), it.el.map(e => e + '. ' + L.el(e)).join('; '), it.ar.map(L.area).join('; '), it.ref.c, it.ref.t, lab[r.s] || '', r.s === 'D' ? (r.cls || suggestedClass(it.risk)) : '', ...(RED ? [r.s === 'D' ? r.req || '' : '', r.ev || ''] : []), r.def || '', r.note || '', inspName(r.by), r.ts ? new Date(r.ts).toLocaleString() : '', (insp.photos || []).filter(p => p.item === it.id).length || '']); }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet(rows, [12, 14, 70, 14, 9, 22, 30, 20, 26, 50, 12, 12, ...(RED ? [50, 50] : []), 50, 40, 18, 18, 7]), 'Checklist');
  const cov = (t, rs) => [[t, 'Items', 'Compliant', 'Critical', 'Major', 'Other', 'N/A', 'Not covered'], ...rs.map(r => [r.l, r.n, r.C, r.crit, r.maj, r.oth, r.NA, r.n - r.C - r.D - r.NA]), []];
  XLSX.utils.book_append_sheet(wb, sheet([...cov('GMP element', coverageRows(insp, it => it.el, S.lib.elements.map((e, i) => (i + 1) + '. ' + e))), ...cov('System', coverageRows(insp, it => [it.sys], S.lib.systems)), ...cov('Area', coverageRows(insp, it => it.ar, S.lib.areas))], [50, 8, 10, 8, 8, 8, 8, 12]), 'Coverage');
  XLSX.utils.book_append_sheet(wb, sheet([['Document', 'Number', 'Date', 'Item'], ...insp.docs.map(d => [d.name, d.no, d.date, (insp.items.find(i => i.id === d.item) || {}).code || ''])], [50, 20, 12, 14]), 'Documents');
  XLSX.writeFile(wb, `Checklist_${fileSafe(insp.ref)}.xlsx`);
}

/* ---------- team sharing ---------- */
async function exportTeamFile(insp) {
  if (pending.size) await flush();
  const site = S.reg.sites.find(x => x.id === insp.siteId);
  const inspectors = S.reg.inspectors.filter(i => insp.team.includes(i.id) || i.id === insp.lead);
  download(`Inspection_${fileSafe(insp.ref)}_${fileSafe(inspName(S.me) || 'team')}.json`, JSON.stringify({kind: 'gmp-inspection', app: APP_VERSION, exported: nowIso(), by: S.me, site, inspectors, inspection: await withPhotoData(insp)}), 'application/json');
  toast('Inspection file downloaded. Send it to your team member; they open it under Inspections.');
}
function pickFile(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }
async function readText(file) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsText(file); }); }
function mergeById(a, b, del) { const m = new Map(a.map(x => [x.id, x])); for (const x of b || []) { const o = m.get(x.id); if (!o || (x.ts || '') > (o.ts || '')) m.set(x.id, x); } return [...m.values()].filter(x => !del.has(x.id)); }
async function importTeamFile(file) {
  let d; try { d = JSON.parse(await readText(file)); } catch (e) { toast('That file is not an inspection file.'); return; }
  if (d.kind === 'gmp-backup') { toast('That is a full backup. Restore it from Backup & sharing.'); return; }
  if (d.kind !== 'gmp-inspection' || !d.inspection) { toast('That file is not an inspection file.'); return; }
  let inc;
  try {
    inc = sanitizeInsp(d.inspection); checkId(d.by, 'inspector id');
    if (d.site) checkId(d.site.id, 'site id');
    (d.inspectors || []).forEach(i => checkId(i.id, 'inspector id'));
  } catch (e) { toast('This inspection file was refused because it contains invalid data (' + e.message + ').'); return; }
  if (pending.size) await flush();
  if (d.site && !S.reg.sites.find(s => s.id === d.site.id)) S.reg.sites.push(d.site);
  for (const i of d.inspectors || []) if (!S.reg.inspectors.find(x => x.id === i.id)) S.reg.inspectors.push(i);
  markDirty('reg'); renderMe();
  await storePhotoData(inc);
  let mine = await KV.get('insp:' + inc.id), msg;
  if (!mine) { mine = inc; msg = 'Inspection added'; }
  else {
    let n = 0, conflicts = 0;
    const lab = r => ({s: r.s, by: r.by, ts: r.ts, cls: r.cls, def: r.def, req: r.req, ev: r.ev});
    for (const [k, r] of Object.entries(inc.resp)) {
      const o = mine.resp[k];
      const differ = o && o.s && r.s && (o.s !== r.s || (o.s === 'D' && (o.cls || '') !== (r.cls || ''))) && o.by !== r.by;
      if (!o || (r.ts || '') > (o.ts || '')) { if (differ) { r.conflict = lab(o); conflicts++; } mine.resp[k] = r; n++; }
      else if (differ) { o.conflict = lab(r); conflicts++; }
    }
    const have = new Set(mine.items.map(i => i.id)); for (const it of inc.items) if (!have.has(it.id)) mine.items.push(it);
    const del = new Set([...(mine.del || []), ...(inc.del || [])]); mine.del = [...del];
    for (const k of ['extra', 'docs', 'interviews', 'samples', 'met', 'photos']) mine[k] = mergeById(mine[k] || [], inc[k], del);
    mine.team = [...new Set([...(mine.team || []), ...(inc.team || [])])];
    for (const [k, v] of Object.entries(inc.report || {})) if (v && !mine.report[k]) mine.report[k] = v;
    msg = `Merged: ${n} answers updated from ${inspName(d.by) || 'the team member'}` + (conflicts ? `. ${conflicts} items were answered differently; filter the checklist by "Merge conflicts" to settle them.` : '');
  }
  S.cur = null; markDirty('insp:' + mine.id, mine); await flush();
  toast(msg); location.hash = '#insp/' + mine.id;
}

/* ---------- sites ---------- */
function viewSites() {
  const q = (S.ui.siteQ || '').toLowerCase();
  const rows = S.reg.sites.filter(s => !q || (s.name + s.company + s.address + s.license).toLowerCase().includes(q));
  setMain(`<div class="spread"><h1>Companies &amp; sites</h1><button class="btn primary" type="button" id="addsite">Add a site</button></div>
  <input type="search" id="siteq" placeholder="Search by company, site, address or licence" value="${esc(S.ui.siteQ || '')}" aria-label="Search sites">
  ${rows.length ? `<div class="tbl"><table><tr><th>Company</th><th>Site</th><th>Licence</th><th>Activities</th><th class="n">Inspections</th><th>Last inspected</th></tr>
  ${rows.map(s => { const h = S.index.filter(x => x.siteId === s.id).sort((a, b) => (b.from || '').localeCompare(a.from || '')); return `<tr class="click" data-site="${s.id}"><td>${esc(s.company)}${s.example ? ' <span class="pill">example</span>' : ''}</td><td><b>${esc(s.name)}</b><br><span class="muted">${esc(s.address)}</span></td><td class="mono">${esc(s.license)}</td><td style="max-width:320px">${esc(s.activities)}</td><td class="n">${h.length}</td><td>${h[0] ? fmtDate(h[0].from) : '-'}</td></tr>`; }).join('')}</table></div>`
  : '<div class="panel empty">No sites match.</div>'}`);
  $('#addsite').onclick = () => editSite(null, () => viewSites());
  $('#siteq').oninput = e => { S.ui.siteQ = e.target.value; clearTimeout(S.ui.sq); S.ui.sq = setTimeout(() => { viewSites(); const i = $('#siteq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $$('[data-site]').forEach(r => r.onclick = () => editSite(S.reg.sites.find(s => s.id === r.dataset.site), () => viewSites()));
}
function editSite(s, done) {
  const isNew = !s; s = s || {id: uid()};
  const companies = [...new Set(S.reg.sites.map(x => x.company).filter(Boolean))];
  const fld = (k, l, type) => `<label class="f">${l}${type === 'ta' ? `<textarea id="s-${k}">${esc(s[k] || '')}</textarea>` : `<input type="${type || 'text'}" id="s-${k}" value="${esc(s[k] || '')}"${k === 'company' ? ' list="complist"' : ''}>`}</label>`;
  const hist = S.index.filter(x => x.siteId === s.id);
  openDrawer(`<h2>${isNew ? 'Add a site' : 'Edit site'}</h2><datalist id="complist">${companies.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <form id="sf" style="display:grid;gap:10px">${fld('company', 'Company (marketing authorisation holder / manufacturer)')}${fld('name', 'Site name')}${fld('address', 'Address', 'ta')}
  <div class="grid3">${fld('license', 'Manufacturing licence no.')}${fld('gps', 'GPS')}</div>
  <div class="grid3">${fld('phone', 'Phone')}${fld('email', 'Email', 'email')}</div>${fld('contact', 'Contact person (name, position)')}${fld('activities', 'Manufacturing activities, blocks and dosage forms', 'ta')}${fld('smf', 'Site master file version / date')}
  <div class="row"><button class="btn primary" type="submit">Save site</button><button class="btn" type="button" data-close>Cancel</button>${isNew ? '' : '<button class="btn danger" type="button" id="s-del">Delete</button>'}</div></form>
  ${hist.length ? `<h3>Inspection history</h3><div style="display:grid;gap:4px;font-size:.86rem">${hist.map(h => `<a href="#insp/${h.id}">${esc(h.ref)}, ${fmtDate(h.from)}: ${h.Critical || 0} critical, ${h.Major || 0} major, ${h.Other || 0} other</a>`).join('')}</div>` : ''}`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const del = d.querySelector('#s-del');
    if (del) del.onclick = () => { if (hist.length) { toast('This site has inspections on file, so it cannot be deleted.'); return; } armed(del, () => { S.reg.sites = S.reg.sites.filter(x => x.id !== s.id); markDirty('reg'); closeDrawer(); done && done(); }); };
    d.querySelector('#sf').onsubmit = e => { e.preventDefault();
      for (const k of ['company', 'name', 'address', 'license', 'gps', 'phone', 'email', 'contact', 'activities', 'smf']) s[k] = $('#s-' + k).value.trim();
      if (!s.name) { toast('Give the site a name.'); return; }
      delete s.example; if (isNew) S.reg.sites.push(s); markDirty('reg'); closeDrawer(); toast('Site saved'); done && done(s); };
  });
}

/* ---------- inspectors ---------- */
function viewInspectors() {
  setMain(`<div class="spread"><h1>Inspectors</h1><button class="btn primary" type="button" id="addins">Add an inspector</button></div>
  ${S.reg.inspectors.length ? `<div class="tbl"><table><tr><th>Name</th><th>Position</th><th>Institution</th><th>Expertise</th><th class="n">Inspections</th><th>Status</th></tr>
  ${S.reg.inspectors.map(i => `<tr class="click" data-ins="${i.id}"><td><b>${esc(i.name)}</b>${i.id === S.me ? ' <span class="pill acc">this device</span>' : ''}</td><td>${esc(i.position)}</td><td>${esc(i.institution)}</td><td>${esc(i.expertise)}</td><td class="n">${S.index.filter(x => x.lead === i.id).length}</td><td>${i.active === false ? '<span class="pill">Inactive</span>' : '<span class="pill ok">Active</span>'}</td></tr>`).join('')}</table></div>` : '<div class="panel empty">Add yourself first, then pick your name under "Inspector using this device".</div>'}`);
  $('#addins').onclick = () => editInspector(null);
  $$('[data-ins]').forEach(r => r.onclick = () => editInspector(S.reg.inspectors.find(i => i.id === r.dataset.ins)));
}
function editInspector(i) {
  const isNew = !i; i = i || {id: uid(), active: true};
  const fld = (k, l, t) => `<label class="f">${l}<input type="${t || 'text'}" id="i-${k}" value="${esc(i[k] || '')}"></label>`;
  openDrawer(`<h2>${isNew ? 'Add an inspector' : 'Edit inspector'}</h2><form id="if" style="display:grid;gap:10px">
  ${fld('name', 'Full name')}${fld('position', 'Position')}${fld('institution', 'Institution')}<div class="grid3">${fld('phone', 'Phone')}${fld('email', 'Email', 'email')}</div>${fld('expertise', 'Areas of expertise')}${fld('training', 'Qualifications and training (e.g. WHO, PIC/S courses)')}
  <label class="chk" style="justify-self:start"><input type="checkbox" id="i-active"${i.active !== false ? ' checked' : ''}>Active</label>
  <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-close>Cancel</button>${isNew ? '' : '<button class="btn danger" type="button" id="i-del">Delete</button>'}</div></form>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const del = d.querySelector('#i-del');
    if (del) del.onclick = () => { if (S.index.some(x => x.lead === i.id || (x.team || []).includes(i.id))) { toast('This inspector is on the team of inspections on file. Mark them inactive instead.'); return; } armed(del, () => { S.reg.inspectors = S.reg.inspectors.filter(x => x.id !== i.id); markDirty('reg'); renderMe(); closeDrawer(); viewInspectors(); }); };
    d.querySelector('#if').onsubmit = e => { e.preventDefault();
      for (const k of ['name', 'position', 'institution', 'phone', 'email', 'expertise', 'training']) i[k] = $('#i-' + k).value.trim();
      if (!i.name) { toast('Enter a name.'); return; }
      i.active = $('#i-active').checked; delete i.example;
      if (isNew) S.reg.inspectors.push(i);
      if (!S.me) { S.me = i.id; try { localStorage.setItem('gmp-me', S.me); } catch (x) {} }
      markDirty('reg'); renderMe(); closeDrawer(); viewInspectors(); toast('Inspector saved'); };
  });
}

/* ---------- guidelines (admin) ---------- */
function viewGuidelines(vid) {
  const v = +vid || (S.ui.gv) || (S.lib.versions.find(x => x.id === 2) || S.lib.versions[0]).id; S.ui.gv = v;
  const g = S.ui.g || (S.ui.g = {q: '', cat: '', risk: '', sys: '', el: '', act: '', on: '', page: 0});
  const ver = L.ver(v) || S.lib.versions[0];
  const all = S.lib.items.filter(i => i.v === ver.id);
  const cats = [...new Set(all.map(i => i.cat))];
  const opt = (val, l, cur) => `<option value="${esc(val)}"${String(cur) === String(val) ? ' selected' : ''}>${esc(l)}</option>`;
  setMain(`<div class="spread"><div><h1>Guidelines</h1><p class="muted" style="margin:4px 0 0">Guideline sets, checklist items and their links to GMP elements, systems, areas, product paths and references.</p></div>
  <div class="row"><button class="btn" type="button" id="g-new">New guideline set</button><button class="btn" type="button" id="g-imp">Import set from Excel</button><button class="btn" type="button" id="g-exp">Export this set to Excel</button></div></div>
  <div class="panel" style="display:grid;gap:10px">
    <div class="spread"><label class="f" style="min-width:min(100%,360px)">Guideline set<select id="g-ver">${S.lib.versions.map(x => opt(x.id, x.name, ver.id)).join('')}</select></label>
    <div class="row"><button class="btn sm" type="button" id="g-edver">Edit set details</button><button class="btn sm" type="button" id="g-add">Add an item</button></div></div>
    <p class="muted" style="margin:0;font-size:.86rem;max-width:90ch">${esc(ver.text || '')}</p>
    <div class="filters"><input type="search" id="g-q" placeholder="Search text, code or reference" value="${esc(g.q)}" aria-label="Search items">
      <select id="g-cat" aria-label="Category">${opt('', 'All categories', g.cat)}${cats.map(c => opt(c, c, g.cat)).join('')}</select>
      <select id="g-risk" aria-label="Risk">${opt('', 'All risk levels', g.risk)}${S.lib.risks.map(r => opt(r, r, g.risk)).join('')}</select>
      <select id="g-el" aria-label="Element">${opt('', 'All elements', g.el)}${S.lib.elements.map((e, i) => opt(i + 1, (i + 1) + '. ' + e, g.el)).join('')}</select>
      <select id="g-on" aria-label="Active">${opt('', 'Active and inactive', g.on)}${opt('1', 'Active only', g.on)}${opt('0', 'Inactive only', g.on)}</select></div>
  </div>
  <div id="g-list"></div>`);
  const read = () => { Object.assign(g, {q: $('#g-q').value.trim().toLowerCase(), cat: $('#g-cat').value, risk: $('#g-risk').value, el: $('#g-el').value, on: $('#g-on').value, page: 0}); drawG(); };
  $$('.filters select').forEach(s => s.onchange = read);
  let t; $('#g-q').oninput = () => { clearTimeout(t); t = setTimeout(read, 220); };
  $('#g-ver').onchange = e => { S.ui.g = null; location.hash = '#guidelines/' + e.target.value; };
  $('#g-add').onclick = () => editItem(null, ver.id);
  $('#g-edver').onclick = () => editVersion(ver);
  $('#g-new').onclick = () => editVersion(null);
  $('#g-imp').onclick = () => pickFile('.xlsx,.xls', importSet);
  $('#g-exp').onclick = () => exportSet(ver);
  function drawG() {
    const list = all.filter(i => (!g.cat || i.cat === g.cat) && (!g.risk || i.risk === g.risk) && (!g.el || i.el.includes(+g.el)) && (g.on === '' || String(+i.on) === g.on) && (!g.q || (i.q + ' ' + i.code + ' ' + ((L.ref(i.ref) || {}).c || '')).toLowerCase().includes(g.q)));
    const per = 100, pages = Math.max(1, Math.ceil(list.length / per)); if (g.page >= pages) g.page = pages - 1;
    const pager = `<div class="pager"><button class="btn sm" type="button" data-gp="-1"${g.page ? '' : ' disabled'}>Previous</button><span class="muted num">${list.length} items · page ${g.page + 1} of ${pages}</span><button class="btn sm" type="button" data-gp="1"${g.page < pages - 1 ? '' : ' disabled'}>Next</button></div>`;
    $('#g-list').innerHTML = pager + `<div class="tbl"><table><tr><th>Code</th><th>GMP item</th><th>Risk</th><th>System</th><th>Elements</th><th>Reference</th></tr>
      ${list.slice(g.page * per, g.page * per + per).map(i => `<tr class="click" data-it="${esc(i.id)}"${i.on ? '' : ' style="opacity:.55"'}><td class="mono" style="white-space:nowrap">${esc(i.code)}</td><td style="min-width:280px">${esc(i.q)}</td><td><span class="pill ${esc(i.risk)}">${esc(i.risk)}</span></td><td>${esc(L.sys(i.sys))}</td><td class="num">${i.el.join(', ')}</td><td style="min-width:160px">${esc((L.ref(i.ref) || {}).c || '')}</td></tr>`).join('')}</table></div>` + pager;
    $$('[data-gp]').forEach(b => b.onclick = () => { g.page += +b.dataset.gp; drawG(); });
    $$('[data-it]').forEach(r => r.onclick = () => editItem(S.lib.items.find(i => i.id === r.dataset.it), ver.id));
  }
  drawG();
}
function editVersion(ver) {
  const isNew = !ver;
  openDrawer(`<h2>${isNew ? 'New guideline set' : 'Edit guideline set'}</h2><form id="vf" style="display:grid;gap:10px">
    <label class="f">Name<input type="text" id="v-name" value="${esc(ver ? ver.name : '')}" required></label>
    <label class="f">Description and source documents<textarea id="v-text" rows="5">${esc(ver ? ver.text : '')}</textarea></label>
    ${isNew ? `<label class="f">Start from<select id="v-from"><option value="">An empty set</option>${S.lib.versions.map(v => `<option value="${v.id}">A copy of ${esc(v.name)}</option>`).join('')}</select></label>` : `<label class="chk" style="justify-self:start"><input type="checkbox" id="v-ready"${ver.ready !== false ? ' checked' : ''}>Available for new inspections</label>`}
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-close>Cancel</button>${!isNew && S.lib.versions.length > 1 ? '<button class="btn danger" type="button" id="v-del">Delete set</button>' : ''}</div></form>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const del = d.querySelector('#v-del');
    if (del) del.onclick = () => armed(del, () => { S.lib.versions = S.lib.versions.filter(v => v.id !== ver.id); S.lib.items = S.lib.items.filter(i => i.v !== ver.id); S.lib.refs = S.lib.refs.filter(r => r.v !== ver.id); rebuildRefMap(); markDirty('lib'); S.ui.gv = null; closeDrawer(); location.hash = '#guidelines'; viewGuidelines(); });
    d.querySelector('#vf').onsubmit = e => { e.preventDefault();
      if (isNew) {
        const id = Math.max(0, ...S.lib.versions.map(v => v.id)) + 1, from = +$('#v-from').value;
        S.lib.versions.push({id, name: $('#v-name').value.trim(), text: $('#v-text').value.trim(), ready: true});
        if (from) { const rmap = {}; S.lib.refs.filter(r => r.v === from).forEach(r => { const n = Object.assign({}, r, {id: 'v' + id + '-' + r.id, v: id}); rmap[r.id] = n.id; S.lib.refs.push(n); });
          S.lib.items.filter(i => i.v === from).forEach(i => S.lib.items.push(Object.assign(clone(i), {id: 'v' + id + '-' + i.id, v: id, ref: rmap[i.ref] || ''}))); rebuildRefMap(); }
        markDirty('lib'); closeDrawer(); location.hash = '#guidelines/' + id;
      } else { ver.name = $('#v-name').value.trim(); ver.text = $('#v-text').value.trim(); ver.ready = $('#v-ready').checked; markDirty('lib'); closeDrawer(); viewGuidelines(ver.id); }
    };
  });
}
function editItem(it, vid) {
  const isNew = !it;
  it = it || {id: 'u' + uid().slice(0, 8), v: vid, code: '', cat: '', q: '', act: 1, risk: 'Major', sys: 5, el: [], ar: [1], pa: [], ref: '', on: true};
  const r = L.ref(it.ref) || {c: '', t: ''};
  const cats = [...new Set(S.lib.items.filter(i => i.v === it.v).map(i => i.cat))];
  openDrawer(`<h2>${isNew ? 'Add a checklist item' : 'Edit ' + esc(it.code)}</h2><datalist id="catlist">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <form id="itf" style="display:grid;gap:10px">
    <div class="grid3"><label class="f">Code<input type="text" id="e-code" value="${esc(it.code)}" placeholder="e.g. Sterile 120"></label><label class="f">Category<input type="text" id="e-cat" list="catlist" value="${esc(it.cat)}" required></label></div>
    <label class="f">GMP item (question)<textarea id="e-q" rows="3" required>${esc(it.q)}</textarea></label>
    <div class="grid3"><label class="f">Primary activity<select id="e-act"><option value="1"${it.act === 1 ? ' selected' : ''}>Document review</option><option value="2"${it.act === 2 ? ' selected' : ''}>Site tour (+ layout review)</option></select></label>
    <label class="f">Risk factor<select id="e-risk">${S.lib.risks.map(x => `<option${x === it.risk ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <label class="f">Inspected system<select id="e-sys">${S.lib.systems.map((s, i) => `<option value="${i + 1}"${it.sys === i + 1 ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div>
    <div><h3>Essential GMP elements</h3>${checks('eel', S.lib.elements.map((e, i) => ({val: String(i + 1), lab: (i + 1) + '. ' + e})), it.el.map(String))}</div>
    <div><h3>Inspected areas</h3>${checks('ear', S.lib.areas.map((a, i) => ({val: String(i + 1), lab: a})), it.ar.map(String))}</div>
    <div><h3>Product paths</h3><p class="muted" style="margin:0 0 4px;font-size:.8rem">None ticked means the item applies to every product.</p>${checks('epa', S.lib.paths.map(x => ({val: String(x.id), lab: pathLabel(x)})), it.pa.map(String))}</div>
    <label class="f">Reference (document and clause)<input type="text" id="e-refc" value="${esc(r.c)}" placeholder="WHO TRS 1044, Annex 2, 8.12"></label>
    <label class="f">Citation text<textarea id="e-reft" rows="4">${esc(r.t)}</textarea></label>
    <label class="chk" style="justify-self:start"><input type="checkbox" id="e-vb"${r.vb === 0 ? ' checked' : ''}>Citation is a paraphrase that needs verifying</label>
    <label class="chk" style="justify-self:start"><input type="checkbox" id="e-on"${it.on ? ' checked' : ''}>Active (used in new checklists)</label>
    <div class="row"><button class="btn primary" type="submit">Save item</button><button class="btn" type="button" data-close>Cancel</button>${isNew ? '' : '<button class="btn danger" type="button" id="e-del">Delete item</button>'}</div>
  </form>`, d => {
    d.querySelector('[data-close]').onclick = closeDrawer;
    const del = d.querySelector('#e-del');
    if (del) del.onclick = () => armed(del, () => { S.lib.items = S.lib.items.filter(x => x.id !== it.id); markDirty('lib'); closeDrawer(); viewGuidelines(it.v); toast('Item deleted. Inspections already started keep their copy.'); });
    d.querySelector('#itf').onsubmit = e => { e.preventDefault();
      Object.assign(it, {code: $('#e-code').value.trim(), cat: $('#e-cat').value.trim(), q: $('#e-q').value.trim(), act: +$('#e-act').value, risk: $('#e-risk').value, sys: +$('#e-sys').value, el: readChecks(d, 'eel', 1), ar: readChecks(d, 'ear', 1), pa: readChecks(d, 'epa', 1), on: $('#e-on').checked});
      if (!it.code) { const n = S.lib.items.filter(i => i.v === it.v && i.cat === it.cat).length + 1; it.code = it.cat + ' ' + String(n).padStart(3, '0'); }
      const rc = $('#e-refc').value.trim(), rt = $('#e-reft').value.trim(), vb = $('#e-vb').checked ? 0 : 1;
      if (rc || rt) {
        const ex = L.ref(it.ref);
        if (ex && ex.c === rc) { ex.t = rt; ex.vb = vb; }
        else { const same = S.lib.refs.find(x => x.v === it.v && x.c === rc && x.t === rt); if (same) it.ref = same.id; else { const nr = {id: 'r' + uid().slice(0, 8), v: it.v, c: rc, t: rt, u: '', vb}; S.lib.refs.push(nr); it.ref = nr.id; } }
        rebuildRefMap();
      }
      if (isNew) S.lib.items.push(it);
      markDirty('lib'); closeDrawer(); viewGuidelines(it.v); toast('Item saved');
    };
  });
}
const COLS = ['Code', 'Category', 'GMP Item', 'Primary Inspection Activity', 'Risk Factor', 'Inspected System', 'Essential GMP Element(s)', 'Inspected Area(s)', 'Product paths', 'Reference', 'Citation', 'Citation type', 'Active'];
function exportSet(ver) {
  if (!xlsxOk()) return;
  const rows = [COLS];
  for (const i of S.lib.items.filter(x => x.v === ver.id)) { const r = L.ref(i.ref) || {};
    rows.push([i.code, i.cat, i.q, S.lib.activities[i.act - 1], i.risk, L.sys(i.sys), i.el.map(e => e + '. ' + L.el(e)).join('; '), i.ar.map(L.area).join('; '), i.pa.length === 0 || i.pa.length === S.lib.paths.length ? 'ALL' : i.pa.map(p => pathLabel(L.path(p), true)).join('; '), r.c || '', r.t || '', r.vb === 0 ? 'Paraphrase - verify' : 'Verbatim', i.on ? 'Yes' : 'No']); }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet(rows, [14, 16, 80, 22, 10, 26, 40, 26, 40, 30, 60, 16, 7]), 'Item');
  XLSX.utils.book_append_sheet(wb, sheet([['ID', 'Path'], ...S.lib.paths.map(p => [p.id, pathLabel(p, true)])], [5, 90]), 'ProductPaths');
  XLSX.writeFile(wb, `Guidelines_${fileSafe(ver.name)}.xlsx`);
}
async function importSet(file) {
  if (!xlsxOk()) return;
  let wb; try { wb = XLSX.read(await file.arrayBuffer(), {type: 'array'}); } catch (e) { toast('Could not read that Excel file.'); return; }
  const ws = wb.Sheets['Item'] || wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, {defval: ''});
  if (!rows.length || !('GMP Item' in rows[0])) { toast('The first sheet needs a "GMP Item" column (use "Export this set to Excel" as a template).'); return; }
  const norm = s => String(s || '').toLowerCase().replace(/aspetic/g, 'aseptic').replace(/\s+/g, ' ').trim();
  const pathByLabel = new Map(); S.lib.paths.forEach(p => { pathByLabel.set(norm(pathLabel(p, true)), p.id); pathByLabel.set(norm(p.l.filter(Boolean).join(' > ')), p.id); });
  const findIdx = (list, s) => { s = String(s).trim(); const m = s.match(/^(\d+)\./); if (m) return +m[1]; const i = list.findIndex(x => norm(x) === norm(s)); return i >= 0 ? i + 1 : null; };
  const id = Math.max(0, ...S.lib.versions.map(v => v.id)) + 1;
  let n = 0, skipped = 0; const refKey = new Map();
  for (const r of rows) {
    if (!String(r['GMP Item']).trim()) continue;
    if (/reject|delete|remove|exclude|drop/i.test(r['Reviewer decision'] || '') || /^(no|false|0)$/i.test(String(r['Active'] || '').trim())) { skipped++; continue; }
    const pathsTxt = String(r['Product paths'] || '').trim();
    const pa = !pathsTxt || /^all$/i.test(pathsTxt) ? [] : pathsTxt.split(';').map(x => pathByLabel.get(norm(x))).filter(Boolean);
    const rc = String(r['Reference'] || '').trim(), rt = String(r['Citation'] || '').trim();
    let ref = '';
    if (rc || rt) { const k = rc + '\u0000' + rt; ref = refKey.get(k); if (!ref) { ref = 'v' + id + '-r' + refKey.size; refKey.set(k, ref); S.lib.refs.push({id: ref, v: id, c: rc, t: rt, u: '', vb: /paraphrase/i.test(r['Citation type'] || '') ? 0 : 1}); } }
    S.lib.items.push({id: 'v' + id + '-' + n, v: id, code: String(r['Code'] || '').trim() || (r['Category'] + ' ' + String(n + 1).padStart(3, '0')), cat: String(r['Category'] || 'General').trim(), q: String(r['GMP Item']).trim(),
      act: /site|tour/i.test(r['Primary Inspection Activity']) ? 2 : 1, risk: S.lib.risks.find(x => norm(x) === norm(r['Risk Factor'])) || 'Major',
      sys: findIdx(S.lib.systems, r['Inspected System']) || 5,
      el: String(r['Essential GMP Element(s)'] || '').split(';').map(x => x.trim()).filter(Boolean).map(x => findIdx(S.lib.elements, x)).filter(Boolean),
      ar: String(r['Inspected Area(s)'] || '').split(';').map(x => x.trim()).filter(Boolean).map(x => findIdx(S.lib.areas, x)).filter(Boolean),
      pa, ref, on: true});
    n++;
  }
  S.lib.versions.push({id, name: file.name.replace(/\.xlsx?$/i, ''), text: `Imported from ${file.name} on ${new Date().toLocaleDateString()}. ${n} items${skipped ? `, ${skipped} rows skipped (rejected or inactive)` : ''}.`, ready: true});
  rebuildRefMap(); markDirty('lib'); await flush();
  toast(`Imported ${n} items as a new guideline set${skipped ? `; ${skipped} rejected rows skipped` : ''}`);
  S.ui.g = null; location.hash = '#guidelines/' + id;
}

/* ---------- backup & sharing ---------- */
function viewData() {
  setMain(`<div><h1>Backup &amp; sharing</h1><p class="muted" style="margin:4px 0 0;max-width:75ch">Everything is stored in this browser on this device only. Nothing is sent anywhere. Make a backup at the end of each inspection day and keep it on a second drive.</p></div>
  ${KV.ok ? '' : '<div class="banner">This browser is blocking storage, so changes will be lost when the page closes. Open the app file directly in Chrome, Edge or Firefox, not in a private window.</div>'}
  <div class="grid2">
    <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Full backup</h2><p class="muted" style="margin:0;font-size:.86rem">Sites, inspectors, every inspection with photos, and your guideline edits, in one file.</p>
      <div class="row"><button class="btn primary" type="button" id="bk">Download backup</button><button class="btn" type="button" id="rs">Restore from a backup</button></div>
      <div id="rsc"></div></div>
    <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Working as a team</h2><p class="muted" style="margin:0;font-size:.86rem">Each inspector runs the app on their own laptop or tablet. At the end of the day, each downloads the inspection file (Report &amp; close tab) and the lead opens them under Inspections. Answers are merged; where two inspectors answered an item differently, the item is flagged as a merge conflict for the lead to settle.</p>
      <div class="row"><button class="btn" type="button" id="tf">Open an inspection file</button></div></div>
    <div class="panel" style="display:grid;gap:10px;align-content:start"><h2>Built-in checklists</h2><p class="muted" style="margin:0;font-size:.86rem">This app ships with the 2018 WHO set from your old app and the WHO/PIC/S Vaccine GMP 2026 draft. Restoring them removes your guideline edits; inspections are not affected.</p>
      <div class="row"><button class="btn danger" type="button" id="rg">Restore built-in guideline sets</button></div></div>
    <div class="panel" style="display:grid;gap:6px;align-content:start;font-size:.86rem"><h2>About</h2><div>GMP Inspection Workbench ${APP_VERSION}</div><div class="muted">${S.lib.items.length} checklist items and ${S.lib.refs.length} references in ${S.lib.versions.length} guideline sets. ${S.index.length} inspections and ${S.reg.sites.length} sites on this device.</div><div id="quota" class="muted"></div></div>
  </div>`);
  $('#bk').onclick = async () => {
    if (pending.size) await flush();
    const insps = []; for (const k of await KV.keys('insp:')) insps.push(await withPhotoData(await KV.get(k)));
    download(`GMP_Workbench_backup_${today()}.json`, JSON.stringify({kind: 'gmp-backup', app: APP_VERSION, exported: nowIso(), lib: S.lib, reg: S.reg, inspections: insps}), 'application/json');
    toast('Backup downloaded');
  };
  $('#rs').onclick = () => pickFile('.json', async f => {
    let d; try { d = JSON.parse(await readText(f)); } catch (e) { toast('That file is not a backup.'); return; }
    if (d.kind !== 'gmp-backup') { toast(d.kind === 'gmp-inspection' ? 'That is an inspection file. Open it under Inspections.' : 'That file is not a backup.'); return; }
    try { sanitizeLib(d.lib); (d.inspections || []).forEach(sanitizeInsp); if (!d.reg || !Array.isArray(d.reg.sites) || !Array.isArray(d.reg.inspectors)) throw new Error('no sites or inspectors'); d.reg.sites.forEach(x => checkId(x.id, 'site id')); d.reg.inspectors.forEach(x => checkId(x.id, 'inspector id')); }
    catch (e) { toast('This backup was refused because it contains invalid data (' + e.message + ').'); return; }
    $('#rsc').innerHTML = `<div class="confirm">Replace everything on this device with the backup from ${new Date(d.exported).toLocaleString()} (${d.inspections.length} inspections)? <button class="btn sm danger" type="button" id="rsy">Replace</button><button class="btn sm" type="button" id="rsn">Keep current data</button></div>`;
    $('#rsn').onclick = () => $('#rsc').innerHTML = '';
    $('#rsy').onclick = async () => {
      if (pending.size) await flush();
      for (const k of [...await KV.keys('insp:'), ...await KV.keys('ph:')]) await KV.del(k);
      S.lib = d.lib; S.reg = d.reg; S.index = []; S.cur = null;
      for (const i of d.inspections) { await storePhotoData(i); await KV.set('insp:' + i.id, i); updateIndex(i); }
      await KV.set('lib', S.lib); await KV.set('reg', S.reg); await KV.set('index', S.index);
      rebuildRefMap(); renderMe(); toast('Backup restored'); location.hash = '#dashboard';
    };
  });
  $('#tf').onclick = () => pickFile('.json', importTeamFile);
  $('#rg').onclick = e => armed(e.target, () => { S.lib = clone(SEED); rebuildRefMap(); markDirty('lib'); toast('Built-in guideline sets restored'); viewData(); });
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(q => { $('#quota').textContent = `Using ${(q.usage / 1048576).toFixed(1)} MB of about ${(q.quota / 1073741824).toFixed(1)} GB available to this browser.`; }).catch(() => {});
}

boot().catch(e => { console.error(e); setMain(`<div class="banner">The app could not start: ${esc(e.message)}</div>`); });
