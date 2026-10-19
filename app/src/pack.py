import csv, json, sys, openpyxl
S=sys.argv[1]; out=sys.argv[2]
def tsv(name):
    with open(f"{S}/tsv/admin/{name}.tsv",encoding="utf-8") as f:
        return [{k.strip():(v or "").strip() for k,v in r.items() if k} for r in csv.DictReader(f,delimiter="\t")]
wb=openpyxl.load_workbook(f"{S}/out/Vaccine_GMP_Checklist_2026_DRAFT.xlsx",read_only=True)
def sheet(n):
    rows=list(wb[n].iter_rows(values_only=True)); h=rows[0]
    return [dict(zip(h,r)) for r in rows[1:] if r[0] is not None]
SYS=["Facilities & Equipment System","Laboratory Controls System","Materials System","Packaging and Labelling System","Pharmaceutical Quality System","Production System"]
RISK=["Critical","Major","Minor","Others"]; ACT=["Documentation Review","Site Tour (+ Layout Review)"]
paths=[]; pkey={}
for r in sheet("ProductPaths"):
    pid=int(r["ID"]); labels=[r[f"category{i}"] for i in range(1,6)]
    labels=[(l or "").replace("Aspetic","Aseptic") for l in labels]
    paths.append({"id":pid,"l":labels[1:],"new":r.get("Status")!="Existing"})
    pkey[tuple((r[f"category{i}"] or "") for i in range(1,6))]=pid
def idx(lst,v,d=None):
    v=(v or "").strip()
    return lst.index(v)+1 if v in lst else d
items=[]; refs=[]
# 2018 set
el18={}; ar18={}; pa18={}
for r in tsv("Element_ItemID_ref"): el18.setdefault(int(float(r["ItemRef"])),[]).append(int(float(r["ElementRef"])))
for r in tsv("Area_ItemID_ref"): ar18.setdefault(int(float(r["ItemRf"])),[]).append(int(float(r["AreaRef"])))
miss=0
for r in tsv("Product_ItemID_ref"):
    k=tuple(r[f"L{i}"] for i in range(1,6)); pid=pkey.get(k)
    if pid is None:
        # partial path (e.g. whole branch) -> all paths with matching prefix
        pre=tuple(x for x in k if x); ids=[v for kk,v in pkey.items() if kk[:len(pre)]==pre]
        if not ids: miss+=1
    else: ids=[pid]
    pa18.setdefault(int(float(r["ItemRef"])),set()).update(ids)
for r in tsv("refCodes"):
    refs.append({"id":"a"+r["ID"],"v":1,"c":r["Reference"],"t":r["Citation"],"u":r.get("URL",""),"vb":1})
for r in tsv("Item"):
    i=int(r["ID"])
    items.append({"id":"a%d"%i,"v":1,"code":r["Code"],"cat":r["Category"],"q":r["GMP Item"],"act":idx(ACT,r["Primary Inspection Activity"],1),
      "risk":r["Risk Factor"] or "Major","sys":idx(SYS,r["Inspected System"],5),"el":sorted(set(el18.get(i,[]))),"ar":sorted(set(ar18.get(i,[]))),
      "pa":sorted(pa18.get(i,[])),"ref":"a"+r["RefID"] if r["RefID"] else "","on":r["isActive"]!="false"})
# 2026 set
el26={};ar26={};pa26={}
for r in sheet("Element_ItemID_ref"): el26.setdefault(int(r["ItemRef"]),[]).append(int(r["ElementRef"]))
for r in sheet("Area_ItemID_ref"): ar26.setdefault(int(r["ItemRf"]),[]).append(int(r["AreaRef"]))
for r in sheet("Product_ItemID_ref"):
    k=tuple(r[f"L{i}"] or "" for i in range(1,6)); pa26.setdefault(int(r["ItemRef"]),set()).add(pkey[k])
for r in sheet("refCodes"):
    refs.append({"id":"b%s"%r["ID"],"v":2,"c":r["Reference"],"t":r["Citation"] or "","u":r["URL"] or "","vb":0 if "Paraphrase" in (r.get("Citation type") or "") else 1})
for r in sheet("Item"):
    i=int(r["ID"])
    items.append({"id":"b%d"%i,"v":2,"code":r["Code"],"cat":r["Category"],"q":r["GMP Item"],"act":idx(ACT,r["Primary Inspection Activity"],1),
      "risk":r["Risk Factor"],"sys":idx(SYS,r["Inspected System"],5),"el":sorted(set(el26.get(i,[]))),"ar":sorted(set(ar26.get(i,[]))),
      "pa":sorted(pa26.get(i,[])),"ref":"b%s"%r["RefID"],"on":True,"was":r["Replaces 2018 item(s)"] or ""})
dc=[[r["Topic"],r[list(r.keys())[1]]] for r in sheet("Deficiency_Classes")]
v18=tsv("Versions")[0]
data={"stamp":(sys.argv[3] if len(sys.argv)>3 else ""),"versions":[{"id":1,"name":"WHO Guidelines (2018)","text":v18["_text"],"ready":True},
  {"id":2,"name":"WHO/PIC/S Vaccine GMP 2026 (draft)","text":"WHO TRS up to 1067 and PIC/S PE 009-18 with related PI documents. Draft of 17 Oct 2026 plus second review of vaccine TRS (18 Oct 2026). Citations marked paraphrase need verification against the source.","ready":True}],
  "elements":[r["Essential GMP Element"] for r in tsv("element")],"systems":SYS,"risks":RISK,"activities":ACT,
  "areas":["Production","Quality Control","Distribution","Warehouse"],"paths":paths,"items":items,"refs":refs,"defClasses":dc}
json.dump(data,open(out,"w"),ensure_ascii=False,separators=(",",":"))
print(len(items),len(refs),"paths missing",miss, sum(1 for x in items if not x["pa"]),"no-path items", sum(1 for x in items if not x["el"]),"no-el")
