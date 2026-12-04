#!/usr/bin/env python3
"""
Turn the build workbook CSVs (02 Build Data - Spreadsheets/CSV) into seed JSON for `pnpm db:seed`.
Re-run whenever Robin updates the workbook:
    python3 packages/db/scripts/workbook-to-json.py "<pack>/02 Build Data - Spreadsheets/CSV"
"""
import csv, json, os, re, sys

src = sys.argv[1] if len(sys.argv) > 1 else "CSV"
out = os.path.join(os.path.dirname(__file__), "..", "src", "seed", "data")
os.makedirs(out, exist_ok=True)

def rows(name):
    with open(os.path.join(src, name), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

def slug(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")

def yes(v):
    return str(v).strip().lower().startswith("yes")

CATEGORY_ORDER = ["ANSER coders", "Heads, cartridges and ink", "Spare parts", "Accessories and software",
                  "IJP-MTI end-of-line", "Pouch and bag handling", "Labels and laser", "Services", "Request any machine"]
MODE = {"Hidden": "hidden", "Price on request": "price_on_request", "RRP only": "rrp_only", "RRP + Your price": "rrp_and_your_price"}

def kind(t):
    t = t.lower()
    if "registerable" in t: return "printer"
    if "consumable" in t: return "consumable"
    if "spare" in t: return "spare_part"
    if "accessory" in t: return "accessory"
    if "line project" in t: return "line_project"
    if "machine" in t: return "machine"
    if "service" in t: return "service"
    if "software" in t: return "software"
    return "service"  # RFQ

def family(name):
    n = name.upper()
    if "SPH" in n: return "SPH"
    if "X1 LITE" in n: return "X1_LITE"
    if re.search(r"\bX1\b", n): return "X1"
    if "A1" in n and "ANSER" in n: return "A1"
    if "U2" in n: return "U2_PROS"
    return None

products = []
for i, r in enumerate(rows("products.csv")):
    name = r["Product name (exact)"].strip()
    k = kind(r["Type"])
    notes = r["Notes"].strip()
    hidden = "HIDDEN" in notes
    fam = family(name)
    warranty_years = None
    warranty_text = r["Warranty text"].strip()
    # v3 decision 50: 7 years on SPH and NexGen; U2 series 5 years (Distributor Program Terms, decision 10 to confirm).
    if k == "printer" and fam in ("SPH", "X1", "X1_LITE", "A1"):
        warranty_years = 7
        warranty_text = "7-year warranty on ANSER SPH and NexGen printers supplied by INKJETPRINT. INKJETPRINT warranty and replacement terms apply."
    elif k == "printer" and fam == "U2_PROS":
        warranty_years = 5
        warranty_text = "5-year warranty on the U2 PRO-S supplied by INKJETPRINT. INKJETPRINT warranty and replacement terms apply."  # Distributor Program Terms; Robin to confirm (decision 10)
    is_cart = k == "consumable" and "wiper" not in name.lower()
    img = r["Main image file"].strip()
    products.append({
        "sku": r["ID"], "slug": slug(name), "category": r["Category"].strip(), "kind": k, "workbookType": r["Type"].strip(),
        "name": name, "shortDescription": r["Short description"].strip(), "keySpecs": r["Key specs"].strip(),
        "compatibleWith": r["Compatible with"].strip(), "priceDisplayMode": MODE.get(r["Price display mode (default)"].strip(), "hidden"),
        "registerable": yes(r["Registerable"]), "trialEligible": yes(r["Trial eligible"]),
        "dgFlag": "sds" in r["DG / SDS"].lower(), "dgNote": r["DG / SDS"].strip() if "sds" in r["DG / SDS"].lower() else None,
        "warrantyText": warranty_text, "warrantyYears": warranty_years,
        "isCartridge": is_cart, "isXlCartridge": "XL" in name and is_cart, "modelFamily": fam,
        "brochureKey": r["Brochure file"].strip() or None,
        "imageKey": img if img and not img.endswith("/") else None,
        "videoKey": r["Video file"].strip() or None,
        "xeroItemCode": r["Xero item code (Robin to fill)"].strip() or None,
        "rrp": r["RRP ex GST (Robin to fill / sync from Xero)"].strip() or None,
        "hiddenReason": notes if hidden else None, "notes": notes or None, "sortOrder": i,
    })

spare = []
for r in rows("spare_parts.csv"):
    spare.append({
        "partNumber": r["Part number"].strip(), "name": r["Display name"].strip(), "anserName": r["Name on ANSER repair list"].strip(),
        "section": r["Section"].strip(), "description": r["Description"].strip(),
        "fits": [f.strip() for f in re.split(r"[;,]", r["Fits"]) if f.strip()], "alsoCheck": r["Also check"].strip() or None,
        "ordering": r["Ordering"].strip(), "imageKey": r["Image file (600 × 600)"].strip() or None,
        "thumbKey": r["Thumbnail (X1 repair parts)"].strip() or None,
    })

AUD = {"Everyone (public)": "public", "Registered users; public via share link": "registered", "Approved customers + agents": "approved",
       "Registered owners of that model + agents": "registered_model", "Approved agents only": "agents", "INKJETPRINT staff only": "staff"}
docs = []
for r in rows("downloads_map.csv"):
    key = "/".join(p for p in [r["Folder"], r["Section"], r["Subfolder"], r["File name"]] if p)
    hold = "HOLD" in r["Section"]
    docs.append({
        "code": r["ID"], "title": re.sub(r"\.(pdf|docx|xlsx|pptx|zip|apk|exe|bin|ans|step|stp|dxf|mp4|mov|jpg|png)$", "", r["File name"], flags=re.I),
        "section": r["Section"], "subfolder": r["Subfolder"] or None, "fileName": r["File name"], "storageKey": key,
        "sizeMb": float(r["Size MB"]) if re.match(r"^[0-9.]+$", r["Size MB"] or "") else None,
        "audience": "staff" if hold else AUD.get(r["Audience"], "staff"), "accessRule": r["Access rule"], "appSection": r["App section"],
        "productTags": [p.strip() for p in r["Product"].split(";") if p.strip()],
        "watermark": yes(r["Watermark"]), "containsPrices": yes(r["Contains prices"]),
        "priceChecked": r["Contains prices"].lower().startswith("no"), "notes": r["Notes"] or None, "active": not hold,
    })

VAUD = {"Everyone": "everyone", "Customers + agents + public share": "everyone", "Agents only (private, downloadable)": "agents",
        "Approved customers + agents": "approved", "Not for the app yet": "not_approved"}
vids = []
for r in rows("videos.csv"):
    key = "/".join(p for p in ["04 Videos", r["Folder"], r["Subfolder"], r["File name"]] if p)
    vids.append({"code": r["ID"], "title": re.sub(r"\.(mp4|mov|webm|jpg|png)$", "", r["File name"], flags=re.I), "folder": r["Folder"],
                 "storageKey": key, "audience": VAUD.get(r["Audience"], "not_approved"), "branding": r["Branding"],
                 "wherePlays": r["Where it plays"], "productTags": [p.strip() for p in r["Product"].split(";") if p.strip()],
                 "status": "pending" if VAUD.get(r["Audience"]) == "not_approved" else "published",
                 "isPoster": r["File name"].lower().endswith((".jpg", ".png"))})

PLACEHOLDERS = {"{Ink low / Ink empty / No cartridge}": "{alarm}", "{accepted / already registered}": "{outcome}", "{payable/paid}": "{state}",
                "{started/stopped}": "{action}", "{message preview}": "{preview}", "{deal title}": "{title}", "{deal text}": "{text}"}
def ph(s):
    for k, v in PLACEHOLDERS.items():
        s = s.replace(k, v)
    return s
notes_ = [{"code": r["ID"], "event": r["Event"], "audience": r["Who gets it"], "channels": r["Channel"], "title": ph(r["Title"]), "text": ph(r["Text"]), "stage": r["Stage"]} for r in rows("notifications.csv")]

compat = []
for r in rows("compatibility_machines.csv"):
    for printer in ["SPH Package", "X1 Lite", "X1", 'A1 2"', "U2 PRO-S", "XL bulk ink"]:
        compat.append({"machine": r["Machine"], "printerModel": printer, "value": r[printer]})

cats = [{"slug": slug(c), "name": c, "sortOrder": i} for i, c in enumerate(CATEGORY_ORDER)]

for name, data in [("categories", cats), ("products", products), ("spare-parts", spare), ("documents", docs), ("videos", vids),
                   ("notification-templates", notes_), ("compatibility", compat)]:
    with open(os.path.join(out, f"{name}.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"{name}: {len(data)}")
