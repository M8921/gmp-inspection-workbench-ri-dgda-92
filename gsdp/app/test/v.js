const {chromium} = require(process.env.NPM_ROOT + '/playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = process.argv[2], url = 'file://' + dir + '/GSDP_Inspection_Workbench.html';
  const b = await chromium.launch(); const ctx = await b.newContext({acceptDownloads: true});
  const p = await ctx.newPage(); const errs = []; let toasts = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('logToast', t => toasts.push(t));
  await p.addInitScript(() => new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.className === 'toast' && window.logToast(n.textContent)))).observe(document, {childList: true, subtree: true}));
  const idb = (code, a) => p.evaluate(code, a);
  const pick = async (sel, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(sel)]); await fc.setFiles(file); await p.waitForTimeout(2500); };
  await p.goto(url); await p.waitForTimeout(1500);
  // 2. restore backup from t.js (old format: photo data inline)
  await p.evaluate(() => location.hash = '#data'); await p.waitForTimeout(500);
  await pick('#rs', path.join(dir, fs.readdirSync(dir).find(f => f.startsWith('GSDP_Workbench_backup'))));
  await p.click('#rsy'); await p.waitForTimeout(3000); await p.reload(); await p.waitForTimeout(1500);
  const keys = await idb(() => new Promise(r => { const q = indexedDB.open('gsdp-inspection-workbench'); q.onsuccess = () => { const t = q.result.transaction('kv').objectStore('kv').getAllKeys(); t.onsuccess = () => r(t.result); }; }));

  const inspKey = keys.find(k => k.startsWith('insp:'));
  const rec = await idb(k => new Promise(r => { const q = indexedDB.open('gsdp-inspection-workbench'); q.onsuccess = () => { const t = q.result.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => r(t.result); }; }), inspKey);
  console.log('2 restore: ph keys', keys.filter(k => k.startsWith('ph:')).length, 'photo data inside record:', JSON.stringify(rec).includes('base64'));
  // 1. duplicate ref blocked
  await p.evaluate(() => location.hash = '#new'); await p.waitForTimeout(600);
  const sites = await p.$$eval('#nf-site option', o => o.map(x => x.value)); await p.selectOption('#nf-site', sites[1]);
  await p.fill('#nf-ref', 'GSDP/2026/001'); await p.click('#nf button[type=submit]'); await p.waitForTimeout(500);
  console.log('1 dup ref blocked:', p.url().endsWith('#new'), toasts.pop(), 'suggested ref was unique');
  // 3. photo shows after reload
  await p.evaluate(id => location.hash = '#insp/' + id, inspKey.slice(5)); await p.reload(); await p.waitForTimeout(2000);
  await p.selectOption('#f-st', 'D'); await p.waitForTimeout(500);
  const src = await p.$eval('[data-item] img[data-view]', i => i.src.slice(0, 22)).catch(e => 'none');
  console.log('3 photo after reload:', src);
  // 4. malicious team file refused
  const team = JSON.parse(fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => f.startsWith('Inspection_')))));
  const bad = JSON.parse(JSON.stringify(team)); bad.inspection.items[0].id = 'x" onmouseover="alert(1)';
  fs.writeFileSync('/tmp/bad.json', JSON.stringify(bad));
  const bad2 = JSON.parse(JSON.stringify(team)); bad2.inspection.photos[0].data = 'javascript:alert(1)'; bad2.inspection.items[0].risk = '<img src=x onerror=alert(1)>'; bad2.inspection.id = 'other1';
  fs.writeFileSync('/tmp/bad2.json', JSON.stringify(bad2));
  await p.evaluate(() => location.hash = '#inspections'); await p.waitForTimeout(500);
  await pick('#impInsp', '/tmp/bad.json'); console.log('4a bad id:', toasts.pop());
  await p.evaluate(() => location.hash = '#inspections'); await p.waitForTimeout(500);
  await pick('#impInsp', '/tmp/bad2.json'); console.log('4b bad photo/risk:', toasts.pop(), 'risk pill html has <img:', (await p.content()).includes('<img src="x"'));
  // 5. conflict: another inspector answered b2 Compliant later; also a tombstoned photo
  const c = JSON.parse(JSON.stringify(team)); const other = 'other-insp';
  c.inspectors.push({id: other, name: 'Second Inspector'}); c.by = other;
  const k2 = Object.keys(c.inspection.resp).find(k => c.inspection.resp[k].s === 'D');
  c.inspection.resp[k2] = {s: 'C', by: other, ts: '2099-01-01T00:00:00Z'};
  fs.writeFileSync('/tmp/c.json', JSON.stringify(c));
  await p.evaluate(() => location.hash = '#inspections'); await p.waitForTimeout(500);
  await pick('#impInsp', '/tmp/c.json'); console.log('5 merge:', toasts.pop());
  await p.selectOption('#f-st', 'conflict'); await p.waitForTimeout(500);
  console.log('  conflict cards', await p.$$eval('[data-item]', x => x.length), await p.$eval('[data-item] .banner', x => x.textContent.slice(0, 120)).catch(() => 'no banner'));
  await p.click('[data-item] button[data-keep]'); await p.waitForTimeout(400);
  console.log('  after keep: banner', await p.$$eval('[data-item] .banner', x => x.length), 'imgs', await p.$$eval('img[data-view]', x => x.length), await p.$$eval('img[data-view]', x => x.map(i=>i.src.slice(0,20))));
  // 6. delete photo then re-import old team file: photo must not return
  await p.selectOption('#f-st', ''); await p.selectOption('#f-st', 'D').catch(() => {}); await p.waitForTimeout(300);
  await p.selectOption('#f-st', ''); await p.waitForTimeout(300);
  const delb = await p.$('[data-delphoto]');
  if (delb) { await delb.click(); await p.waitForTimeout(200); await (await p.$('[data-delphoto]')).click().catch(()=>{}); await p.$$eval('button', bs => { const x = bs.find(b => /Delete|Yes|Confirm/.test(b.textContent) && b.closest('[data-item]')); x && x.click(); }); await p.waitForTimeout(600); }
  console.log('  del list', await idb(k => new Promise(r => { const q = indexedDB.open('gsdp-inspection-workbench'); q.onsuccess = () => { const t = q.result.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => r(t.result.del); }; }), inspKey));
  const before = await p.$$eval('img[data-view]', x => x.length);
  await p.evaluate(() => location.hash = '#inspections'); await p.waitForTimeout(500);
  await pick('#impInsp', path.join(dir, fs.readdirSync(dir).find(f => f.startsWith('Inspection_'))));
  await p.selectOption('#f-st', ''); await p.waitForTimeout(500);
  console.log('6 photos before re-import', before, 'after', await p.$$eval('img[data-view]', x => x.length));
  // 7. inspector on team cannot be deleted (lead check)
  console.log('ERRS', errs); await b.close();
})();
