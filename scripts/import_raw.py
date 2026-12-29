"""One-off import: turns the raw research cells into data/register.csv.

Raw cells hold copied evidence and stay in .cache (not in the repo). The register keeps
only our own short note, the date and the link. Corrections made while comparing
entries with their sources sit in data/korrekturen.json, each with the reason.
Usage: python3 scripts/import_raw.py
"""
import csv, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / ".cache" / "raw"
FIELDS = ["id", "anbieter", "status", "datum", "vor_2021", "sicherheit", "notiz", "quelle", "quelle_2", "geprueft"]

# (id, anbieter): {field: value, "grund": why}
KORREKTUREN = json.loads((ROOT / "data" / "korrekturen.json").read_text())


def cells():
    for name, file in (("trade_republic", "tr.json"), ("scalable", "sc.json"), (None, "cb.json"), (None, "extra.json")):
        path = RAW / file
        if not path.exists():
            continue
        for c in json.loads(path.read_text())["cells"]:
            yield name or c["provider"], c


rows = {}
for anbieter, c in cells():
    rows[(c["id"], anbieter)] = {
        "id": c["id"], "anbieter": anbieter, "status": c["status"], "datum": c.get("date") or "",
        "vor_2021": "ja" if c.get("before_2021") else "nein", "sicherheit": c.get("confidence") or "",
        "notiz": c.get("note_de") or "", "quelle": c.get("source_url") or "", "quelle_2": c.get("second_url") or "",
        "geprueft": "nein",
    }
for k in KORREKTUREN:
    key = (k["id"], k["anbieter"])
    rows.setdefault(key, dict.fromkeys(FIELDS, "") | {"id": key[0], "anbieter": key[1]})
    rows[key].update(k["werte"])

with open(ROOT / "data" / "register.csv", "w", newline="") as f:
    w = csv.DictWriter(f, FIELDS)
    w.writeheader()
    w.writerows(rows[k] for k in sorted(rows))
print(len(rows), "Zellen geschrieben")
