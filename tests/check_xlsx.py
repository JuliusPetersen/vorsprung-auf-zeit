"""Recalculate the workbook with an independent engine and compare with the stored values."""
import sys
from pathlib import Path

import formulas
import openpyxl

DATEI = Path(__file__).resolve().parent.parent / "public/downloads/vorsprung-register.xlsx"
modell = formulas.ExcelModel().loads(str(DATEI)).finish().calculate()
gespeichert = openpyxl.load_workbook(DATEI, data_only=True)
rohdaten = openpyxl.load_workbook(DATEI)
fehler = geprueft = 0
for ws in rohdaten:
    for zeile in ws.iter_rows():
        for z in zeile:
            if not (isinstance(z.value, str) and z.value.startswith("=")):
                continue
            key = f"'[{DATEI.name}]{ws.title.upper()}'!{z.coordinate}"
            neu = modell[key].value[0, 0]
            alt = gespeichert[ws.title][z.coordinate].value
            geprueft += 1
            if str(neu).split(".")[0] != str(alt).split(".")[0]:
                fehler += 1
                print("abweichend", ws.title, z.coordinate, alt, neu)
print(geprueft, "Formeln,", fehler, "abweichend")
sys.exit(bool(fehler) or not geprueft)
