import csv,sys,openpyxl,collections
d=sys.argv[1]; out=sys.argv[2]
def rd(t): return list(csv.DictReader(open(f"{d}/{t}.tsv",encoding="utf-8"),delimiter="\t"))
refs={r["ID"]:r for r in rd("refCodes")}
el={r["ID"]:r["Essential GMP Element"] for r in rd("element")}
ar={r["ID"]:r["Inspected Area"] for r in rd("Area")}
ie=collections.defaultdict(list); [ie[r["ItemRef"]].append(el.get(r["ElementRef"],"")) for r in rd("Element_ItemID_ref")]
ia=collections.defaultdict(list); [ia[r["ItemRf"]].append(ar.get(r["AreaRef"],"")) for r in rd("Area_ItemID_ref")]
ip=collections.defaultdict(list)
for r in rd("Product_ItemID_ref"):
    k=str(int(float(r["ItemRef"]))) if r["ItemRef"] else ""; ip[k].append(" > ".join(x for x in [r["L2"],r["L3"],r["L4"],r["L5"]] if x))
wb=openpyxl.Workbook(); ws=wb.active; ws.title="Items_2018"
H=["ID","Code","Category","GMP Item","Activity","Risk","System","Elements","Areas","Product paths","Ref code","Citation (2018)","Old source","Current source (to fill)","Action (keep/revise/retire)","Reviewer comment"]
ws.append(H)
for r in rd("Item"):
    rf=refs.get(r["RefID"],{})
    ws.append([int(r["ID"]),r["Code"],r["Category"],r["GMP Item"],r["Primary Inspection Activity"],r["Risk Factor"],r["Inspected System"],"; ".join(ie[r["ID"]]),"; ".join(ia[r["ID"]]),"; ".join(sorted(set(ip[r["ID"]]))),rf.get("Reference",""),rf.get("Citation",""),"","","",""])
w2=wb.create_sheet("References_2018"); w2.append(["ID","Reference","Citation","URL"])
for r in rd("refCodes"): w2.append([int(r["ID"]),r["Reference"],r["Citation"],r["URL"]])
for s in (ws,w2):
    s.freeze_panes="A2"
    for c in s[1]: c.font=openpyxl.styles.Font(bold=True)
for col,wd in zip("ABCDEFGHIJKLMNOP",[6,14,12,70,18,9,22,30,20,40,30,70,18,24,16,30]): ws.column_dimensions[col].width=wd
for col,wd in zip("ABCD",[6,40,90,40]): w2.column_dimensions[col].width=wd
wb.save(out); print("ok")
