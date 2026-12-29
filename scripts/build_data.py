"""Builds public/data.json from the CSV files in data/ and computes the headline numbers.

Usage: python3 scripts/build_data.py
"""
import csv, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
STICHTAG = "2026-12-29"
START = "2021-01-01"
RIVALEN = ("trade_republic", "scalable")
BANKEN = ("comdirect", "ing")
STATUS = {"ja", "teilweise", "nein", "unklar", "angekuendigt"}
OHNE_A = {"A16"}  # announced everywhere, usable nowhere on the reference date
OHNE_B = {"B07"}  # a direct bank was first, see codebook


def read(name):
    with open(ROOT / "data" / name, newline="") as f:
        return list(csv.DictReader(f))


def first_day(datum):
    """'2022-09' -> '2022-09-01', '2026-12-08' unchanged."""
    return datum if len(datum) == 10 else f"{datum}-01" if len(datum) == 7 else f"{datum}-01-01"


def has(cell, day):
    """Could customers use the offer on that day? None when the start date is not known."""
    if not cell or cell["status"] != "ja":
        return False
    if cell["vor_2021"] == "ja":
        return True
    if not cell["datum"]:
        return True if day >= STICHTAG else None
    return first_day(cell["datum"]) <= day


def leads(cells, ids, day):
    """Offers the Consorsbank has on that day and neither neobroker has."""
    return [i for i in ids if has(cells[i, "consorsbank"], day)
            and not any(has(cells[i, r], day) for r in RIVALEN)]


def main():
    angebote = read("angebote.csv")
    register = read("register.csv")
    meldungen = read("meldungen.csv")
    cells = {(r["id"], r["anbieter"]): r for r in register}
    bad = [r for r in register if r["status"] not in STATUS]
    if bad:
        sys.exit(f"unknown status: {bad}")

    ids_a = [a["id"] for a in angebote if a["liste"] == "A" and a["id"] not in OHNE_A]
    ids_b = [a["id"] for a in angebote if a["liste"] == "B" and a["id"] not in OHNE_B]

    damals, heute = leads(cells, ids_a, START), leads(cells, ids_a, STICHTAG)
    spuren = []
    for i in ids_a:
        own = cells[i, "consorsbank"]
        if own["status"] != "ja":
            continue
        von = START if own["vor_2021"] == "ja" else first_day(own["datum"])
        firsts = sorted((first_day(c["datum"]) if c["vor_2021"] != "ja" and c["datum"] else START, r)
                        for r in RIVALEN if (c := cells[i, r])["status"] == "ja")
        if firsts and firsts[0][0] <= von:
            continue
        spuren.append({"id": i, "von": von, "bis": firsts[0][0] if firsts else None, "wer": firsts[0][1] if firsts else None})
    spuren.sort(key=lambda s: (s["bis"] or "9999", s["von"], s["id"]))

    def split(ids, anbieter):
        out = {}
        for i in ids:
            out.setdefault(cells[i, anbieter]["status"], []).append(i)
        return out

    def rival_count(ids, partial):
        ok = {"ja", "teilweise"} if partial else {"ja"}
        return [sum(cells[i, r]["status"] in ok for r in RIVALEN) for i in ids]

    n = rival_count(ids_a, False)
    ergebnis = {
        "stichtag": STICHTAG, "start": START, "gezaehlt_a": len(ids_a), "gezaehlt_b": len(ids_b),
        "vorsprung_2021": damals, "vorsprung_heute": heute,
        "aufgeholt": [i for i in damals if i not in heute], "gehalten": [i for i in damals if i in heute],
        "neu": [i for i in heute if i not in damals],
        "beide": n.count(2), "einer": n.count(1), "keiner": n.count(0),
        "banken": {b: split(heute, b) for b in BANKEN},
        "allein": [i for i in heute if all(cells[i, b]["status"] in ("nein", "teilweise") for b in BANKEN)],
        "gegenrichtung": split(ids_b, "consorsbank"),
    }
    data = {
        "ergebnis": ergebnis, "spuren": spuren, "angebote": angebote,
        "register": [{k: v for k, v in r.items() if v} for r in register],
        "meldungen": [{k: v for k, v in m.items() if v} for m in meldungen],
        "plan": {"phasen": read("versuche.csv"), "schritte": read("termine.csv")},
    }
    (ROOT / "public" / "data.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps(ergebnis, ensure_ascii=False, indent=1))
    for s in spuren:
        print(s)


if __name__ == "__main__":
    main()
