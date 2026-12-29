"""Write public/downloads/vorsprung-register.xlsx from public/data.json. Formulas stay live, cached values are included."""
import json
from datetime import date, datetime
from pathlib import Path

import xlsxwriter

ROOT = Path(__file__).resolve().parent.parent
ZIEL = ROOT / "public/downloads/vorsprung-register.xlsx"
NAMEN = {"consorsbank": "Consorsbank", "trade_republic": "Trade Republic", "scalable": "Scalable", "comdirect": "comdirect", "ing": "ING"}
STATUS = {"angekuendigt": "angekündigt"}


def erster_tag(d):
    j, m, t = (d.split("-") + ["1", "1"])[:3]
    return date(int(j), int(m), int(t))


def main():
    d = json.loads((ROOT / "public/data.json").read_text())
    name = {a["id"]: a["name"] for a in d["angebote"]}
    stichtag = date.fromisoformat(d["ergebnis"]["stichtag"])
    spuren = [(s["id"], erster_tag(s["von"]), erster_tag(s["bis"]) if s["bis"] else None, s["wer"]) for s in d["spuren"]]
    vorn = lambda tag: sum(1 for _, v, b, _ in spuren if v <= tag and (b is None or b > tag))

    wb = xlsxwriter.Workbook(ZIEL, {"default_date_format": "dd.mm.yyyy"})
    wb.set_properties({"title": "Vorsprung auf Zeit, Register", "author": "Julius Petersen", "created": datetime(2026, 12, 29)})
    wb.set_calc_mode("auto")
    f = lambda **k: wb.add_format({"font_name": "Arial", "font_size": 10, "valign": "top", **k})
    titel, text, fett, umbruch = f(bold=True, font_size=16), f(), f(bold=True), f(text_wrap=True)
    kopf = f(bold=True, bg_color="#16233F", font_color="#FFFFFF", text_wrap=True, valign="vcenter")
    tag, zahl, gross = f(num_format="dd.mm.yyyy", align="left"), f(num_format="0", align="left"), f(bold=True, font_size=14, num_format="0", align="left")
    eingabe = f(num_format="dd.mm.yyyy", align="left", font_color="#0000FF", bg_color="#FFF9DB", border=1, border_color="#C9D5E6")
    link, klein = f(font_color="#1558B0", underline=1), f(font_color="#4A5873", text_wrap=True)
    blau = f(bg_color="#DCE9FB")

    ue, vo, re_, me = (wb.add_worksheet(n) for n in ("Überblick", "Vorsprünge", "Register", "Meldungen"))
    for ws in (ue, vo, re_, me):
        ws.hide_gridlines(2)

    # leads, the sheet all formulas read from
    for c, (k, b) in enumerate([("Nr.", 6), ("Angebot", 34), ("Vorsprung ab", 18), ("Aufgeholt am", 14), ("Von", 16), ("Monate Vorsprung seit 2021", 18), ("Am Stichtag", 24)]):
        vo.write(0, c, k, kopf)
        vo.set_column(c, c, b, text)
    n = len(spuren) + 1
    for r, (i, v, b, w) in enumerate(spuren, 1):
        vo.write(r, 0, i, text)
        vo.write(r, 1, name[i], text)
        vo.write_datetime(r, 2, datetime(v.year, v.month, v.day), tag)
        vo.write_datetime(r, 3, datetime(b.year, b.month, b.day), tag) if b else vo.write_blank(r, 3, None, tag)
        vo.write(r, 4, NAMEN[w] if w else "", text)
        ende = min(b or stichtag, stichtag)
        vo.write_formula(r, 5, f'=IF(C{r+1}>Überblick!$B$4,0,ROUND((MIN(IF(D{r+1}="",Überblick!$B$4,D{r+1}),Überblick!$B$4)-C{r+1})/30.4375,0))', zahl, round((ende - v).days / 30.4375))
        zustand = "Vorsprung" if b is None else "aufgeholt"
        vo.write_formula(r, 6, f'=IF(C{r+1}>Überblick!$B$4,"noch nicht gestartet",IF(OR(D{r+1}="",D{r+1}>Überblick!$B$4),"Vorsprung","aufgeholt"))', text, zustand)
    vo.conditional_format(1, 0, n - 1, 6, {"type": "formula", "criteria": '=$G2="Vorsprung"', "format": blau})
    vo.freeze_panes(1, 2)

    # overview
    ue.set_column(0, 0, 58, text)
    ue.set_column(1, 3, 16, text)
    ue.write(0, 0, "Vorsprung auf Zeit", titel)
    ue.write(1, 0, "Angebote der Consorsbank, die weder Trade Republic noch Scalable hatte", klein)
    ue.write(3, 0, "Stichtag (änderbar, frühestens 01.01.2021, spätestens 29.12.2026)", fett)
    ue.write_datetime(3, 1, datetime(stichtag.year, stichtag.month, stichtag.day), eingabe)
    ue.data_validation(3, 1, 3, 1, {"validate": "date", "criteria": "between", "minimum": date(2021, 1, 1), "maximum": stichtag,
                                    "error_title": "Datum", "error_message": "Bitte ein Datum zwischen 01.01.2021 und 29.12.2026 eingeben."})
    C, D = f"Vorsprünge!$C$2:$C${n}", f"Vorsprünge!$D$2:$D${n}"
    am = lambda z: f'=COUNTIFS({C},"<="&{z},{D},"")+COUNTIFS({C},"<="&{z},{D},">"&{z})'
    aufgeholt = sum(1 for _, v, b, _ in spuren if v == date(2021, 1, 1) and b)
    zeilen = [
        ("Vorsprünge am 1. Januar 2021", am("DATE(2021,1,1)"), vorn(date(2021, 1, 1))),
        ("davon bis zum Stichtag aufgeholt", f'=COUNTIFS({C},DATE(2021,1,1),{D},"<="&$B$4)', aufgeholt),
        ("Seit 2021 neu dazugekommen", f'=COUNTIFS({C},">"&DATE(2021,1,1),{C},"<="&$B$4)', sum(1 for s in spuren if s[1] > date(2021, 1, 1))),
        ("davon bis zum Stichtag aufgeholt", f'=COUNTIFS({C},">"&DATE(2021,1,1),{D},"<="&$B$4)', sum(1 for s in spuren if s[1] > date(2021, 1, 1) and s[2])),
        ("Vorsprünge am Stichtag", am("$B$4"), vorn(stichtag)),
    ]
    for r, (t, formel, wert) in enumerate(zeilen, 5):
        ue.write(r, 0, t, fett if r == 9 else text)
        ue.write_formula(r, 1, formel, gross if r == 9 else zahl, wert)
    ue.write_row(11, 0, ["Jahr", "Weggefallen", "Neu", "Am Jahresende"], kopf)
    for r, j in enumerate(range(2021, 2027), 12):
        a, b = date(j, 1, 1), min(date(j, 12, 31), stichtag)
        ue.write_number(r, 0, j, zahl)
        z = f"$A{r+1}"
        ue.write_formula(r, 1, f'=COUNTIFS({D},">="&DATE({z},1,1),{D},"<="&DATE({z},12,31))', zahl, sum(1 for s in spuren if s[2] and a <= s[2] <= b))
        ue.write_formula(r, 2, f'=COUNTIFS({C},">"&DATE({z},1,1),{C},"<="&DATE({z},12,31))', zahl, sum(1 for s in spuren if a < s[1] <= b))
        ue.write_formula(r, 3, am(f"DATE({z},12,31)"), zahl, vorn(b))
    ch = wb.add_chart({"type": "column"})
    ch.add_series({"name": "Vorsprünge am Jahresende", "categories": "=Überblick!$A$13:$A$18", "values": "=Überblick!$D$13:$D$18",
                   "fill": {"color": "#257DE0"}, "gap": 70, "data_labels": {"value": True, "font": {"name": "Arial", "size": 10}}})
    ch.set_title({"name": "Vorsprünge am Jahresende", "name_font": {"name": "Arial", "size": 11, "bold": True}, "overlay": False})
    ch.set_legend({"none": True})
    ch.set_y_axis({"visible": False, "major_gridlines": {"visible": False}, "min": 0})
    ch.set_x_axis({"num_font": {"name": "Arial", "size": 10}, "line": {"color": "#C9D5E6"}})
    ch.set_size({"width": 460, "height": 260})
    ue.insert_chart("F4", ch, {"description": "Säulen: Vorsprünge der Consorsbank am Ende der Jahre 2021 bis 2026"})
    hinweise = [
        "Ein Datum ist der erste Tag, an dem Privatkunden in Deutschland das Angebot nutzen konnten. Ist nur der Monat bekannt, steht der Monatserste.",
        "1. Januar 2021 ist der Beginn der Messung. Die 15 Vorsprünge von damals sind älter, darum ist ihre Dauer eine Mindestdauer.",
        "Vorsprung heißt, dass weder Trade Republic noch Scalable das Angebot hat. comdirect oder ING können es haben. Das zeigt das Blatt Register.",
        "Tagesgeld und Festgeld zählen nicht als Vorsprung, weil Scalable beides seit September 2019 über Raisin vermittelt. CFD-Handel und Fremdwährungskonto wurden nachgetragen.",
        "Unabhängige Arbeitsprobe von Julius Petersen, Stand 29.12.2026. Keine Verbindung zu den genannten Anbietern, keine Anlageberatung.",
    ]
    for r, t in enumerate(hinweise, 20):
        ue.merge_range(r, 0, r, 3, t, klein)
        ue.set_row(r, 28)

    # register
    spalten = [("Nr.", 6), ("Angebot", 32), ("Anbieter", 15), ("Status", 12), ("Seit", 13), ("Schon vor 2021", 12), ("Sicherheit", 11), ("Notiz", 70), ("Quelle", 46), ("Zweite Quelle", 46), ("Zweimal geprüft", 11)]
    for c, (k, b) in enumerate(spalten):
        re_.write(0, c, k, kopf)
        re_.set_column(c, c, b, text)
    for r, x in enumerate(d["register"], 1):
        for c, w in enumerate([x["id"], name[x["id"]], NAMEN[x["anbieter"]], STATUS.get(x["status"], x["status"]), x.get("datum") or "", x.get("vor_2021") or "", x.get("sicherheit") or ""]):
            re_.write_string(r, c, w, text)
        re_.write_string(r, 7, x.get("notiz") or "", umbruch)
        for c, q in ((8, x.get("quelle")), (9, x.get("quelle_2"))):
            if q:
                re_.write_url(r, c, q, link, q)
        re_.write_string(r, 10, "ja" if x.get("geprueft") == "ja" else "nein", text)
    re_.autofilter(0, 0, len(d["register"]), len(spalten) - 1)
    re_.freeze_panes(1, 2)

    for c, (k, b) in enumerate([("Datum", 13), ("Anbieter", 15), ("Art", 14), ("Meldung", 80), ("Betrifft", 10), ("Quelle", 60)]):
        me.write(0, c, k, kopf)
        me.set_column(c, c, b, text)
    for r, x in enumerate(sorted(d["meldungen"], key=lambda m: erster_tag(m["datum"])), 1):
        art = "Ankündigung" if x["art"] == "ankuendigung" else "Start"
        for c, w in enumerate([x["datum"], NAMEN[x["anbieter"]], art, x["text"], x.get("betrifft") or ""]):
            me.write_string(r, c, w, umbruch if c == 3 else text)
        if x.get("quelle"):
            me.write_url(r, 5, x["quelle"], link, x["quelle"])
    me.autofilter(0, 0, len(d["meldungen"]), 5)
    me.freeze_panes(1, 0)
    for ws in (ue, vo, re_, me):
        ws.set_landscape(); ws.set_paper(9); ws.fit_to_pages(1, 0)
    wb.close()
    print(ZIEL.name, ZIEL.stat().st_size)


if __name__ == "__main__":
    main()
