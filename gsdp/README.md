# GSDP Inspection Workbench

The good storage and distribution practices (GSDP/GDP) edition of the GMP Inspection Workbench. Use it to inspect importers, wholesalers, distributors, central medical stores, vaccine cold stores and 3PL warehouses and carriers. It works the same way as the vaccine GMP app: one offline HTML file that you open in Chrome or Edge, with its own data store.

## What's in the checklist

There are 237 items (52 critical, 142 major and 43 minor). Each item is referenced to its source clauses. Sources:

| Source | Used for |
|---|---|
| WHO TRS 1025 Annex 7 (2020), Good storage and distribution practices for medical products | Main standard, all sections 4 to 20 and Appendix 1 (storage conditions) |
| PIC/S PE 011-1 (2014), Guide to good distribution practice | Clause-level requirements, chapters 1 to 9 |
| PIC/S PI 044-1 (2023), Aide-memoire on GDP inspection | Inspection focus points in tables 1 to 10 |
| WHO TRS 961 Annex 9 (2011), storage and transport of time- and temperature-sensitive products | Cold chain: cold rooms, freezers, ultra-cold, alarms, back-up power, vehicles, passive containers, VVMs |

The checklist is organised as follows:
- **Scope**: four storage conditions (ambient, 2-8 °C, -20 °C, ultra-cold), two special product groups (controlled drugs; hazardous, radioactive or dry ice), and five activities (import/export, own fleet, outsourced storage or transport, repackaging, e-commerce). At the start of an inspection, tick what the site does. Items that apply to every site are always included.
- **Elements**: 23 essential GSDP elements, from quality management to import/export.
- **Systems**: six inspected systems.
- **Areas**: eight inspected areas, from QA office to vehicles.

All guideline text is **paraphrased**, not quoted. Check each citation against the source before you quote it in a report.

## Observations in RED form

When an item is marked **Deficiency**, the card asks for three things:

- **R (Requirement)**: what the guideline requires. It is filled in from the item's WHO TRS 1025 Annex 7 or PIC/S clause, and you can shorten or edit it.
- **E (Evidence)**: what you saw or reviewed. Name the document and its number, the batch, the location, the date and the person.
- **D (Deficiency)**: the gap, worded as it should appear in the report.

Observations that are not in the checklist use the same three fields.

The Word report follows the layout of the inspectorate's GSDP reports:
- **Part 1, General information**: warehouse, inspected site, inspection details and introduction.
- **Part 2, Brief summary of findings and comments**: a short narrative for each area. The Report tab can draft the empty areas from the evidence you recorded.
- **Part 3, List of deficiencies**: grouped as Critical, Major and Minor, then by GSDP element and numbered 2.1, 2.1.1 and so on. Each deficiency shows its Requirement, Evidence and Deficiency, with the reference beside it.

The report ends with the definitions, the conclusion (CAPA within 30 working days by default), the signatures and the photo annex. The CAPA and checklist Excel files also have Requirement and Evidence columns.

## Files

| Path | Contents |
|---|---|
| `app/GSDP_Inspection_Workbench.html` | The ready-to-use app |
| `app/data.json` | The built-in GSDP guideline set |
| `app/src/variant.py` | Makes the GSDP app from the shared GMP source (`../app/src/app.js`, `shell.html`). It changes the wording, the default scope and the storage keys, so GSDP and GMP data never mix in the browser. |
| `app/test/` | Playwright tests (`t.js` full flow and Excel import, `v.js` merge, photo and file-safety checks) |
| `checklist/src/clauses.py` | Register of the paraphrased source clauses |
| `checklist/src/items.py` | The checklist items, with elements, systems, areas, scope and references |
| `checklist/src/build.py` | Builds the xlsx, the docx and `app/data.json` |
| `checklist/out/` | `GSDP_Inspection_Checklist_2026_DRAFT.xlsx`, with a Reviewer decision column and a clause register; it can be imported into the app. Also the printable `.docx` checklist. |

## Rebuilding

```
python3 gsdp/checklist/src/build.py gsdp/checklist/out gsdp/app/data.json "GSDP draft, 6 Dec 2026"
python3 gsdp/app/src/variant.py .
```

Fixes to the shared GMP app source carry over the next time `variant.py` runs. If a wording change in the GMP source breaks one of the replacements, `variant.py` stops and names that replacement.

## Status

This is a **draft for regulatory review** (December 2026). Not yet covered: the WHO TRS 992 Annex 5 technical supplements in detail, national narcotics rules, and medical device distribution.
