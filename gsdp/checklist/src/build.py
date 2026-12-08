"""Build the GSDP checklist outputs.
usage: python3 build.py <out_dir> <app_data_json> [stamp]
Writes <out_dir>/GSDP_Inspection_Checklist_2026_DRAFT.xlsx and .docx, and the app's built-in data.json."""
import sys, json, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clauses import C, SOURCES, AM_TABLES, code
from items import R, ELEMENTS, SYSTEMS, AREAS, PATHS
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill

out_dir, data_out = sys.argv[1], sys.argv[2]
stamp = sys.argv[3] if len(sys.argv) > 3 else ""
os.makedirs(out_dir, exist_ok=True)

PFX = {"General and licensing": "GEN", "Quality management": "QMS", "Quality risk management": "QRM", "Management review": "MRV",
       "Personnel": "PER", "Premises": "PRM", "Temperature and environment control": "TEC", "Cold chain storage": "CCS",
       "Equipment": "EQP", "Computerised systems": "CSV", "Qualification and validation": "QV", "Documentation": "DOC",
       "Supplier qualification": "SUP", "Customer qualification": "CUS", "Receipt": "REC", "Storage and stock control": "STO",
       "Destruction": "DES", "Picking and dispatch": "DIS", "Transportation": "TRN", "Containers and labelling": "PKG",
       "Complaints": "CMP", "Returns": "RET", "Recalls": "RCL", "Falsified products": "SF", "Outsourced activities": "OUT",
       "Self-inspection": "SI", "Import, export and repackaging": "IMP"}
ACT = ["Documentation Review", "Site Tour (+ Layout Review)"]
RISKS = ["Critical", "Major", "Minor", "Others"]

# check references
for r in R:
    for k in r["refs"]:
        assert k in C, ("missing clause", k)
    assert r["el"] and all(1 <= e <= len(ELEMENTS) for e in r["el"]), r["q"]
    assert all(1 <= a <= len(AREAS) for a in r["ar"]), r["q"]
    assert 1 <= r["sys"] <= len(SYSTEMS)

refs, refid = [], {}
items, seq = [], {}
for i, r in enumerate(R, 1):
    key = tuple(sorted(r["refs"], key=lambda k: ["A7", "GDP", "A9", "AM"].index(k.split()[0])))
    if key not in refid:
        refid[key] = "g%d" % (len(refs) + 1)
        refs.append({"id": refid[key], "v": 1, "c": "; ".join(code(k) for k in key),
                     "t": " | ".join(f"{code(k)}: {C[k]}" for k in key), "u": "", "vb": 0})
    p = PFX[r["cat"]]; seq[p] = seq.get(p, 0) + 1
    items.append({"id": "g%d" % i, "v": 1, "code": f"GSDP-{p}-{seq[p]:03d}", "cat": r["cat"], "q": r["q"], "act": r["act"], "risk": r["risk"],
                  "sys": r["sys"], "el": sorted(set(r["el"])), "ar": sorted(set(r["ar"])), "pa": sorted(set(r["pa"])), "ref": refid[key], "on": True})

dc = [["Source", "Classification used for GSDP findings. WHO TRS 1025 Annex 7 (21.6) allows observations to be ranked by risk; the PIC/S PI 040-1 GMP classification is applied by analogy. Paraphrased."],
      ["Critical", "Paraphrase: a deficiency that has caused, or creates a significant risk of, a product reaching patients that is harmful, ineffective, falsified or out of the legal supply chain (e.g. supply to unauthorised persons, no cold chain control for vaccines, falsified product not segregated). A combination of related major deficiencies may be critical."],
      ["Major", "Paraphrase: a non-critical deficiency that indicates a significant departure from GSP/GDP, may lead to quality loss or diversion, or shows the quality system is not working for an activity (e.g. no temperature mapping, missing supplier qualification, recall procedure not tested)."],
      ["Other (Minor)", "Paraphrase: a departure from GSP/GDP that cannot be classed as critical or major but still needs correction (e.g. document control or record-keeping lapses with no product impact)."]]
version_text = ("WHO TRS 1025 Annex 7 (2020) Good storage and distribution practices for medical products; PIC/S PE 011-1 (2014) Guide to GDP; "
                "PIC/S PI 044-1 (2023) GDP inspection aide-memoire; WHO TRS 961 Annex 9 (2011) storage and transport of time- and temperature-sensitive products. "
                "All citations are paraphrased and should be verified against the source before quoting.")
data = {"stamp": stamp, "red": True, "reportStyle": "gsdp", "versions": [{"id": 1, "name": "WHO/PIC/S GSDP 2026 (draft)", "text": version_text, "ready": True}],
        "elements": ELEMENTS, "systems": SYSTEMS, "risks": RISKS, "activities": ACT, "areas": AREAS,
        "paths": [{"id": i, "l": l, "new": False} for i, l in PATHS], "items": items, "refs": refs, "defClasses": dc}
json.dump(data, open(data_out, "w"), ensure_ascii=False, separators=(",", ":"))

# ---------- workbook (first sheet uses the app's import layout) ----------
pl = {i: " > ".join(l) for i, l in PATHS}
COLS = ["Code", "Category", "GSDP Item", "Primary Inspection Activity", "Risk Factor", "Inspected System", "Essential GSDP Element(s)",
        "Inspected Area(s)", "Product paths", "Reference", "Citation", "Citation type", "Active", "Reviewer decision", "Reviewer comment"]
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Item"
ws.append(COLS)
rmap = {x["id"]: x for x in refs}
for it in items:
    rf = rmap[it["ref"]]
    ws.append([it["code"], it["cat"], it["q"], ACT[it["act"] - 1], it["risk"], SYSTEMS[it["sys"] - 1],
               "; ".join(f"{e}. {ELEMENTS[e-1]}" for e in it["el"]), "; ".join(AREAS[a - 1] for a in it["ar"]) or "",
               "ALL" if not it["pa"] else "; ".join(pl[p] for p in it["pa"]), rf["c"], rf["t"], "Paraphrase - verify", "Yes", "", ""])
def style(ws, widths):
    for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="145A74"); c.alignment = Alignment(wrap_text=True, vertical="top")
    for i, w in enumerate(widths): ws.column_dimensions[openpyxl.utils.get_column_letter(i + 1)].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row: c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = "A2"; ws.auto_filter.ref = ws.dimensions
style(ws, [16, 18, 70, 18, 9, 22, 34, 26, 30, 34, 70, 14, 7, 14, 30])
ws2 = wb.create_sheet("ProductPaths"); ws2.append(["ID", "Path"]); [ws2.append([i, pl[i]]) for i, _ in PATHS]; style(ws2, [5, 90])
ws3 = wb.create_sheet("Elements"); ws3.append(["No.", "Essential GSDP element", "Items"])
for n, e in enumerate(ELEMENTS, 1): ws3.append([n, e, sum(1 for x in items if n in x["el"])])
style(ws3, [5, 60, 8])
ws4 = wb.create_sheet("Clause register"); ws4.append(["Clause", "Paraphrase", "Used by items"])
use = {}
for r, it in zip(R, items):
    for k in r["refs"]: use.setdefault(k, []).append(it["code"])
for k in C: ws4.append([code(k), C[k], ", ".join(use.get(k, []))])
style(ws4, [36, 90, 40])
ws5 = wb.create_sheet("Sources"); ws5.append(["Short name", "Document", "Link"])
for s in SOURCES.values(): ws5.append(list(s))
style(ws5, [22, 90, 50])
ws6 = wb.create_sheet("Deficiency_Classes"); ws6.append(["Topic", "Text"]); [ws6.append(x) for x in dc]; style(ws6, [16, 110])
ws7 = wb.create_sheet("Read me"); ws7.append(["Note"])
for t in ["Draft GSDP inspection checklist, December 2026. Built from WHO TRS 1025 Annex 7, PIC/S PE 011-1, PIC/S PI 044-1 and WHO TRS 961 Annex 9.",
          "All guideline text is paraphrased, not quoted. Check each citation against the source document before using it in a report.",
          "Mark each row in 'Reviewer decision' (Accept / Edit / Reject). The Workbench app imports this sheet with Guidelines > Import set from Excel and skips rows marked Reject or Delete.",
          "Empty 'Inspected Area(s)' means every area; 'ALL' in Product paths means the item applies to every storage condition and activity.",
          "Unused clauses in the Clause register are kept for reference (for example inspection process clauses 21.x addressed to the inspectorate)."]: ws7.append([t])
style(ws7, [140])
wb.move_sheet("Read me", offset=-(len(wb.sheetnames) - 1)); wb.active = 1
xlsx = os.path.join(out_dir, "GSDP_Inspection_Checklist_2026_DRAFT.xlsx"); wb.save(xlsx)

# ---------- printable Word checklist ----------
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.section import WD_ORIENT
d = Document(); s = d.sections[0]; s.orientation = WD_ORIENT.LANDSCAPE; s.page_width, s.page_height = s.page_height, s.page_width
for m in ("left_margin", "right_margin", "top_margin", "bottom_margin"): setattr(s, m, Cm(1.5))
d.styles["Normal"].font.name = "Calibri"; d.styles["Normal"].font.size = Pt(9)
d.add_heading("GSDP Inspection Checklist (draft, December 2026)", 0)
d.add_paragraph("Good storage and distribution practices for medical products, including vaccines and other cold chain products. "
                "Sources: " + "; ".join(v[1] for v in SOURCES.values()))
d.add_paragraph("Guideline text is paraphrased. Verify each citation against the source before quoting it. "
                "Result: C = compliant, D = deficiency, NA = not applicable. Risk is the default classification if the item is found deficient.")
cats = []
for it in items:
    if it["cat"] not in cats: cats.append(it["cat"])
for cat in cats:
    d.add_heading(cat, 2)
    rows = [x for x in items if x["cat"] == cat]
    t = d.add_table(rows=1, cols=6); t.style = "Table Grid"
    for c, h in zip(t.rows[0].cells, ["Code", "Item", "Risk", "Reference", "Result", "Observation / evidence"]):
        c.text = h; c.paragraphs[0].runs[0].bold = True
    for x in rows:
        c = t.add_row().cells
        c[0].text = x["code"]; c[1].text = x["q"] + ("  [" + ", ".join(pl[p].split(" > ")[1] for p in x["pa"]) + "]" if x["pa"] else "")
        c[2].text = x["risk"]; c[3].text = rmap[x["ref"]]["c"]; c[4].text = ""; c[5].text = ""
    for row in t.rows:
        for w, cell in zip([Cm(2.6), Cm(10.5), Cm(1.5), Cm(5), Cm(1.4), Cm(5.5)], row.cells): cell.width = w
docx = os.path.join(out_dir, "GSDP_Inspection_Checklist_2026_DRAFT.docx"); d.save(docx)
from collections import Counter
print(len(items), "items", len(refs), "refs", Counter(x["risk"] for x in items), "cold-only", sum(1 for x in items if x["pa"] and set(x["pa"]) <= {2, 3, 4, 7, 8}))
