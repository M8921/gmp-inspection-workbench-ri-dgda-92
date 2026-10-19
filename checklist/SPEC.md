# Drafting spec: updated GMP inspection checklist (vaccine manufacturing sites), 2026

You are drafting checklist items for a regulator's GMP inspection database (WHO-based, used by a national GMP inspector for vaccines/biologics). Output goes into an Access DB, so follow the schema exactly.

Working dirs:
- Source texts (pdftotext output): /tmp/claude-0/-home-claude/a77277c9-b957-5f8a-bedb-f4d2d8cb7f0f/scratchpad/txt/
- 2018 app data as TSV: .../scratchpad/tsv/admin/ (Item.tsv, refCodes.tsv, Element_ItemID_ref.tsv, Area_ItemID_ref.tsv)
- Write your output ONLY to .../scratchpad/drafts/<your_tag>.json (create the dir if needed). Write any helper scripts in .../scratchpad/work/<your_tag>/, never inside txt/ or tsv/. Run python with `python3 -I`.
- Do NOT use any mcp__hearthbot__ tools. Do not write to /mnt/project-files.

## Item style
- One inspectable question per item, phrased like the 2018 items: "Is/Are/Does/Has ... ?" Short, specific, verifiable on site or in documents. ≤ 300 characters.
- Every item must be grounded in a specific clause of a specific source. No invented requirements.
- Prefer requirements expressed with "should"/"must"/"shall". Skip pure background/definitions.
- Merge trivially-related sentences of one clause into one item; split a clause only when it holds distinct verifiable requirements.
- Coverage target: all inspectable requirements of your documents, at the granularity of the 2018 items (roughly one item per substantive clause). Do not pad.

## JSON output schema
```json
{
  "tag": "A1",
  "items": [
    {
      "category": "Sterile",                 // see Categories below
      "item": "Is a documented contamination control strategy (CCS) in place covering ... ?",
      "activity": 1,                         // 1 = Documentation Review, 2 = Site Tour (+ Layout Review)
      "risk": "Critical",                    // Critical | Major | Minor | Others  (Others = good practice / guidance value)
      "system": 5,                           // Inspected System id, see below (exactly one)
      "elements": [1, 16],                   // Essential GMP Element ids (1..17), at least one
      "areas": [1],                          // Inspected Area ids: 1 Production, 2 Quality Control, 3 Distribution, 4 Warehouse (at least one)
      "paths": ["STERILE"],                  // product path group codes or ids, see below (at least one)
      "ref": {
        "doc": "WHO TRS 1044, Annex 2",      // exact short doc label, see Document labels
        "clause": "2.3",                     // clause/section number as printed in the source
        "citation": "verbatim text of the clause (or its key sentences), max ~700 chars",
        "verbatim": true                     // false if paraphrased (e.g. from a web summary)
      },
      "old_ids": [12, 13]                    // 2018 Item IDs this item replaces/updates (empty if new)
    }
  ],
  "crosswalk": [
    {"old_id": 20, "action": "revised", "note": "air velocity guidance now TRS 1044 A2 4.?"}   // action: retained | revised | retired | moved
  ]
}
```
Crosswalk: only if you were given a 2018 category to map. Every old item in your category must appear once. "retained" = same requirement, new citation; "revised" = requirement changed; "retired" = no longer in current guidance (say why); "moved" = belongs to another domain.

## Vocabularies
Essential GMP Elements (TRS 986 Annex 2):
1 Pharmaceutical Quality System (incl. QRM & PQR); 2 GMP for Pharmaceutical Products (incl. GDP, GSP); 3 Sanitation and Hygiene; 4 Qualification and Validation; 5 Complaints; 6 Product Recall; 7 Contract Production, Analysis and Other Activities; 8 Self Inspection, Quality Audits and Suppliers' Approval; 9 Personnel; 10 Training; 11 Personal Hygiene; 12 Premises; 13 Equipment; 14 Materials; 15 Documentation; 16 Good Practices in Production; 17 Good Practices in Quality Control

Inspected Systems (FDA six-system model): 1 Facilities & Equipment System; 2 Laboratory Controls System; 3 Materials System; 4 Packaging and Labelling System; 5 Pharmaceutical Quality System; 6 Production System

Risk factor guidance (product-inherent risk): Critical = direct risk of sterility failure, contamination, wrong/unsafe product, data falsification; Major = significant GMP system requirement; Minor = documentation/administrative detail; Others = guidance values, recommendations ("may", "should consider").

Product path ids (Category1 = Inspected Medicinal Product):
2 Chemical > Drug Product > Sterile > Terminal Sterilization
3 Chemical > Drug Product > Sterile > Aseptic Processing
4 Biological > Drug Substance > Vaccine > Live
5 Biological > Drug Substance > Vaccine > BSL-3 or BSL-4
6 Biological > Drug Substance > Vaccine > BSL-2
7 Biological > Drug Substance > Vaccine > Killed
8 Biological > Drug Substance > Vaccine > Recombinant
9 Biological > Drug Substance > Blood and Plasma Derived
10 Biological > Drug Product > Vaccine > Non Live
11 Chemical > Drug Product > Non Sterile
12 Biological > Drug Product > Blood and Plasma Derived
13 Biological > Drug Product > Vaccine > Live
14 Chemical > Drug Substance > API
NEW (proposed): 15 Biological > Drug Substance > Vaccine > Toxoid / Bacterial polysaccharide-conjugate; 16 Biological > Drug Substance > Vaccine > mRNA / nucleic acid (incl. plasmid DNA); 17 Biological > Drug Substance > Vaccine > Viral vector
Group codes you may use: ALL (2-17), STERILE (2,3,4-10,12,13,15-17), ASEPTIC (3,4-10,12,13,15-17), BIO (4-10,12,13,15-17), VAX (4-8,10,13,15-17), VAX_DS (4-8,15-17), VAX_DP (10,13), LIVE (4,13), plus single ids.

Categories (pick one): Basic, QRM, PQS, Sterile, Water, HVAC, Validation, Cleaning Validation, Data Integrity, QC, Microbiological QC, Biological, Vaccine General, Vaccine-<Product> (e.g. "Vaccine-Tetanus", "Vaccine-IPV", "Vaccine-mRNA"), Lot Release, Stability, Cell Substrates.

Document labels (use exactly):
"WHO TRS 986, Annex 2" (GMP main principles, 2014); "WHO TRS 1044, Annex 2" (GMP sterile, 2022); "WHO TRS 999, Annex 2" (GMP biological products, 2016); "WHO TRS 1019, Annex 3" (validation, 2019) — for its appendices use "WHO TRS 1019, Annex 3, Appendix N"; "WHO TRS 1033, Annex 2" (HBEL cleaning validation, 2021); "WHO TRS 1033, Annex 3" (water, 2021); "WHO TRS 1033, Annex 4" (data integrity, 2021); "WHO TRS 1052, Annex 4" (QC laboratories, 2024); "WHO TRS 961, Annex 2" (microbiology laboratories, 2011); "WHO TRS 981, Annex 2" (QRM, 2013); "WHO TRS 1010, Annex 8" (HVAC, 2018); "WHO TRS 978, Annex 2" (lot release, 2013); "WHO TRS 978, Annex 3" (animal cell substrates, 2013); "WHO TRS 962, Annex 3" (vaccine stability, 2011); "WHO TRS 1043, Annex 2" (secondary standards for antibody testing); vaccine recommendations as "WHO TRS 980, Annex 5" etc.; "PIC/S PE 009-17, Annex 1"; "PIC/S PE 009-17, Annex 2A"/"2B"; "PIC/S PI 054-1"; "PIC/S PI 023-2"; "ICH Q9(R1)"; "ICH Q5A(R2)".
