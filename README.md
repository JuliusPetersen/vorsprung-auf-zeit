# Vorsprung auf Zeit

Welche Angebote der Consorsbank haben Trade Republic und Scalable noch nicht, und wie lange hat so ein Vorsprung bisher gehalten? Die Seite zeigt das mit Datum und Quelle und schreibt daraus den Absatz zum Wettbewerb für die nächste Vorstandssitzung.

**Zur Seite:** https://vorsprung-auf-zeit.bot-pulse.workers.dev

Eine Arbeitsprobe von [Julius Petersen](https://www.linkedin.com/in/julius-petersen-is). Unabhängig, ohne Verbindung zu BNP Paribas, der Consorsbank oder den verglichenen Anbietern. Keine Anlageberatung.

## Ergebnis, Stand 29. Dezember 2026

- Am 1. Januar 2021 hatte die Consorsbank mindestens 17 Angebote, die keiner der beiden Neobroker hatte. 9 davon sind aufgeholt. Mit drei neuen sind es heute 11.
- 2026 sind vier Vorsprünge weggefallen. So viele waren es in keinem Jahr davor.
- Von den 11 hat comdirect sechs auch, die ING vier. Übrig bleiben UpTrade, Überschuss-Sparen, Autoleasing und Leerverkäufe. UpTrade gibt es bei comdirect teilweise.
- Von zehn Angeboten, mit denen die Neobroker vorn waren, hat die Consorsbank eins übernommen. Den Orderpreis von rund 1 Euro gibt es nur für Neukunden.

## Vorschläge

Drei Versuche, jeder mit einer Zahl, an der er gemessen wird, und einer Grenze, die vorher feststeht.

1. Einen Rückruf für Kunden, die einen alten Riester-Vertrag mitbringen wollen, bevor sie den neuen abschließen. Nur dieser Versuch gibt noch 2027 eine Antwort.
2. Das Girokonto in dem Monat anbieten, in dem der Orderpreis steigt.
3. Die Apple-Aktie zu UpTrade erst nach 13 Monaten buchen, wenn neue Kunden den vollen Orderpreis zahlen.

Die Beträge ohne öffentliche Quelle sind Annahmen und so genannt. Auf der Seite und in den Excel-Blättern Rückruf und Rechnung lassen sie sich austauschen. Die Grenze bei der Apple-Aktie hängt stark davon ab, wie viele Kunden nach dem Rabattjahr weiter handeln. Diese Zahl kennt nur die Bank.

## Für wen

Für jemanden im CEO Office, der vor einer Vorstandssitzung den Absatz zum Wettbewerb schreiben muss. Heute heißt das, Pressemeldungen und Vergleichsseiten einzeln zu lesen. Die zeigen den Stand, aber nicht die Zeit. Hier wählt man das Datum der letzten Sitzung und kopiert den Absatz mit Quellen. Was nach dem Stand des Registers passiert, trägt man selbst nach. Es bleibt im eigenen Browser. Woran ich den Nutzen messen würde: Zeit bis zum fertigen Absatz und Zahl der Korrekturen durch die Fachabteilung.

## Dateien und Skripte

| Pfad | Inhalt |
|---|---|
| `data/codebuch.md` | Liste der Angebote und Regeln. Steht im ersten Commit, vor der Datensammlung. Abweichungen sind am Ende vermerkt |
| `data/register.csv` | 173 Angaben zu fünf Anbietern mit Datum, Quelle und Sicherheit |
| `data/meldungen.csv` | 24 weitere Starts und Ankündigungen |
| `data/korrekturen.json` | Korrekturen nach dem Abgleich mit den Quellen, jede mit Grund |
| `data/abdeckung.csv` | 330 Einträge aus Menü, Preisseiten und Sitemap der Consorsbank, jeder einem Angebot zugeordnet oder mit Grund weggelassen |
| `scripts/build_data.py` | rechnet aus den Tabellen `public/data.json` |
| `scripts/build_xlsx.py`, `scripts/build_pptx.cjs` | Excel mit Formeln und drei Folien aus denselben Daten |
| `data/versuche.csv`, `data/termine.csv` | Zeitplan der drei Vorschläge und die einzelnen Schritte |
| `scripts/check_links.py` | prüft alle Links |
| `public/logic.js` | Rechenlogik ohne Oberfläche, darum testbar |

## Starten und testen

```bash
python3 -m http.server 8941 --directory public
```

```bash
npm test
```

Die Tests vergleichen die Rechnung im Browser mit der in Python und die Zahlen im Text der Seite mit den Daten. `tests/check_xlsx.py` rechnet die Excel-Datei mit einer zweiten Software nach.

## Entscheidungen beim Messen

- **Datum statt Punkte.** Ein Funktionsvergleich mit Punkten zeigt, wer heute mehr hat. Für die Strategie ist wichtiger, wie schnell ein Vorsprung verschwindet.
- **Teilweise zählt nicht als gleichgezogen.** Sonst sähe die Consorsbank schlechter aus, als sie ist.
- **Unklar bleibt unklar.** Wo ich keinen klaren Beleg gefunden habe, steht das so da.
- **Keine Bewertung der Qualität.** Dafür bräuchte es Kundendaten.

## Wie die Belege entstanden sind

Claude, eine KI, hat die Belege in meinem Auftrag gesucht und eingetragen. 167 der 173 Angaben hat Claude ein zweites Mal mit der Quelle verglichen, darunter alle, an denen die 17 früheren und die 11 heutigen Vorsprünge hängen. Die Spalte `geprueft` im Register zeigt, welche das sind. Dabei sind mehrere Fehler aufgefallen, sie stehen in `data/korrekturen.json`. Scalable vermittelt Tagesgeld und Festgeld schon seit 2019 über Raisin. Und CFD-Handel, Fremdwährungskonto, Leerverkäufe und die Trading-API fehlten in der Liste, weil sie nicht im Hauptmenü der Bank stehen. Darum sind jetzt alle 222 Seiten aus der Sitemap der Bank zugeordnet.

## Noch nicht geprüft

Niemand aus einer Bank hat die Seite bisher benutzt. Offen ist, ob Personal Investors intern schon ein solches Register führt und ob der Absatz die richtige Länge hat. Vor einem echten Einsatz müssten die Produktverantwortlichen das Register einmal durchsehen.

## Was es schon gibt

Curinos (Digital Banking Analyzer) und Corporate Insight (Broker Monitor) vergleichen Funktionen von Banken und Brokern, vor allem in den USA. Finanztest und justETF vergleichen Depots für Anleger. In 23 Suchen am 29. Dezember 2026 habe ich nichts gefunden, das zeigt, wie lange ein Vorsprung einer deutschen Direktbank gehalten hat.

## Womit gebaut

HTML, CSS und JavaScript ohne Framework, Cloudflare Workers als Hosting. Gebaut mit Claude Code. Schrift Archivo unter der SIL Open Font License, siehe `public/fonts/OFL.txt`.
