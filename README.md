# GMP Inspection Workbench: how to use it

## Start
1. Copy `GMP_Inspection_Workbench.html` to the laptop or tablet you'll use on site.
2. Open it in Chrome or Edge, either by double-clicking it or by dragging it into the browser. It needs no installation and no internet. Always open the same copy from the same place, because your data is stored by the browser for that file location.
3. Under **Inspectors**, add yourself. Then pick your name under "Inspector using this device".

## During an inspection
- **Start an inspection**:
  - Choose the site, dates and team.
  - Tick the product paths (the product-inherent risk), the areas, the activities and the risk levels.
  - The app builds the checklist from the guideline set you choose: the 2018 WHO set or the 2026 WHO/PIC/S vaccine draft.
- **Checklist tab**:
  - Mark each item Compliant, Deficiency or N/A.
  - A deficiency needs a statement and a classification (Critical, Major or Other). The classification is suggested from the item's risk factor.
  - Add photos from the camera, log documents reviewed and write internal notes.
  - You can filter by the 17 GMP elements, the six FDA systems, area, activity, risk or "assigned to me".
- **Deficiencies tab**: the numbered list as it will appear in the report. Use "Add an observation not in the checklist" for anything outside the checklist.
- **Coverage tab**: progress and findings by GMP element, system, area and risk level.
- **Evidence log**: persons met, documents reviewed, interviews, samples collected and photos.
- **Report & close**: the background, scope, conclusion and recommendations, plus these outputs:
  - Word report, with photos as an annex
  - CAPA deficiency table (Excel)
  - Full checklist results (Excel)
  - Print or save as PDF

## Team inspections
Each inspector uses their own copy of the app.
- At the end of the day, each inspector clicks **Inspection file for a team member** and sends the .json file to the lead.
- The lead opens these files under **Inspections, Open an inspection file**. The answers are merged. When two inspectors answered the same item differently, the item is flagged as a merge conflict. The lead filters the checklist by **Merge conflicts** and settles each one. Rows and photos deleted by anyone stay deleted after a merge.
- Files from other sources are checked before they are opened. A file with unsafe or damaged data is refused.

## Guidelines (admin)
- Browse, edit, add or deactivate checklist items, including their element, system, area, product path and reference.
- **Import set from Excel** loads a reviewed checklist workbook as a new guideline set. For example, you can load the reviewed `Vaccine_GMP_Checklist_2026_DRAFT.xlsx`. Rows whose Reviewer decision says Reject or Delete are skipped.
- **Export this set to Excel** gives you a workbook in the same layout.

## Backups
Photos are stored separately from the answers, so the app stays quick on tablets with many photos. Backups and inspection files still include every photo.

Your data stays in this browser only. Under **Backup & sharing**, download a backup at the end of every inspection day and keep it on a second drive. **Restore** loads a backup on a new machine.

---

## What is in this repository

| Folder | Contents |
|---|---|
| `app/GMP_Inspection_Workbench.html` | The ready-to-use app. Download this one file and open it in Chrome or Edge. |
| `app/src/` | App source: `app.js` (logic), `shell.html` (layout and styles), `build.py` (puts everything into one HTML file), `pack.py` (builds `data.json`, the built-in guideline sets). |
| `app/data.json` | Built-in guideline sets: WHO Guidelines (2018) and the WHO/PIC/S Vaccine GMP 2026 draft. |
| `app/lib/` | SheetJS xlsx 0.18.5 (Apache 2.0 licence), used for Excel import and export. |
| `app/test/` | Browser tests (Playwright): `t.js` full flow, `u.js` built-in set update, `v.js` merge, photo and file-safety checks. |
| `checklist/out/` | `Vaccine_GMP_Checklist_2026_DRAFT.xlsx` and `.docx` (3,457 items), the 17 Oct draft and the 2018 baseline. |
| `checklist/drafts/` | Checklist items per review batch (A1 to A9 first review, B1 to B6 second review), as JSON. |
| `checklist/src/` | `build.py` merges the drafts into the xlsx and docx; `register.py` holds the register of WHO TRS and PIC/S sources. |
| `tsv/admin/` | Checklist tables exported from the 2018 GMP Inspection Admin database (personal and company detail tables left out). |
| `tools/` | Java helpers used to read the 2018 Access database. |

## Rebuilding

The build scripts take a working folder that holds `tsv/`, `drafts/`, `work/` and `out/` side by side. To rebuild from this repository, copy `checklist/drafts`, `checklist/work` and `checklist/out` to the top level first.

```
python3 checklist/src/build.py . out            # checklist xlsx and docx
python3 app/src/pack.py . app/data.json "Stamp text shown in the update banner"
python3 app/src/build.py app                    # writes app/GMP_Inspection_Workbench.html
```

Tests: copy the built HTML into `app/test/`, then from that folder run `NPM_ROOT=$(npm root -g) node t.js $PWD` (set `XLSX_IN` to the draft xlsx path). `u.js` also needs an older build saved as `old.html`.

## Status

The 2026 vaccine checklist is a **draft awaiting regulatory review**. Many references are paraphrased from WHO summaries because the source PDFs could not be downloaded, and these are flagged in the workbook.

## GSDP edition

`gsdp/` holds the good storage and distribution practices edition of the app and its checklist: 237 items from WHO TRS 1025 Annex 7, PIC/S PE 011-1, PIC/S PI 044-1 and WHO TRS 961 Annex 9. See `gsdp/README.md`.
