"""Make the GSDP edition of the Workbench from the vaccine GMP app source.
usage: python3 variant.py <repo_root>
Reads app/src/app.js and app/src/shell.html, applies the GSDP wording and settings below, and writes
gsdp/app/GSDP_Inspection_Workbench.html (with gsdp/app/data.json and the shared SheetJS library inlined).
Every replacement must match, so a change in the GMP source that breaks one is reported instead of silently skipped."""
import sys, re
root = sys.argv[1]
app = open(f"{root}/app/src/app.js", encoding="utf-8").read()
shell = open(f"{root}/app/src/shell.html", encoding="utf-8").read()

A = [  # (old, new, expected count or None for >=1)
 ("/* GMP Inspection Workbench:", "/* GSDP Inspection Workbench (good storage and distribution practices edition):", 1),
 ("const APP_VERSION = '1.0 (2026-10)';", "const APP_VERSION = 'GSDP 1.0 (2026-12)';", 1),
 ("indexedDB.open('gmp-inspection-workbench', 1)", "indexedDB.open('gsdp-inspection-workbench', 1)", 1),
 ("'gmp-me'", "'gsdp-me'", None),
 ("'gmp-backup'", "'gsdp-backup'", None),
 ("'gmp-inspection'", "'gsdp-inspection'", None),
 ("position: 'Senior GMP Inspector'", "position: 'Senior GDP/GSDP Inspector'", 1),
 ("expertise: 'Vaccines, sterile products'", "expertise: 'Cold chain, wholesale distribution'", 1),
 ("company: 'Example Biologics Ltd (sample record)', name: 'Vaccine plant, Block B'", "company: 'Example Pharma Distributors Ltd (sample record)', name: 'Central warehouse and cold store'", 1),
 ("license: 'MFG-0000'", "license: 'DL-0000'", 1),
 ("activities: 'Bulk antigen (toxoid) production, formulation, aseptic filling of liquid vaccines'", "activities: 'Import, storage (ambient, 2-8 C cold rooms, -20 C freezers) and distribution of medicines and vaccines with own refrigerated vehicles'", 1),
 ("Deficiencies by GMP element", "Deficiencies by GSDP element", 1),
 ("against the 17 WHO essential GMP elements (TRS 986 Annex 2)", "against the essential GSDP elements (WHO TRS 1025 Annex 7, PIC/S PE 011-1)", 1),
 ("nextRef = `GMP/${yr}/", "nextRef = `GSDP/${yr}/", 1),
 ("using the product paths, areas, GMP elements, FDA systems and risk levels you tick", "using the storage conditions and activities, areas, GSDP elements, systems and risk levels you tick", 1),
 ("<label class=\"f\">Manufacturing site<select", "<label class=\"f\">Site (warehouse, distributor or store)<select", 1),
 ("['Routine (full)', 'Pre-licensing / pre-approval', 'Follow-up', 'CAPA verification', 'For-cause', 'WHO PQ-related', 'Variation / new line']",
  "['Routine (full)', 'Pre-licensing (new licence)', 'Licence renewal', 'Follow-up', 'CAPA verification', 'For-cause (complaint, excursion, falsified product)', 'Variation (new premises / cold store)', 'Vaccine cold chain (EPI) assessment']", 1),
 ("Products / blocks / lines in scope", "Premises, stores and product groups in scope", None),
 ("placeholder=\"e.g. DTP bulk antigen (Block B), aseptic filling line 2, QC laboratory\"", "placeholder=\"e.g. main warehouse, cold rooms 1-3, -20 C freezer room, 6 refrigerated vans\"", 1),
 ("<h3>Product paths (product-inherent risk)</h3>", "<h3>Storage conditions, special products and activities</h3>", 1),
 ("(p.paths || [10, 15])", "(p.paths || S.lib.paths.map(x => x.id))", 1),
 ("(p.areas || [1, 2, 3, 4])", "(p.areas || S.lib.areas.map((a, i) => i + 1))", 1),
 ("GMP elements and FDA systems (all ticked)", "GSDP elements and systems (all ticked)", 1),
 ("<h3>17 essential GMP elements (TRS 986 Annex 2)</h3>", "<h3>Essential GSDP elements</h3>", 1),
 ("(p.systems || [1, 2, 3, 4, 5, 6])", "(p.systems || S.lib.systems.map((e, i) => i + 1))", 1),
 ("<h3>FDA six systems</h3>", "<h3>Inspected systems</h3>", 1),
 ("x = x || {id: uid(), cls: 'Major', def: '', ref: '', el: [], sys: 5,", "x = x || {id: uid(), cls: 'Major', def: '', ref: '', el: [], sys: 1,", 1),
 ("Choose a manufacturing site first.", "Choose a site first.", 1),
 ("Tick more product paths, areas or risk levels.", "Tick more storage conditions/activities, areas or risk levels.", 1),
 ("aria-label=\"GMP element\">${opt('', 'All 17 GMP elements', f.el)}", "aria-label=\"GSDP element\">${opt('', 'All GSDP elements', f.el)}", 1),
 ("opt('', 'All six systems', f.sys)", "opt('', 'All systems', f.sys)", 1),
 ("then GMP element, as in the report", "then GSDP element, as in the report", 1),
 ("placeholder=\"e.g. WHO TRS 1044, Annex 2, 8.12\"", "placeholder=\"e.g. WHO TRS 1025 Annex 7, 12.36\"", 1),
 ("<label class=\"f\">FDA system<select id=\"x-sys\">", "<label class=\"f\">System<select id=\"x-sys\">", 1),
 ("font-weight:500\">GMP elements</div>", "font-weight:500\">GSDP elements</div>", 1),
 ("covTable('17 essential GMP elements (WHO TRS 986 Annex 2)'", "covTable('Essential GSDP elements (WHO TRS 1025 Annex 7, PIC/S PE 011-1)'", 1),
 ("covTable('FDA six-system model'", "covTable('Inspected systems'", 1),
 ("<div><b>Product paths:</b>", "<div><b>Storage conditions and activities:</b>", 1),
 ("Add items for more product paths or areas", "Add items for more storage conditions, activities or areas", 1),
 ("<div><h3>Product paths</h3>${checks('paths'", "<div><h3>Storage conditions and activities</h3>${checks('paths'", 1),
 ("acceptable level of compliance with GMP", "acceptable level of compliance with GSDP/GDP", 2),
 ("with GMP Inspection Workbench</p>", "with GSDP Inspection Workbench</p>", 1),
 ("margin:6pt 0 2pt\">GMP Inspection Report</h1>", "margin:6pt 0 2pt\">GSDP Inspection Report</h1>", 1),
 ("[['Manufacturer', esc(site.company)]", "[['Company (licence holder)', esc(site.company)]", 1),
 ("['Manufacturing licence no.', esc(site.license)]", "['Licence no.', esc(site.license)]", 1),
 ("['Product paths (risk category)', ", "['Storage conditions and activities', ", 1),
 ("<th style=\"${H}\">GMP element</th>", "<th style=\"${H}\">GSDP element</th>", 1),
 ("'Coverage by GMP element and system'", "'Coverage by GSDP element and system'", 1),
 ("Classified according to WHO and PIC/S PI 040-1 definitions: Critical, Major and Other.", "Classified by risk (WHO TRS 1025 Annex 7, 21.6) using Critical, Major and Other, with PIC/S PI 040-1 definitions applied by analogy.", 1),
 ("<title>GMP Inspection Report</title>", "<title>GSDP Inspection Report</title>", 1),
 ("'----=_GMPWB_'", "'----=_GSDPWB_'", 1),
 ("download(`GMP_Report_", "download(`GSDP_Report_", 1),
 ("'Guideline reference', 'GMP element', 'System'", "'Guideline reference', 'GSDP element', 'System'", 1),
 ("['Code', 'Category', 'GMP item', 'Activity', 'Risk', 'System', 'GMP element(s)'", "['Code', 'Category', 'GSDP item', 'Activity', 'Risk', 'System', 'GSDP element(s)'", 1),
 ("cov('GMP element', ", "cov('GSDP element', ", 1),
 ("'Company (marketing authorisation holder / manufacturer)'", "'Company (licence holder: importer, wholesaler, distributor or store)'", 1),
 ("fld('license', 'Manufacturing licence no.')", "fld('license', 'Drug/wholesale licence no.')", 1),
 ("'Manufacturing activities, blocks and dosage forms'", "'Activities, storage capacity (ambient, 2-8 C, frozen) and fleet'", 1),
 ("their links to GMP elements, systems, areas, product paths and references", "their links to GSDP elements, systems, areas, storage conditions/activities and references", 1),
 ("<th>GMP item</th>", "<th>GSDP item</th>", 1),
 ("GMP item (question)", "GSDP item (question)", 1),
 ("<h3>Essential GMP elements</h3>", "<h3>Essential GSDP elements</h3>", 1),
 ("<div><h3>Product paths</h3><p class=\"muted\" style=\"margin:0 0 4px;font-size:.8rem\">None ticked means the item applies to every product.</p>",
  "<div><h3>Storage conditions and activities</h3><p class=\"muted\" style=\"margin:0 0 4px;font-size:.8rem\">None ticked means the item applies to every site.</p>", 1),
 ("'GMP Item'", "'GSDP Item'", None),
 ("\"GMP Item\" column", "\"GSDP Item\" column", 1),
 ("'Essential GMP Element(s)'", "'Essential GSDP Element(s)'", None),
 ("This app ships with the 2018 WHO set from your old app and the WHO/PIC/S Vaccine GMP 2026 draft.", "This app ships with the WHO/PIC/S GSDP 2026 draft checklist (WHO TRS 1025 Annex 7, PIC/S PE 011-1 and PI 044-1, WHO TRS 961 Annex 9).", 1),
 ("<div>GMP Inspection Workbench ${APP_VERSION}</div>", "<div>GSDP Inspection Workbench ${APP_VERSION}</div>", 1),
 ("download(`GMP_Workbench_backup_", "download(`GSDP_Workbench_backup_", 1),
]
for old, new, n in A:
    k = app.count(old)
    if k == 0 or (n is not None and k != n):
        sys.exit(f"variant.py: expected {n or '>=1'} of {old!r}, found {k}")
    app = app.replace(old, new)

# product paths here are simple "group > label" pairs
app, k = re.subn(r"function pathLabel\(p, long\) \{.*?\n\}", "function pathLabel(p, long) {\n  if (!p) return '?';\n  const l = p.l.filter(Boolean);\n  return long ? l.join(' > ') : l[l.length - 1];\n}", app, count=1, flags=re.S)
assert k == 1, "pathLabel not found"
left = [m.group(0) for m in re.finditer(r".{0,40}\bGMP\b.{0,40}", app)]
if left: print("note: remaining GMP wording:", *left, sep="\n  ")

S = [("<title>GMP Inspection Workbench</title>", "<title>GSDP Inspection Workbench</title>", 1),
     ("<b id=\"topTitle\">GMP Inspection Workbench</b>", "<b id=\"topTitle\">GSDP Inspection Workbench</b>", 1),
     ("<div class=\"brand\"><b>GMP Inspection Workbench</b><span>WHO TRS · PIC/S · Vaccines &amp; biologicals</span></div>",
      "<div class=\"brand\"><b>GSDP Inspection Workbench</b><span>WHO TRS 1025 A7 · PIC/S GDP · Cold chain</span></div>", 1)]
for old, new, n in S:
    k = shell.count(old)
    if k != n: sys.exit(f"variant.py: expected {n} of {old!r} in shell.html, found {k}")
    shell = shell.replace(old, new)

seed = open(f"{root}/gsdp/app/data.json", encoding="utf-8").read().replace("</", "<\\/")
xl = open(f"{root}/app/lib/package/dist/xlsx.full.min.js", encoding="utf-8").read().replace("</script", "<\\/script")
out = shell.replace("/*SEED*/", seed, 1).replace("/*XLSX*/", xl, 1).replace("/*APP*/", app, 1)
open(f"{root}/gsdp/app/GSDP_Inspection_Workbench.html", "w", encoding="utf-8").write(out)
print(len(out), "bytes written")
