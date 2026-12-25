# Pharmacy Mandatory Disclosure Website — Frontend Demo

A responsive, offline-ready **frontend-only** demo built for the UP FSDA pharmacy website requirement (order dated 1 Oct 2026, effective 1 Nov 2026; circular reported as `FSDA/OC/2026-27/3208`).

## Files
| File | Purpose |
|---|---|
| `index.html` | Public disclosure website — **retail pharmacy** demo (hero → featured → columnar product list → disclosure → QR) |
| `hospital.html` | Public disclosure website — **hospital / in-patient pharmacy** demo (adds mandatory PTR/PTC price disclosure) |
| `collection.html` | Separate **Collection** gallery: all product images with a full search field and status filters; `?hospital=1` opens the hospital dataset; reached by **See more** in Featured |
| `admin.html` | Admin panel (frontend-only, saved in browser); `?hospital=1` opens the hospital dataset |
| `assets/css/app.css` | Shared design system, responsive layouts, print styles |
| `assets/js/qr.js` | Dependency-free, working QR generator (verified scannable) |
| `assets/js/store.js` | Shared demo data, localStorage/in-memory persistence, CSV helpers, EN/HI labels |
| `assets/js/public.js` | Public page rendering, medicine search, status filters, language switch |
| `assets/js/admin.js` | Dashboard, disclosure form, pharmacists, stock manager, price disclosure, QR poster, settings |
| `assets/images/` | AI-generated hero, pharmacist portrait and 6 unbranded medicine pack illustrations |

## Public website layout (in order)
1. **Full-width, compact 30–40vh hero section** — edge-to-edge pharmacy photo backdrop, pharmacy name, verified licence/pharmacist/stock summary, counter QR and quick actions
2. **Two rows of featured medicines** — 8 starred products in a 4 × 2 desktop grid; on mobile the same **two rows become horizontally scrollable** (4 cards per row with swipe/snap), editable from the admin panel, with a **See more** button that opens `collection.html`
3. **Complete weekly product list** — strictly **columnar table** (not cards) with Medicine, Manufacturer, Pack, **PTR (₹)**, **PTC (₹)**, MRP, Availability and Details; search, status filters and dated update stamp. On mobile the table keeps its real columns and scrolls **horizontally** with the first (medicine) column pinned, a swipe hint and a subtle right-edge fade.
4. **Mandatory disclosure** (licence, holder, premises, registered pharmacist with photo) — plus **Price Disclosure (PTR/PTC)** on `hospital.html`
5. **Counter QR & verification steps**

`collection.html` (**Collection**) shows every product's image in a responsive gallery with a full-width search field, availability chips, product count, PTR/PTC/MRP and a detail dialog.

## Public website includes
- Pharmacy name, Form 20 / Form 21 licence numbers, licence holder, licensed premises address
- Registered pharmacist(s) with name, registration number and photo
- Searchable **weekly medicine stock** in **Cards** (default) or **Table** view with pack illustrations, dosage form, brand, salt/generic, manufacturer, pack, MRP, availability and dated "Last updated" stamp
- Click any medicine for a **detail dialog** with larger image, full details and "Show same salt / generic" shortcut. Images are unbranded representative illustrations, not actual product photographs.
- Optional **hospital / in-patient price disclosure** table (manufacturer, brand, generic, PTR, PTC, MRP)
- Real, scannable counter QR code + printable A4/A5 poster
- English / हिन्दी language toggle, mobile-first responsive layout, print stylesheet

## Admin panel includes
- Compliance dashboard with a 6-point checklist and stock-freshness warning
- Mandatory disclosure editor with live public preview
- Pharmacist manager with photo upload (auto-resized)
- Stock manager: add/edit/delete, inline quantity edit, PTR / PTC / MRP editor, star up to 8 **featured** medicines, **full-list CSV upload** (Marg / Vyapar / GoFrugal / Tally / eVitalRx exports), downloadable CSV template, live preview before import, CSV export, "Mark stock as updated today". CSV columns: `Brand Name, Salt / Generic, Manufacturer, Pack, PTR, PTC, MRP, Qty, Schedule, Image, Featured` (extra software columns are ignored; `Featured = Yes` marks items for the two featured rows; blank PTR/PTC are derived from MRP).
- Hospital price-disclosure toggle and PTR/PTC table editor
- Counter QR & poster with SVG download and print
- Settings, JSON backup and demo reset

## Run locally
Open `index.html` and `admin.html` directly in a browser, or serve the folder:
```bash
python3 -m http.server 8000
# Retail:   /index.html   +  /admin.html
# Hospital: /hospital.html +  /admin.html?hospital=1
# Collection: /collection.html (or /collection.html?hospital=1)
```
The two demos use separate browser-storage keys, so edits in one do not affect the other.

## Important before going live
1. **Frontend only:** data is stored in the browser via `localStorage` (with an in-memory fallback for sandboxed previews). You must add a backend API, authentication, HTTPS and backups.
2. **Demo data:** all licence numbers, pharmacist details, medicines and prices are sample entries. Replace with the pharmacy's real drug licence details.
3. **Verify the circular:** press reports differ slightly on some requirements (e.g. whether standalone retail stores must publish PTR/PTC, exact stock detail and QR vs app). Confirm the exact order with the district Drug Inspector.
4. **Disclosure site, not an online pharmacy:** do not add medicine ordering or prescription uploads without the separate legal approvals required for online sale of drugs.
5. This demo is general information, not legal advice.
