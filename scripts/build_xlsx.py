"""Write public/downloads/vorsprung-register.xlsx from public/data.json and data/abdeckung.csv. Formulas stay live, cached values are included."""
import csv
import json
import math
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


GRUPPE = '=IF({d}>0,ROUNDUP((1.959964+0.841621)^2*({p}/100*(1-{p}/100)+({p}+{d})/100*(1-({p}+{d})/100))/({d}/100)^2,0),"keine")'
FAUST = "Übliche Faustformel für zwei Anteile, 5 Prozent Irrtum, 80 Prozent Wahrscheinlichkeit, den Unterschied zu erkennen."


def gruppe(p, d):
    q = p + d
    return math.ceil((1.959964 + 0.841621) ** 2 * (p * (1 - p) + q * (1 - q)) / d ** 2)


def rechnung(ws, F):
    """Limits for the free share and the current account. Same maths as aktienrechnung() and grenze() in public/logic.js."""
    ws.set_column(0, 0, 66, F["text"])
    ws.set_column(1, 2, 22, F["text"])
    ws.set_column(3, 3, 70, F["text"])
    auf = lambda x: math.ceil(x - 1e-9)
    ws.write(0, 0, "Rechnung zu Apple-Aktie und Girokonto", F["titel"])
    ws.write(1, 0, "Gelbe Felder sind Eingaben. Eigene Zahlen einsetzen, der Rest rechnet sich neu.", F["klein"])

    ws.write_row(3, 0, ["Apple-Aktie sofort oder erst nach dem Rabattjahr", "Wert", "", "Herkunft"], F["kopf"])
    k, o, p0, m0, p1, bl, ho = 300, 18, 0, 13, 9.95, 50, 70
    for r, (t, w, q) in enumerate([
        ("Kosten je Aktie in Euro", k, "Öffentlich. Kurs der Apple-Aktie beim Start der Aktion laut Computerbild, knapp 300 Euro. Ende Dezember 2026 rund 323 Euro."),
        ("Orders je Kunde im Jahr", o, "Öffentlich. 33,8 Mio. Trades 2025 auf 1,84 Mio. Depots. Was die Bank mitzählt, steht dort nicht genau. Vieltrader ziehen den Schnitt hoch."),
        ("Gebühr je Order im Rabattjahr in Euro", p0, "Öffentlich. Die 0,95 Euro für Neukunden sind Kosten des Handelsplatzes, eine Ordergebühr gibt es nicht. Behält die Bank davon etwas, hier eintragen."),
        ("Dauer des Rabatts in Monaten", m0, "Öffentlich. Eröffnungsmonat und zwölf Monate danach."),
        ("Gebühr je Order danach in Euro", p1, "Öffentlich. Mindestpreis im Standard, ohne Kosten des Handelsplatzes. Manche ETFs und Derivate kosten nichts, große Orders mehr."),
        ("Von 100 neuen Kunden handeln nach dem Rabattjahr weiter", bl, "Annahme. Durch die interne Zahl ersetzen."),
        ("Von 100 neuen Kunden holen die spätere Aktie ab", ho, "Annahme. Manche bleiben nur bis zur Buchung."),
    ], 4):
        ws.write(r, 0, t, F["text"]); ws.write_number(r, 1, w, F["ein"]); ws.write(r, 3, q, F["klein"])
    bez = o - sum(o > n for n in (10, 100, 250))
    ws.write(11, 0, "Davon mit Ordergebühr", F["text"])
    ws.write_formula(11, 1, "=B6-IF(B6>10,1,0)-IF(B6>100,1,0)-IF(B6>250,1,0)", F["zahl"], bez)
    ws.write(11, 3, "Nach der 10., 100. und 250. Order im Kalenderjahr gibt es je einen Freetrade. Ab der 26. Order sinkt der Mindestpreis auf 8,95 Euro, das ist nicht eingerechnet.", F["klein"])
    ws.write_row(12, 0, ["Ergebnis je neuem Depot", "Aktie sofort", "Aktie nach dem Rabatt", ""], F["kopf"])
    rab, danach, k2 = o / 12 * p0 * m0, bl / 100 * bez / 12 * p1, k * max(bl, ho) / 100
    mon = lambda x: m0 if x <= rab else auf(m0 + (x - rab) / danach)
    fuenf = lambda x: rab + danach * (60 - m0) - x
    ws.write(13, 0, "Kosten in Euro", F["text"])
    ws.write_formula(13, 1, "=B5", F["geld"], k)
    ws.write_formula(13, 2, "=B5*MAX(B10,B11)/100", F["geld"], k2)
    ws.write(14, 0, "Gebühren im Rabattjahr in Euro", F["text"])
    ws.write(15, 0, "Gebühren je Monat danach in Euro", F["text"])
    ws.write(16, 0, "Bezahlt nach so vielen Monaten", F["fett"])
    ws.write(17, 0, "Übrig nach fünf Jahren in Euro", F["fett"])
    for c, s, x in ((1, "B", k), (2, "C", k2)):
        ws.write_formula(14, c, "=$B$6/12*$B$7*$B$8", F["geld"], rab)
        ws.write_formula(15, c, "=$B$10/100*$B$12/12*$B$9", F["geld"], danach)
        ws.write_formula(16, c, f'=IF({s}14<={s}15,$B$8,IF({s}16>0,ROUNDUP(ROUND($B$8+({s}14-{s}15)/{s}16,6),0),"nie"))', F["erg"], mon(x))
        ws.write_formula(17, c, f"=ROUND({s}15+{s}16*(60-$B$8)-{s}14,2)", F["erg"], round(fuenf(x), 2))
    ws.write(18, 0, "Von 100 müssen weiter handeln, damit die sofortige Aktie nach drei Jahren bezahlt ist", F["fett"])
    ws.write_formula(18, 1, '=IF(B12*B9>0,MAX(0,ROUNDUP(ROUND((B14-B15)/(B12/12*B9*(36-B8))*100,6),0)),"nie")', F["erg"], auf((k - rab) / (bez / 12 * p1 * (36 - m0)) * 100))
    ws.write(19, 0, "Grenze: So viel Prozent der Depots reichen, damit die spätere Aktie gleich viel bringt", F["fett"])
    ws.write_formula(19, 1, '=IF(C18>0,MAX(0,ROUNDUP(ROUND(B18/C18*100,6),0)),"keine")', F["erg"], auf(fuenf(k) / fuenf(k2) * 100))

    ws.write_row(21, 0, ["Girokonto, wenn der Orderpreis steigt", "Wert", "", "Herkunft"], F["kopf"])
    ws.write(22, 0, "Kosten je Girokonto im Jahr in Euro", F["text"]); ws.write_number(22, 1, 20, F["ein"]); ws.write(22, 3, "Annahme.", F["klein"])
    ws.write(23, 0, "Gebühren eines Kunden, der weiter handelt, im Jahr in Euro", F["text"])
    ws.write_formula(23, 1, "=B12*B9", F["geld"], bez * p1); ws.write(23, 3, "Orders mit Gebühr mal Gebühr aus der Rechnung zur Apple-Aktie.", F["klein"])
    ws.write(24, 0, "Grenze: So viele von 100 neuen Kontokunden müssen zusätzlich bleiben", F["fett"])
    ws.write_formula(24, 1, '=IF(B24>0,ROUNDUP(ROUND(B23/B24*100,6),0),"keine")', F["erg"], auf(20 / (bez * p1) * 100))
    ws.write(25, 0, "Von 100 Kunden handeln ohne Angebot weiter", F["text"]); ws.write_number(25, 1, 50, F["ein"]); ws.write(25, 3, "Annahme.", F["klein"])
    ws.write(26, 0, "Von 100 Kunden nehmen das Girokonto an", F["text"]); ws.write_number(26, 1, 20, F["ein"]); ws.write(26, 3, "Annahme.", F["klein"])
    ws.write(27, 0, "Unterschied in der ganzen Gruppe, Kunden von 100", F["text"])
    ws.write_formula(27, 1, "=B27/100*B25", F["geld"], 2.4)
    ws.write(28, 0, "Kunden je Gruppe", F["fett"])
    ws.write_formula(28, 1, GRUPPE.format(p="B26", d="B28"), F["erg"], gruppe(0.5, 0.024))
    ws.write(28, 3, FAUST, F["klein"])

    ws.write_row(30, 0, ["Wie die Grenze bei der Apple-Aktie davon abhängt, wie viele bleiben", "Grenze in Prozent", "", "Lesehilfe"], F["kopf"])
    for r, b in enumerate((40, 50, 60, 70), 31):
        z, m = r + 1, f"$B$12/12*$B$9*(60-$B$8)"
        d5 = b / 100 * bez / 12 * p1 * (60 - m0)
        s5, p5 = rab + d5 - k, rab + d5 - k * max(b, ho) / 100
        ws.write_number(r, 0, b, F["ein"])
        ws.write_formula(r, 1, f'=IF($B$15+A{z}/100*{m}-$B$5*MAX(A{z},$B$11)/100>0,MAX(0,ROUNDUP(ROUND(($B$15+A{z}/100*{m}-$B$5)/($B$15+A{z}/100*{m}-$B$5*MAX(A{z},$B$11)/100)*100,6),0)),"keine")', F["erg"], max(0, auf(s5 / p5 * 100)))
    ws.write(31, 3, "Links steht, wie viele von 100 Kunden nach dem Rabattjahr weiter handeln. 0 heißt, dass die sofortige Aktie nach fünf Jahren noch nicht bezahlt ist.", F["klein"])
    ws.write(36, 0, "Erträge aus UpTrade, Zinsen, Spread, Werbekosten und Steuern fehlen in beiden Rechnungen.", F["klein"])


def rueckruf(ws, F):
    """Same maths as rueckruf() in public/logic.js."""
    ws.set_column(0, 0, 66, F["text"]); ws.set_column(1, 1, 22, F["text"]); ws.set_column(2, 2, 78, F["text"])
    ws.write(0, 0, "Wann lohnt sich ein Rückruf beim Riester-Umzug?", F["titel"])
    ws.write(1, 0, "Gelbe Felder sind Eingaben. Die vorgegebenen Zahlen sind Annahmen, die echten kennt nur die Bank.", F["klein"])
    ws.write_row(3, 0, ["Eingaben", "Wert", "Herkunft"], F["kopf"])
    for r, (t, w, q) in enumerate([
        ("Kosten je Gespräch in Euro", 25, "Annahme. Eine halbe Stunde, wenn die Stunde 50 Euro kostet."),
        ("Wert eines Umzugs für die Bank in Euro", 150, "Annahme. So hoch darf die Gebühr des alten Anbieters sein, die Scalable übernimmt. Für die Consorsbank kann ein Umzug weniger wert sein, denn sie nimmt dafür nichts."),
        ("Von 100 Interessierten ziehen ohne Rückruf um", 50, "Annahme. Gemeint sind Kunden, die einen Riester-Vertrag mitbringen wollen. Der Anteil kann deutlich niedriger sein."),
        ("Von 100 Kunden nehmen den Rückruf an", 50, "Annahme."),
    ], 4):
        ws.write(r, 0, t, F["text"]); ws.write_number(r, 1, w, F["ein"]); ws.write(r, 2, q, F["klein"])
    ws.write_row(9, 0, ["Ergebnis", "Wert", ""], F["kopf"])
    ws.write(10, 0, "Grenze: So viele zusätzliche Umzüge müssen 100 Gespräche bringen", F["fett"])
    ws.write_formula(10, 1, '=IF(B6>0,ROUNDUP(ROUND(B5/B6*100,6),0),"keine")', F["erg"], 17)
    ws.write(11, 0, "Unterschied in der ganzen Gruppe, Umzüge von 100", F["text"])
    ws.write_formula(11, 1, "=B8/100*B11", F["geld"], 8.5)
    ws.write(12, 0, "Kunden je Gruppe", F["fett"])
    ws.write_formula(12, 1, '=IF(B11>100-B7,"lohnt sich nicht",' + GRUPPE.format(p="B7", d="B12")[1:] + ")", F["erg"], gruppe(0.5, 0.085))
    ws.write(12, 2, FAUST, F["klein"])
    ws.write_row(14, 0, ["Wert eines Umzugs in Euro", "Nötige Umzüge je 100 Gespräche", "Lesehilfe"], F["kopf"])
    for r, w in enumerate((100, 150, 200, 300), 15):
        ws.write_number(r, 0, w, F["ein"])
        ws.write_formula(r, 1, f'=IF(A{r+1}>0,ROUNDUP(ROUND($B$5/A{r+1}*100,6),0),"keine")', F["erg"], math.ceil(2500 / w - 1e-9))
    ws.write(15, 2, "Je weniger ein Umzug der Bank bringt, desto mehr muss ein Gespräch bewirken.", F["klein"])


def termine(wb, ws, F, plan):
    """Who has to do what by when. The status column follows the date in B3."""
    for c, b in enumerate((6, 34, 70, 24, 13, 11, 26)):
        ws.set_column(c, c, b, F["text"])
    ws.write(0, 0, "Termine zu den drei Vorschlägen", F["titel"])
    ws.write(1, 0, "Datum in Spalte E und erledigt in Spalte F ändern, die letzte Spalte rechnet sich neu.", F["klein"])
    ws.write(2, 0, "Heute", F["fett"]); heute = date(2027, 7, 1)
    ws.write_datetime(2, 1, datetime(2027, 7, 1), F["eintag"]); ws.write(2, 2, "Auf den 1. Juli 2027 gestellt. Mit dem heutigen Datum überschreiben.", F["klein"])
    ws.write_row(4, 0, ["Nr.", "Vorschlag", "Schritt", "Wer", "Bis", "Erledigt", "Stand"], F["kopf"])
    name = {p["versuch"]: p["name"] for p in plan["phasen"]}
    n = len(plan["schritte"])
    for r, s in enumerate(plan["schritte"], 5):
        d = date.fromisoformat(s["bis"]); z = r + 1
        ws.write_number(r, 0, int(s["nr"]), F["zahl"]); ws.write(r, 1, name[s["versuch"]], F["text"]); ws.write(r, 2, s["schritt"], F["text"]); ws.write(r, 3, s["wer"], F["text"])
        ws.write_datetime(r, 4, datetime(d.year, d.month, d.day), F["eintag"]); ws.write(r, 5, "nein", F["ein"])
        ws.write_formula(r, 6, f'=IF(F{z}="ja","erledigt",IF(E{z}<$B$3,"überfällig",IF(E{z}<=$B$3+14,"in den nächsten 14 Tagen","später")))', F["text"], "in den nächsten 14 Tagen" if (d - heute).days <= 14 else "später")
    ende = 5 + n
    ws.data_validation(5, 5, ende - 1, 5, {"validate": "list", "source": ["ja", "nein"]})
    ws.conditional_format(5, 6, ende - 1, 6, {"type": "cell", "criteria": "==", "value": '"überfällig"', "format": wb.add_format({"bg_color": "#FBE0E4", "font_color": "#9C1528"})})
    ws.conditional_format(5, 6, ende - 1, 6, {"type": "cell", "criteria": "==", "value": '"in den nächsten 14 Tagen"', "format": wb.add_format({"bg_color": "#DCE9FB"})})
    ws.write(ende + 1, 2, "Offen und überfällig", F["fett"]); ws.write_formula(ende + 1, 6, f'=COUNTIF(G6:G{ende},"überfällig")', F["zahl"], 0)
    ws.write(ende + 2, 2, "In den nächsten 14 Tagen fällig", F["fett"])
    ws.write_formula(ende + 2, 6, f'=COUNTIF(G6:G{ende},"in den nächsten 14 Tagen")', F["zahl"], sum(1 for s in plan["schritte"] if (date.fromisoformat(s["bis"]) - heute).days <= 14))
    ws.write(ende + 4, 0, "Termine und Teams sind mein Vorschlag von außen. Beim Riester-Umzug zählt der 30. September 2027, weil der alte Vertrag mit drei Monaten Frist zum Quartalsende endet.", F["klein_ohne"])
    ws.freeze_panes(5, 0)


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

    ue, vo, te, ru, ra, re_, me, ab = (wb.add_worksheet(n) for n in ("Überblick", "Vorsprünge", "Termine", "Rückruf", "Rechnung", "Register", "Meldungen", "Abdeckung"))
    for ws in (ue, vo, te, ru, ra, re_, me, ab):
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
        "1. Januar 2021 ist der Beginn der Messung. Die 17 Vorsprünge von damals sind älter, darum ist ihre Dauer eine Mindestdauer.",
        "Vorsprung heißt, dass weder Trade Republic noch Scalable das Angebot hat. comdirect oder ING können es haben. Das zeigt das Blatt Register.",
        "Tagesgeld und Festgeld zählen nicht als Vorsprung, weil Scalable beides seit September 2019 über Raisin vermittelt. CFD-Handel, Fremdwährungskonto, Leerverkäufe und Trading-API wurden nachgetragen. Orders per Telefon zählen zur telefonischen Betreuung. Als eigenes Angebot wären sie heute der zwölfte Vorsprung. Das Musterdepot zählt nicht, weil man dort nur übt.",
        "Unabhängige Arbeitsprobe von Julius Petersen, Stand 29.12.2026. Keine Verbindung zu den genannten Anbietern, keine Anlageberatung.",
    ]
    for r, t in enumerate(hinweise, 20):
        ue.merge_range(r, 0, r, 3, t, klein)
        ue.set_row(r, 28)

    F = dict(titel=titel, text=text, fett=fett, kopf=kopf, klein=klein, zahl=zahl,
                      ein=f(num_format="0.##", align="left", font_color="#0000FF", bg_color="#FFF9DB", border=1, border_color="#C9D5E6"),
                      geld=f(num_format="#,##0.00", align="left"), erg=f(bold=True, num_format="#,##0", align="left"), eintag=eingabe, klein_ohne=f(font_color="#4A5873"))
    rechnung(ra, F)
    rueckruf(ru, F)
    termine(wb, te, F, d["plan"])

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
    for c, (k, b) in enumerate([("Fundort", 28), ("Eintrag bei der Consorsbank", 40), ("Zählt zu", 10), ("Angebot in der Liste", 34), ("Grund oder Hinweis", 60)]):
        ab.write(0, c, k, kopf)
        ab.set_column(c, c, b, text)
    with open(ROOT / "data/abdeckung.csv", newline="") as datei:
        eintraege = list(csv.DictReader(datei))
    for r, x in enumerate(eintraege, 1):
        for c, w in enumerate([x["ort"], x["eintrag"], x["zaehlt_zu"] or "zählt nicht", name.get(x["zaehlt_zu"], ""), x["grund"]]):
            ab.write_string(r, c, w, umbruch if c == 4 else text)
    ab.autofilter(0, 0, len(eintraege), 4)
    ab.freeze_panes(1, 0)
    for ws in (ue, vo, te, ru, ra, re_, me, ab):
        ws.set_landscape(); ws.set_paper(9); ws.fit_to_pages(1, 0)
    wb.close()
    print(ZIEL.name, ZIEL.stat().st_size)


if __name__ == "__main__":
    main()
