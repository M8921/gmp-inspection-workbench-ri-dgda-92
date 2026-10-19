"""Merge agent drafts into the app-shaped workbook (xlsx) and Word tables (docx)."""
import csv, glob, json, re, sys, collections
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill
import docx
from docx.shared import Pt, Cm
from docx.enum.section import WD_ORIENT

S = sys.argv[1]
OUT = sys.argv[2]          # output dir
VERSION_ID = 2
VERSION_NAME = "WHO/PIC/S Vaccine GMP 2026"

ELEMENTS = {1: "Pharmaceutical Quality System (including QRM & PQR)", 2: "GMP for Pharmaceutical Products (including GDP, GSP, etc)",
            3: "Sanitation and Hygiene", 4: "Qualification and Validation", 5: "Complaints", 6: "Product Recall",
            7: "Contract Production, Analysis and Other Activities", 8: "Self Inspection, Quality Audits and Suppliers' Approval",
            9: "Personnel", 10: "Training", 11: "Personal Hygiene", 12: "Premises", 13: "Equipment", 14: "Materials",
            15: "Documentation", 16: "Good Practices in Production", 17: "Good Practices in Quality Control"}
SYSTEMS = {1: "Facilities & Equipment System", 2: "Laboratory Controls System", 3: "Materials System",
           4: "Packaging and Labelling System", 5: "Pharmaceutical Quality System", 6: "Production System"}
ACTIVITIES = {1: "Documentation Review", 2: "Site Tour (+ Layout Review)"}
AREAS = {1: "Production", 2: "Quality Control", 3: "Distribution", 4: "Warehouse"}
RISKS = ["Critical", "Major", "Minor", "Others"]
PATHS = {2: ["Chemical", "Chemical Drug Product", "Sterile", "Terminal Sterilization"],
         3: ["Chemical", "Chemical Drug Product", "Sterile", "Aspetic Processing"],
         4: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "Vaccine-Live"],
         5: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "BSL-3 or BSL-4"],
         6: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "BSL-2"],
         7: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "Killed"],
         8: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "Recombinant"],
         9: ["Biological", "Biological Drug Substance", "Drug Substance-Blood and Plasma Derived Product", ""],
         10: ["Biological", "Biological Drug Product", "Drug Product-Vaccine", "Non Live"],
         11: ["Chemical", "Chemical Drug Product", "Non Sterile", ""],
         12: ["Biological", "Biological Drug Product", "Drug Product-Blood and Plasma Derived Products", ""],
         13: ["Biological", "Biological Drug Product", "Drug Product-Vaccine", "Live"],
         14: ["Chemical", "Chemical Drug Substance", "API", ""],
         15: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "Toxoid / Polysaccharide-Conjugate"],
         16: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "mRNA / Nucleic Acid"],
         17: ["Biological", "Biological Drug Substance", "Drug Substance-Vaccine", "Viral Vector"]}
GROUPS = {"ALL": list(range(2, 18)), "STERILE": [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 17],
          "ASEPTIC": [3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 17], "BIO": [4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 16, 17],
          "VAX": [4, 5, 6, 7, 8, 10, 13, 15, 16, 17], "VAX_DS": [4, 5, 6, 7, 8, 15, 16, 17], "VAX_DP": [10, 13], "LIVE": [4, 13]}
CAT_ORDER = ["Basic", "PQS", "QRM", "Data Integrity", "Sterile", "HVAC", "Water", "Validation", "Cleaning Validation",
             "QC", "Microbiological QC", "Biological", "Cell Substrates", "Vaccine General", "Lot Release", "Stability"]


def norm_ws(s):
    s = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", s or "")
    return re.sub(r"\s+", " ", s).strip()


def paths_of(codes):
    out = set()
    for c in codes or []:
        if isinstance(c, int) or (isinstance(c, str) and c.isdigit()):
            out.add(int(c))
        elif str(c).upper() in GROUPS:
            out.update(GROUPS[str(c).upper()])
    return sorted(p for p in out if p in PATHS) or GROUPS["ALL"]


def clause_key(c):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", str(c))]


drafts = []
for f in sorted(glob.glob(f"{S}/drafts/*.json")):
    d = json.load(open(f, encoding="utf-8"))
    drafts.append(d)

# ---- OPV: re-cite TRS 980 A2 items to the revised TRS 1045 A2 (B6 recite list)
RECITE = {}
_ex = {r["code"]: r["item"] for r in csv.DictReader(open(f"{S}/work/existing_items.tsv", encoding="utf-8"), delimiter="\t")} if glob.glob(f"{S}/work/existing_items.tsv") else {}
for d in drafts:
    for r in d.get("recite", []) or []:
        txt = r.get("item") or _ex.get(r.get("code", ""), "")
        if txt:
            RECITE[re.sub(r"\W", "", txt.lower())] = r
for d in drafts:
    keep = []
    for it in d.get("items", []):
        r = RECITE.get(re.sub(r"\W", "", str(it.get("item", "")).lower()))
        if r and "980, Annex 2" in str((it.get("ref") or {}).get("doc", "")):
            if r["status"] == "dropped":
                continue
            note = "" if r["status"] == "same" else f" [Revised in TRS 1045 A2: {r['status'].replace('changed: ', '')}]"
            it["ref"] = {"doc": "WHO TRS 1045, Annex 2", "clause": r["new_clause"], "citation": r["citation"] + note, "verbatim": False}
        keep.append(it)
    d["items"] = keep

# ---- items & references
refs = {}       # (doc, clause) -> dict
items = []
warnings = []
for d in drafts:
    for it in d.get("items", []):
        r = it.get("ref") or {}
        doc, clause = norm_ws(r.get("doc")), norm_ws(str(r.get("clause", "")))
        if not doc or not it.get("item"):
            warnings.append(f"{d.get('tag')}: item without doc/text: {it.get('item','')[:60]}")
            continue
        key = (doc, clause)
        cit = norm_ws(r.get("citation"))
        verb = bool(r.get("verbatim", True))
        if key not in refs or len(cit) > len(refs[key]["citation"]):
            refs[key] = {"doc": doc, "clause": clause, "citation": cit, "verbatim": verb}
        risk = it.get("risk") if it.get("risk") in RISKS else "Major"
        cat = norm_ws(it.get("category")) or "Basic"
        cat = {"Vaccine-Polio Containment": "Vaccine-Polio containment", "Vaccine-Yellow Fever": "Vaccine-YF"}.get(cat, cat)
        items.append({"tag": d.get("tag"), "category": cat, "item": norm_ws(it["item"]),
                      "activity": int(it.get("activity") or 1), "risk": risk, "system": int(it.get("system") or 5),
                      "elements": sorted({int(e) for e in it.get("elements") or [] if int(e) in ELEMENTS}) or [1],
                      "areas": sorted({int(a) for a in it.get("areas") or [] if int(a) in AREAS}) or [1],
                      "paths": paths_of(it.get("paths")), "key": key, "old_ids": it.get("old_ids") or []})

# de-duplicate identical question text
seen, dedup = set(), []
for it in items:
    k = re.sub(r"\W", "", it["item"].lower())
    if k in seen:
        continue
    seen.add(k)
    dedup.append(it)
items = dedup

# reference IDs ordered by doc then clause
ref_list = sorted(refs.values(), key=lambda r: (r["doc"], clause_key(r["clause"])))
for i, r in enumerate(ref_list, 1):
    r["id"] = i
    r["reference"] = f"{r['doc']}, {r['clause']}" if r["clause"] else r["doc"]

# order items: by category order, then reference order
def cat_rank(c):
    return (CAT_ORDER.index(c) if c in CAT_ORDER else len(CAT_ORDER), c)
items.sort(key=lambda it: (cat_rank(it["category"]), refs[it["key"]]["id"]))
counter = collections.Counter()
for i, it in enumerate(items, 1):
    it["id"] = i
    counter[it["category"]] += 1
    it["code"] = f"{it['category']} {counter[it['category']]:03d}"
    it["refid"] = refs[it["key"]]["id"]

# ---- crosswalk
old = {r["ID"]: r for r in csv.DictReader(open(f"{S}/tsv/admin/Item.tsv", encoding="utf-8"), delimiter="\t")}
oldref = {r["ID"]: r for r in csv.DictReader(open(f"{S}/tsv/admin/refCodes.tsv", encoding="utf-8"), delimiter="\t")}
new_by_old = collections.defaultdict(list)
for it in items:
    for o in it["old_ids"]:
        new_by_old[str(o)].append(it["code"])
cw = {}
for d in drafts:
    for c in d.get("crosswalk", []):
        cw[str(c.get("old_id"))] = c

code_of = {it["item"][:60]: it["code"] for it in items}
def find(pred):
    return next((it["code"] for it in items if pred(it)), None)
MOVES = {
    "54": lambda it: it["category"] == "Biological" and "dedicated production areas" in it["item"].lower(),
    "55": lambda it: it["category"] == "Biological" and "live organisms and spores removed" in it["item"].lower(),
    "162": lambda it: "pure steam used for direct sterilization" in it["item"].lower(),
    "383": lambda it: it["category"] == "Biological" and "tests involving animals" in it["item"].lower(),
}
hv = [it["code"] for it in items if it["category"] == "HVAC"]
for oid in list(old):
    if new_by_old.get(oid) or cw.get(oid, {}).get("action") != "moved":
        continue
    if oid in MOVES and find(MOVES[oid]):
        new_by_old[oid] = [find(MOVES[oid])]
    elif 298 <= int(oid) <= 310 and hv:
        new_by_old[oid] = [f"{hv[0]} to {hv[-1]} (HVAC section)"]
    elif oid == "10":
        new_by_old[oid] = ["QC method-validation items (TRS 1052 A4)"]

# ---- workbook
wb = openpyxl.Workbook()
bold = Font(bold=True, color="FFFFFF")
fill = PatternFill("solid", fgColor="1F4E78")
wrap = Alignment(wrap_text=True, vertical="top")


def sheet(name, header, rows, widths):
    ws = wb.create_sheet(name)
    ws.append(header)
    for c in ws[1]:
        c.font, c.fill, c.alignment = bold, fill, Alignment(wrap_text=True, vertical="center")
    for r in rows:
        ws.append(r)
    for i, w in enumerate(widths):
        ws.column_dimensions[openpyxl.utils.get_column_letter(i + 1)].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = wrap
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    return ws


wb.remove(wb.active)
import os
PREV = {}
if os.path.exists(f"{S}/out/prev_17oct.xlsx"):
    _ws = openpyxl.load_workbook(f"{S}/out/prev_17oct.xlsx", read_only=True)["Item"]
    for _r in _ws.iter_rows(min_row=2, values_only=True):
        PREV[re.sub(r"\W", "", str(_r[4]).lower())] = _r[1]
def prev_code(it):
    return PREV.get(re.sub(r"\W", "", it["item"].lower()), "")
sheet("Item", ["ID", "Code", "Version_ID", "Category", "GMP Item", "Primary Inspection Activity", "Risk Factor",
               "Inspected System", "RefID", "Essential GMP Element(s)", "Inspected Area(s)", "Product paths",
               "Reference", "Citation", "Citation type", "Replaces 2018 item(s)", "Reviewer decision", "Reviewer comment", "Added in", "Code in 17 Oct draft"],
      [[it["id"], it["code"], VERSION_ID, it["category"], it["item"], ACTIVITIES.get(it["activity"], ACTIVITIES[1]), it["risk"],
        SYSTEMS.get(it["system"], SYSTEMS[5]), it["refid"], "; ".join(f"{e}. {ELEMENTS[e]}" for e in it["elements"]),
        "; ".join(AREAS[a] for a in it["areas"]),
        "ALL" if it["paths"] == GROUPS["ALL"] else "; ".join(" > ".join(x for x in PATHS[p] if x) for p in it["paths"]),
        refs[it["key"]]["reference"], refs[it["key"]]["citation"], "Verbatim" if refs[it["key"]]["verbatim"] else "Paraphrase - verify",
        ", ".join(old[str(o)]["Code"] for o in it["old_ids"] if str(o) in old), "", "",
        "Second review (18 Oct)" if str(it["tag"]).startswith("B") else "First draft (17 Oct)", prev_code(it)] for it in items],
      [6, 16, 8, 16, 60, 18, 9, 22, 7, 34, 18, 34, 26, 70, 12, 18, 14, 30])
sheet("refCodes", ["ID", "Reference", "Citation", "URL", "GMPRefID", "Citation type"],
      [[r["id"], r["reference"], r["citation"], "", 1, "Verbatim" if r["verbatim"] else "Paraphrase - verify"] for r in ref_list],
      [6, 34, 100, 20, 9, 14])
sheet("Element_ItemID_ref", ["ItemRef", "ElementRef", "Essential GMP Element"],
      [[it["id"], e, ELEMENTS[e]] for it in items for e in it["elements"]], [8, 10, 50])
sheet("Area_ItemID_ref", ["ItemRf", "AreaRef", "Inspected Area"],
      [[it["id"], a, AREAS[a]] for it in items for a in it["areas"]], [8, 8, 20])
sheet("Product_ItemID_ref", ["ItemRef", "L1", "L2", "L3", "L4", "L5"],
      [[it["id"], "Inspected Medicinal Product"] + PATHS[p] for it in items for p in it["paths"]], [8, 26, 12, 26, 40, 30])
sheet("ProductPaths", ["ID", "category1", "category2", "category3", "category4", "category5", "Status"],
      [[p, "Inspected Medicinal Product"] + v + (["New (proposed)"] if p >= 15 else ["Existing"]) for p, v in PATHS.items()],
      [5, 26, 12, 26, 40, 32, 14])
sheet("Crosswalk_2018", ["2018 ID", "2018 Code", "2018 GMP Item", "2018 Reference", "Action", "New item(s)", "Note"],
      [[int(i), o["Code"], o["GMP Item"], oldref.get(o["RefID"], {}).get("Reference", ""),
        (cw.get(i, {}).get("action") or ("mapped" if new_by_old.get(i) else "not mapped")),
        ", ".join(new_by_old.get(i, [])), cw.get(i, {}).get("note", "")] for i, o in sorted(old.items(), key=lambda x: int(x[0]))],
      [7, 14, 60, 34, 10, 26, 50])
summary = collections.Counter((it["category"], it["risk"]) for it in items)
cats = sorted({c for c, _ in summary}, key=cat_rank)
sheet("Summary", ["Category"] + RISKS + ["Total"],
      [[c] + [summary[(c, r)] for r in RISKS] + [sum(summary[(c, r)] for r in RISKS)] for c in cats] +
      [["Total"] + [sum(summary[(c, r)] for c in cats) for r in RISKS] + [len(items)]], [26, 9, 9, 9, 9, 9])
docs = collections.Counter(r["doc"] for r in ref_list)
sheet("Sources", ["Document", "Citations", "Verbatim?"],
      [[d, n, "Yes" if all(r["verbatim"] for r in ref_list if r["doc"] == d) else "Partly/No - verify"] for d, n in sorted(docs.items())],
      [50, 10, 18])
sys.path.insert(0, f"{S}/src")
from register import REGISTER, PICS_REGISTER
cited_raw = " ".join(r["doc"] for r in ref_list)
cited = {re.sub(r"\D", "", r["doc"].split("Annex")[0]) + "/" + re.sub(r"\D", "", r["doc"].split("Annex")[-1])
         for r in ref_list if "TRS" in r["doc"] and "Annex" in r["doc"]}
sheet("TRS_Register", ["TRS", "Annex", "Year", "Title", "Decision", "Covered as / reason", "Items cite it?"],
      [[t, a, y, ti, dec, why, ("Yes" if (f"{t}/{a}" in cited or (t in ("2024", "2025") and f"ECBS {t}" in cited_raw) or (t, a) == ("996", "3")) else ("-" if dec.startswith("Excluded") else "Not yet"))]
       for t, a, y, ti, dec, why in REGISTER], [10, 7, 6, 60, 22, 46, 12])
sheet("PICS_Register", ["Document", "Part", "Year", "Title", "Decision", "Covered as / reason"],
      [list(r) for r in PICS_REGISTER], [26, 22, 6, 50, 22, 50])
p2 = [[d.get("tag"), r.get("doc", ""), r.get("title", ""), r.get("year", ""), r.get("status", ""), r.get("existing_items", ""), r.get("added", ""),
       r.get("sections_reviewed", "") if isinstance(r.get("sections_reviewed"), str) else json.dumps(r.get("sections_reviewed"), ensure_ascii=False),
       r.get("note", "")] for d in drafts for r in d.get("review", []) or []]
p2 += [[d.get("tag"), u.get("doc", ""), "", "", "NOT REACHED", "", 0, "", u.get("reason", "")] for d in drafts if d.get("tag", "").startswith("B") for u in d.get("unreached", []) or []]
if p2:
    sheet("Second_Review", ["Pass", "Document", "Title", "Year", "Status", "Items already covering it", "Items added", "Sections reviewed", "Note"],
          p2, [6, 30, 50, 6, 22, 10, 10, 40, 60])
dc = next((d.get("deficiency_classification") for d in drafts if d.get("deficiency_classification")), None)
if dc:
    rows = [["Source", dc.get("source", "")]] + [[k, v] for k, v in (dc.get("definitions") or {}).items()]
    rows += [["Process", p] for p in dc.get("process", [])]
    for k in ("upgrade_downgrade_factors", "appendix2_factors", "examples_critical", "examples_major", "mapping_to_checklist_risk", "note"):
        v = dc.get(k)
        if isinstance(v, list):
            rows += [[k, x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)] for x in v]
        elif v:
            rows.append([k, v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)])
    sheet("Deficiency_Classes", ["Topic", "PIC/S PI 040-1 (paraphrase)"], rows, [26, 120])
wb.move_sheet("Summary", offset=-len(wb.sheetnames) + 1)
wb.save(f"{OUT}/Vaccine_GMP_Checklist_2026_DRAFT.xlsx")

# ---- Word version, same layout as the user's "TRS GMP INSPECTION ADMIN.docx"
doc = docx.Document()
sec = doc.sections[0]
sec.orientation = WD_ORIENT.LANDSCAPE
sec.page_width, sec.page_height = sec.page_height, sec.page_width
for m in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
    setattr(sec, m, Cm(1.5))
st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(8)
doc.add_heading(f"{VERSION_NAME}: draft for review", 1)
doc.add_paragraph(f"{len(items)} items, {len(ref_list)} references. Citations marked 'P' are paraphrased from web summaries and must be verified against the source PDF.")


def table(title, header, rows, widths):
    doc.add_heading(title, 2)
    t = doc.add_table(rows=1, cols=len(header))
    t.style = "Table Grid"
    for i, h in enumerate(header):
        t.rows[0].cells[i].text = h
        t.rows[0].cells[i].paragraphs[0].runs[0].bold = True
    for r in rows:
        cells = t.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = str(v)
    for row in t.rows:
        for i, w in enumerate(widths):
            row.cells[i].width = Cm(w)


table("Item", ["ID", "Code", "Version_ID", "Category", "GMP Item", "Primary Inspection Activity", "Risk Factor", "Inspected System", "RefID"],
      [[it["id"], it["code"], VERSION_ID, it["category"], it["item"], ACTIVITIES.get(it["activity"]), it["risk"], SYSTEMS.get(it["system"]), it["refid"]] for it in items],
      [1.0, 2.6, 1.2, 2.4, 9.5, 2.6, 1.6, 3.0, 1.0])
doc.add_page_break()
table("refCodes", ["ID", "Reference", "Citation"],
      [[r["id"], r["reference"] + ("" if r["verbatim"] else " (P)"), r["citation"]] for r in ref_list], [1.0, 6.0, 18.0])
doc.save(f"{OUT}/Vaccine_GMP_Checklist_2026_DRAFT.docx")

print(json.dumps({"items": len(items), "refs": len(ref_list), "by_cat": dict(collections.Counter(it["category"] for it in items)),
                  "paraphrased_refs": sum(not r["verbatim"] for r in ref_list),
                  "old_unmapped": sum(1 for i in old if not new_by_old.get(i) and i not in cw), "warnings": warnings[:20]}, indent=1))
