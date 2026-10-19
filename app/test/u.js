const {chromium} = require(process.env.NPM_ROOT + '/playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://' + process.cwd() + '/old.html'); await p.waitForTimeout(2000);
console.log('old items', await p.evaluate(() => S.lib.items.length));
await p.goto('file://' + process.argv[2] + '/GMP_Inspection_Workbench.html'); await p.waitForTimeout(2000);
console.log('banner', !!(await p.$('#seedUpd')), await p.evaluate(() => S.lib.items.length));
await p.click('#seedUpd'); await p.waitForTimeout(1000);
console.log('after', await p.evaluate(() => [S.lib.items.length, S.lib.versions.map(v=>v.name)]), !!(await p.$('#seedUpd')), errs);
await b.close(); })();
