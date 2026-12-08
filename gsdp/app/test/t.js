const {chromium} = require(process.env.NPM_ROOT + '/playwright');
const path = require('path'); const fs = require('fs');
(async () => {
  const dir = process.argv[2];
  const b = await chromium.launch(); const ctx = await b.newContext({acceptDownloads: true, viewport: {width: 1280, height: 900}});
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto('file://' + dir + '/GSDP_Inspection_Workbench.html'); await p.waitForTimeout(1500);
  await p.screenshot({path: 'dash.png'});
  // add inspector
  await p.goto('file://' + dir + '/GSDP_Inspection_Workbench.html#inspectors'); await p.waitForTimeout(500);
  await p.click('#addins'); await p.fill('#i-name', 'Md. Mohid Islam'); await p.fill('#i-position', 'GDP Inspector'); await p.click('#if button[type=submit]'); await p.waitForTimeout(300);
  await p.selectOption('#meSel', {label: 'Md. Mohid Islam'});
  // new inspection
  await p.evaluate(() => location.hash = '#new'); await p.waitForTimeout(500);
  const sites = await p.$$eval('#nf-site option', o => o.map(x => x.value)); await p.selectOption('#nf-site', sites[1]);
  console.log('count', await p.textContent('#nf-count'), await p.textContent('#nf-split'));
  await p.screenshot({path: 'new.png', fullPage: true});
  await p.click('#nf button[type=submit]'); await p.waitForTimeout(800);
  await p.screenshot({path: 'insp.png'});
  // answer first 3 items
  const cards = await p.$$('[data-item]'); console.log('cards', cards.length);
  await p.click('[data-item]:nth-of-type(2) [data-s=C]').catch(e=>console.log('c1',e.message));
  let ids = await p.$$eval('[data-item]', c => c.map(x => x.dataset.item));
  await p.click(`[data-item="${ids[0]}"] button[data-s=C]`);
  await p.click(`[data-item="${ids[1]}"] button[data-s=D]`);
  await p.fill(`[data-item="${ids[1]}"] [data-def]`, 'Cold room 2 had not been temperature mapped since the racking was changed.');
  await p.click(`[data-item="${ids[1]}"] button[data-cls=Critical]`);
  console.log('req prefilled', (await p.inputValue(`[data-item="${ids[1]}"] [data-req]`)).slice(0, 80));
  await p.fill(`[data-item="${ids[1]}"] [data-ev]`, 'Mapping report MR-02 dated 12 Jan 2023 predates the new racking installed in June 2025 (change record CC-15).');
  await p.press(`[data-item="${ids[1]}"] [data-ev]`, 'Tab');
  await p.locator(`[data-item="${ids[1]}"]`).screenshot({path: 'card-red.png'});
  await p.setInputFiles(`[data-item="${ids[1]}"] [data-photo]`, path.join(process.cwd(), 'photo.jpg'));
  await p.waitForTimeout(800);
  await p.click(`[data-item="${ids[2]}"] button[data-s=NA]`);
  await p.screenshot({path: 'answered.png'});
  for (const t of ['deficiencies', 'coverage', 'evidence', 'report', 'details']) { await p.click(`.tabs a[href$="/${t}"]`); await p.waitForTimeout(400); await p.screenshot({path: `tab-${t}.png`, fullPage: t !== 'coverage'}); }
  await p.click('.tabs a[href$="/evidence"]'); await p.waitForTimeout(300); await p.click('[data-addrow=met]'); await p.fill('[data-row^="met:"] input[data-k=name]', 'Dr. QA Head'); await p.press('[data-row^="met:"] input[data-k=name]', 'Tab');
  await p.click('.tabs a[href$="/deficiencies"]'); await p.waitForTimeout(300); await p.click('#addx'); await p.waitForTimeout(300);
  await p.fill('#x-req', 'WHO TRS 1025 Annex 7, 12.8: premises should be protected against pests.'); await p.fill('#x-ev', 'Rodent droppings behind rack B4 in the basement; no pest control contract or bait map.'); await p.fill('#x-def', 'There was no pest control programme.'); await p.fill('#x-area', 'Premises');
  await p.click('#xf button[type=submit]'); await p.waitForTimeout(400); await p.screenshot({path: 'tab-red.png', fullPage: true});
  await p.click('.tabs a[href$="/report"]'); await p.waitForTimeout(300);
  await p.click('#o-draft'); await p.waitForTimeout(400); console.log('drafted', await p.evaluate(() => Object.keys(S.cur.report).filter(k => k.startsWith('sum:')).length));
  await p.fill('[data-r=activities]', 'Visited receiving, storage and dispatch areas.'); await p.press('[data-r=activities]', 'Tab');
  await p.evaluate(() => { document.querySelector('#print-area').innerHTML = reportHtml(S.cur, 'print'); document.querySelector('#print-area').style.display = 'block'; });
  await p.emulateMedia({media: 'print'}); await p.screenshot({path: 'report.png', fullPage: true}); await p.emulateMedia({media: 'screen'});
  await p.selectOption('[data-r=compliance]', {index: 2});
  const dl = async (sel) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); const f = path.join(process.cwd(), d.suggestedFilename()); await d.saveAs(f); console.log('dl', d.suggestedFilename(), fs.statSync(f).size); return f; };
  const wf = await dl('#o-word'); { const raw = fs.readFileSync(wf, 'utf8'); const b = raw.split('\r\n\r\n')[2].split('--')[0].replace(/\s/g, ''); const html = Buffer.from(b, 'base64').toString('utf8');
    console.log('word has', ['Part 1: General information', 'Part 2: Brief summary', 'Part 3: List of deficiencies', 'Requirement:', 'Evidence:', 'Deficiency:', 'Mapping report MR-02', 'Rodent droppings', '1.1.1', 'Minor'].map(k => k + '=' + html.includes(k)).join(' ')); } await dl('#o-capa'); await dl('#o-xlsx'); const team = await dl('#o-share');
  // guidelines + import
  await p.evaluate(() => location.hash = '#guidelines'); await p.waitForTimeout(600); await p.screenshot({path: 'guides.png'});
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#g-imp')]); await fc.setFiles(process.env.XLSX_IN); await p.waitForTimeout(4000);
  console.log('after import', await p.$eval('#g-ver', s => s.options[s.selectedIndex].text), await p.textContent('.pager span'));
  await p.evaluate(() => location.hash = '#data'); await p.waitForTimeout(400); await dl('#bk');
  await p.evaluate(() => location.hash = '#dashboard'); await p.waitForTimeout(400); await p.screenshot({path: 'dash2.png'});
  // reload persistence
  await p.reload(); await p.waitForTimeout(1500); console.log('index after reload', await p.evaluate(() => S.index.length), await p.evaluate(() => S.lib.versions.length));
  // mobile
  const m = await b.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}); const mp = await m.newPage(); mp.on('pageerror', e => errs.push('m ' + e.message));
  await mp.goto('file://' + dir + '/GSDP_Inspection_Workbench.html'); await mp.waitForTimeout(1500); await mp.screenshot({path: 'm-dash.png'});
  await mp.evaluate(() => location.hash = '#new'); await mp.waitForTimeout(500);
  console.log('mobile overflow', await mp.evaluate(() => document.documentElement.scrollWidth));
  console.log('ERRS', errs);
  await b.close();
})();
