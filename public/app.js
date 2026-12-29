import {
  NAMEN, BLOECKE, absatz, aktienrechnung, bewegungen, lage, rueckruf, eintragsfehler, datumText, ersterTag, istDatum, kurzfassung, monatText, reglertag, vorsprungAm,
} from "./logic.js";

const $ = (s) => document.querySelector(s);

/** Small element builder. Text always goes through textContent, so data can't inject markup. */
function el(tag, props = {}, ...kinder) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null) continue;
    if (k === "class") n.className = v;
    else if (k === "style") n.style.cssText = v;
    else n.setAttribute(k, v);
  }
  n.append(...kinder.filter((k) => k !== null && k !== undefined));
  return n;
}

const STATUS = { ja: "ja", teilweise: "teilweise", nein: "nein", unklar: "unklar", angekuendigt: "angekündigt" };

function quelle(url, text, label) {
  return url ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": label }, text) : document.createTextNode(text);
}

function start(data) {
  const { ergebnis, spuren } = data;
  const angebot = Object.fromEntries(data.angebote.map((a) => [a.id, a]));
  const zelle = (id, wer) => data.register.find((r) => r.id === id && r.anbieter === wer);

  zeichneSpuren();
  zeichneTabelle($("#restliste tbody"), ergebnis.vorsprung_heute, ["trade_republic", "scalable", "comdirect", "ing"]);
  zeichneGegenrichtung();
  verdrahteRegister();
  zeichnePlan();
  verdrahteRueckruf();
  verdrahteRechnung();
  verdrahteSitzung();

  // ---- lanes ----
  function zeichneSpuren() {
    const t0 = Date.parse(ergebnis.start), t1 = Date.parse(ergebnis.stichtag);
    const x = (d) => ((Date.parse(d) - t0) / (t1 - t0)) * 100;
    const box = $("#spuren");
    const regler = el("input", { type: "range", id: "monat", min: "0", max: "72", step: "1", value: "72" });
    const skala = el("div", { class: "skala", "aria-hidden": "true" });
    for (let j = 2021; j <= 2026; j++) skala.append(el("span", { style: `left:${x(`${j}-01-01`)}%` }, String(j)));
    const achse = el("div", { class: "achse" }, el("label", { for: "monat" }, "Zeitpunkt ziehen"), el("div", {}, regler, skala));
    const liste = el("ol", { class: "lanes" });

    const zeilen = spuren.map((s) => {
      const nach = s.bis ? zelle(s.id, s.wer) : null;
      const eigene = zelle(s.id, "consorsbank");
      const a = x(s.von), b = s.bis ? x(s.bis) : 100;
      const farbig = el("b", { class: "voll" });
      const balken = el("div", { class: "balken", style: `left:${a}%;width:${b - a}%` }, farbig);
      const spur = el("div", { class: "spur" }, balken);
      if (s.bis) spur.append(el("i", { class: `marke-punkt ${s.wer === "scalable" ? "p-sc" : "p-tr"}`, style: `left:${b}%` }));
      const ende = nach
        ? el("span", { class: "ende" }, `${NAMEN[s.wer]}, `, quelle(nach.quelle, monatText(ersterTag(nach.datum)), `Quelle: ${angebot[s.id].name} bei ${NAMEN[s.wer]}, ${datumText(nach.datum)}`))
        : el("span", { class: "ende" }, s.von > ergebnis.start ? "seit " : "",
          quelle(eigene.quelle, s.von > ergebnis.start ? monatText(s.von) : "keiner von beiden", `Quelle: ${angebot[s.id].name} bei der Consorsbank`));
      const name = el("button", { type: "button", class: "name", title: "Im Register zeigen" }, angebot[s.id].name);
      name.addEventListener("click", () => zeigeImRegister(s.id));
      const li = el("li", {}, name, spur, ende);
      tippFuer(spur, () => [
        `${angebot[s.id].name}`,
        `Consorsbank: ${eigene.notiz}`,
        ...["trade_republic", "scalable"].map((w) => `${NAMEN[w]}: ${zelle(s.id, w).notiz}`),
      ]);
      liste.append(li);
      return { s, li, farbig, a, b };
    });
    const linie = el("div", { class: "ziel", "aria-hidden": "true" }, el("i"));
    box.append(achse, el("div", { class: "feld" }, liste, linie));

    const zeige = () => {
      const tag = reglertag(Number(regler.value), ergebnis.stichtag);
      const jetzt = vorsprungAm(spuren, tag);
      const p = x(tag);
      box.style.setProperty("--ziel", p / 100);
      for (const { s, li, farbig, a, b } of zeilen) {
        farbig.style.width = `${Math.max(0, Math.min(100, ((p - a) / (b - a)) * 100))}%`;
        li.dataset.zustand = s.von > tag ? "spaeter" : jetzt.includes(s) ? "vorn" : "weg";
      }
      const wann = tag === ergebnis.stichtag ? "Heute" : tag === ergebnis.start ? datumText(tag) : `Ende ${monatText(tag)}`;
      const text = `${wann}: ${jetzt.length} Angebote`;
      $("#stand").textContent = text;
      regler.setAttribute("aria-valuetext", text);
    };
    regler.addEventListener("input", zeige);
    zeige();
  }

  // ---- matrix tables ----
  function statuszelle(r) {
    const s = r?.status ?? "unklar";
    const inhalt = el("span", { class: `status s-${s}` }, STATUS[s]);
    const td = el("td", {}, r?.quelle ? quelle(r.quelle, "", `${STATUS[s]}, Quelle öffnen`) : inhalt);
    if (r?.quelle) td.firstChild.append(inhalt);
    if (r?.datum && s === "ja") td.append(el("small", {}, `seit ${datumText(r.datum)}`));
    if (r?.notiz) tippFuer(td, () => [r.notiz], td.querySelector("a") ?? undefined);
    return td;
  }
  function zeichneTabelle(ziel, ids, wer) {
    for (const id of ids) {
      const tr = el("tr", {}, el("th", { scope: "row" }, angebot[id].name), ...wer.map((w) => statuszelle(zelle(id, w))));
      if (ergebnis.allein.includes(id)) tr.className = "allein";
      ziel.append(tr);
    }
  }
  function zeichneGegenrichtung() {
    const ids = Object.values(ergebnis.gegenrichtung).flat().sort();
    for (const id of ids) {
      const [erster] = ["trade_republic", "scalable"].map((w) => zelle(id, w)).filter((r) => r.status === "ja")
        .sort((a, b) => ersterTag(a.datum).localeCompare(ersterTag(b.datum)));
      $("#gegenliste tbody").append(el("tr", {},
        el("th", { scope: "row" }, angebot[id].name),
        el("td", {}, quelle(erster.quelle, NAMEN[erster.anbieter], `${NAMEN[erster.anbieter]}, Quelle öffnen`), el("small", {}, datumText(erster.datum))),
        ...["consorsbank", "comdirect", "ing"].map((w) => statuszelle(zelle(id, w)))));
    }
  }

  // ---- register ----
  function verdrahteRegister() {
    const wer = $("#f-anbieter"), status = $("#f-status"), text = $("#f-text");
    for (const [k, v] of Object.entries(NAMEN)) wer.append(el("option", { value: k }, v));
    for (const [k, v] of Object.entries(STATUS)) status.append(el("option", { value: k }, v));
    const seit = (r) => (r.vor_2021 === "ja" && !r.datum ? "vor 2021" : r.datum ? datumText(r.datum) : ["ja", "teilweise"].includes(r.status) ? "offen" : "");
    const zeige = () => {
      const q = text.value.trim().toLowerCase();
      const treffer = data.register.filter((r) => (!wer.value || r.anbieter === wer.value) && (!status.value || r.status === status.value)
        && (!q || `${r.id} ${angebot[r.id].name} ${r.notiz ?? ""}`.toLowerCase().includes(q)));
      $("#registerliste tbody").replaceChildren(...treffer.map((r) => el("tr", {},
        el("th", { scope: "row" }, `${r.id} ${angebot[r.id].name}`), el("td", {}, NAMEN[r.anbieter]),
        el("td", {}, el("span", { class: `status s-${r.status}` }, STATUS[r.status])), el("td", {}, seit(r)), el("td", {}, r.notiz ?? ""),
        el("td", {}, r.sicherheit ?? ""),
        el("td", {}, r.quelle ? quelle(r.quelle, new URL(r.quelle).hostname.replace("www.", ""), `Quelle zu ${angebot[r.id].name}, ${NAMEN[r.anbieter]}`) : "keine"))));
      $("#treffer").textContent = treffer.length ? `${treffer.length} von ${data.register.length} Angaben` : "Nichts gefunden. Nimm einen Filter heraus oder ändere die Suche.";
    };
    for (const n of [wer, status, text]) n.addEventListener("input", zeige);
    zeige();
  }
  function zeigeImRegister(id) {
    $("#f-anbieter").value = "";
    $("#f-status").value = "";
    $("#f-text").value = id;
    $("#f-text").dispatchEvent(new Event("input"));
    $("#register").scrollIntoView();
    $("#f-text").focus({ preventScroll: true });
  }

  // ---- schedule of the three tests ----
  function zeichnePlan() {
    const von = "2027-07-01", bis = "2029-01-01";
    const PHASE = { vorbereiten: "Vorbereiten", versuch: "Versuch läuft", nachsehen: "Geld angekommen?", entscheidung: "Entscheidung" };
    const skala = el("div", { class: "skala", "aria-hidden": "true" });
    for (const [tag, text] of [["2027-07-01", "Juli 2027"], ["2028-01-01", "2028"], ["2028-07-01", "Juli"]]) skala.append(el("span", { style: `left:${lage(tag, von, bis)}%` }, text));
    const liste = el("ol", {});
    for (const nr of ["1", "2", "3"]) {
      const phasen = data.plan.phasen.filter((p) => p.versuch === nr);
      const ende = phasen.find((p) => p.phase === "entscheidung");
      const spur = el("div", { class: "planspur", "aria-hidden": "true" });
      for (const p of phasen) {
        const a = lage(p.von, von, bis);
        spur.append(p === ende
          ? el("i", { class: "p-entscheidung", style: `left:${a}%` })
          : el("i", { class: `p-${p.phase}`, style: `left:${a}%;width:${lage(p.bis, von, bis) - a}%` }));
      }
      liste.append(el("li", {}, el("span", { class: "planname" }, phasen[0].name), spur, el("span", { class: "planende" }, monatText(ende.von))));
    }
    const legende = el("ul", { class: "legende" }, ...Object.entries(PHASE).map(([k, t]) => el("li", {}, el("i", { class: `p-${k}` }), t)));
    $("#plan").replaceChildren(legende, skala, liste);
  }

  // ---- callback calculator ----
  function verdrahteRueckruf() {
    const felder = Object.fromEntries(["kosten", "wert", "fertig", "annahme"].map((k) => [k, $(`#t-${k}`)]));
    const zeige = () => {
      const werte = Object.fromEntries(Object.entries(felder).map(([k, f]) => [k, f.valueAsNumber]));
      const gut = Object.entries(felder).every(([k, f]) => Number.isFinite(werte[k]) && werte[k] >= Number(f.min) && werte[k] <= Number(f.max));
      const r = gut ? rueckruf(werte) : null;
      $("#t-satz1").textContent = !gut ? "Bitte alle vier Felder ausfüllen, die Anteile mit Zahlen von 0 bis 100."
        : !r.moeglich ? "Mit diesen Zahlen lohnt sich ein Rückruf nicht."
          : `100 Gespräche müssen mindestens ${r.noetig} zusätzliche Umzüge bringen.`;
      $("#t-satz2").textContent = !gut ? ""
        : !r.moeglich ? "Es müssten mehr Umzüge dazukommen, als heute überhaupt abgebrochen werden."
          : r.gruppe === null ? "Nimmt niemand den Rückruf an oder kostet er nichts, gibt es nichts zu messen."
            : `Um das zu erkennen, braucht der Versuch rund ${(r.gruppe < 100 ? r.gruppe : Math.round(r.gruppe / 100) * 100).toLocaleString("de-DE")} Kunden je Gruppe.`;
    };
    for (const f of Object.values(felder)) f.addEventListener("input", zeige);
    zeige();
  }

  // ---- free share calculator ----
  function verdrahteRechnung() {
    const felder = Object.fromEntries(["kosten", "orders", "preis", "bleiben", "abholen"].map((k) => [k, $(`#r-${k}`)]));
    const euro = (n) => `${Math.round(n).toLocaleString("de-DE")} Euro`;
    const setze = (id, text) => { $(id).textContent = text; };
    const zeige = () => {
      const werte = Object.fromEntries(Object.entries(felder).map(([k, f]) => [k, f.valueAsNumber]));
      const gut = Object.entries(felder).every(([k, f]) => Number.isFinite(werte[k]) && werte[k] >= Number(f.min) && werte[k] <= Number(f.max));
      if (!gut) {
        for (const id of ["k1", "k2", "m1", "m2", "w1", "w2"]) setze(`#r-${id}`, "");
        setze("#r-satz1", "Bitte alle fünf Felder ausfüllen, die Anteile mit Zahlen von 0 bis 100.");
        setze("#r-satz2", "");
        return;
      }
      const r = aktienrechnung(werte);
      for (const [i, v] of [r.sofort, r.spaeter].entries()) {
        setze(`#r-k${i + 1}`, euro(v.kosten));
        setze(`#r-m${i + 1}`, v.monate === null ? "gar nicht" : `${v.monate} Monaten`);
        setze(`#r-w${i + 1}`, euro(v.nach5));
      }
      setze("#r-satz1", r.noetig3 === null || r.noetig3 > 100
        ? "Wird die Aktie sofort gebucht, ist sie nach drei Jahren nicht bezahlt, auch wenn alle Kunden weiter handeln."
        : `Wird die Aktie sofort gebucht, müssen ${r.noetig3} von 100 Kunden weiter handeln, damit sie nach drei Jahren bezahlt ist.`);
      setze("#r-satz2", r.mindestens === null
        ? "Mit diesen Zahlen bringt nach fünf Jahren keine der beiden Varianten Geld."
        : r.mindestens === 0 ? "Sofort gebucht bringt die Aktion nach fünf Jahren kein Geld, später gebucht schon."
          : `Später gebucht bringt die Aktion nach fünf Jahren mehr, solange mindestens ${r.mindestens} Prozent so viele Depots zustande kommen.`);
    };
    for (const f of Object.values(felder)) f.addEventListener("input", zeige);
    zeige();
  }

  // ---- briefing ----
  function verdrahteSitzung() {
    const feld = $("#seit"), blatt = $("#absatz"), knopf = $("#kopieren"), meldung = $("#kopiert");
    const jetzt = new Date();
    const lokal = `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, "0")}-${String(jetzt.getDate()).padStart(2, "0")}`;
    const heute = lokal > ergebnis.stichtag ? lokal : ergebnis.stichtag;
    let ergaenzt = ladeEigene(heute);
    feld.max = heute;
    verdrahteEintrag();
    const zeige = () => {
      meldung.textContent = "";
      const seit = feld.value;
      const gut = istDatum(seit) && seit >= feld.min && seit <= feld.max;
      knopf.disabled = !gut;
      if (!gut) {
        blatt.replaceChildren(el("p", {}, `Bitte ein Datum zwischen ${datumText(feld.min)} und ${datumText(feld.max)} wählen.`));
        return;
      }
      const b = bewegungen(data, seit, ergaenzt);
      blatt.replaceChildren(
        el("h3", {}, `Wettbewerb seit dem ${datumText(seit)}`),
        el("p", { class: "klein" }, `Stand des Registers ${datumText(ergebnis.stichtag)}`),
        el("p", {}, kurzfassung(data, seit, b)),
        ...BLOECKE.filter(([k]) => b[k].length).flatMap(([k, titel]) => [
          el("h4", {}, titel),
          el("ul", {}, ...b[k].map((e) => el("li", {}, k === "eigene" ? "" : `${NAMEN[e.anbieter]}: `, `${e.text}, `,
            quelle(e.quelle, datumText(e.datum), `${datumText(e.datum)}, Quelle öffnen`)))),
        ]));
    };
    feld.addEventListener("input", zeige);
    document.querySelectorAll("[data-seit]").forEach((k) => k.addEventListener("click", () => { feld.value = k.dataset.seit; zeige(); }));
    knopf.addEventListener("click", async () => {
      const text = absatz(data, feld.value, { quellen: $("#mitquellen").checked, ergaenzt });
      try {
        await navigator.clipboard.writeText(text);
        meldung.textContent = "Kopiert.";
      } catch {
        const auswahl = getSelection();
        auswahl.selectAllChildren(blatt);
        meldung.textContent = "Der Browser erlaubt das Kopieren nicht. Der Text ist markiert, drücke Strg+C oder Cmd+C.";
      }
    });
    zeige();

    function verdrahteEintrag() {
      const datum = $("#e-datum"), wer = $("#e-anbieter"), text = $("#e-text"), url = $("#e-quelle"), hinweis = $("#e-meldung");
      for (const [k, v] of Object.entries(NAMEN)) wer.append(el("option", { value: k }, v));
      datum.max = datum.value = heute;
      $("#eintrag").addEventListener("submit", (ereignis) => {
        ereignis.preventDefault();
        const neu = { datum: datum.value, anbieter: wer.value, text: text.value.trim(), quelle: url.value.trim() };
        const fehler = eintragsfehler(neu, heute);
        if (fehler) { hinweis.textContent = fehler; return; }
        ergaenzt = [...ergaenzt, neu];
        text.value = url.value = "";
        hinweis.textContent = neu.datum <= feld.value ? "Ergänzt. Der Punkt liegt vor dem gewählten Sitzungsdatum und steht darum nicht im Absatz." : "Ergänzt. Der Punkt steht jetzt im Absatz.";
        speichere();
      });
      zeichneEigene();
    }
    function speichere() {
      try { localStorage.setItem(SPEICHER, JSON.stringify(ergaenzt)); } catch { $("#e-meldung").textContent += " Der Browser speichert ihn nicht, er ist nach dem Schließen weg."; }
      zeichneEigene();
      zeige();
    }
    function zeichneEigene() {
      $("#eigene").replaceChildren(...ergaenzt.map((e) => {
        const weg = el("button", { type: "button", "aria-label": `${e.text} entfernen` }, "Entfernen");
        weg.addEventListener("click", () => { ergaenzt = ergaenzt.filter((x) => x !== e); $("#e-meldung").textContent = "Entfernt."; speichere(); });
        return el("li", {}, el("span", {}, `${datumText(e.datum)}, ${NAMEN[e.anbieter]}: ${e.text}`), weg);
      }));
    }
  }
}

// ---- the reader's own entries, kept in this browser only ----
const SPEICHER = "vorsprung-eigene-punkte";
function ladeEigene(heute) {
  try {
    const liste = JSON.parse(localStorage.getItem(SPEICHER) ?? "[]");
    return Array.isArray(liste) ? liste.filter((e) => !eintragsfehler(e, heute)) : [];
  } catch { return []; }
}

// ---- tooltip, for mouse and keyboard ----
const tipp = $("#tipp");
function tippFuer(n, zeilen, fokus) {
  const auf = (r) => {
    tipp.replaceChildren(...zeilen().map((z, i, alle) => el(i === 0 && alle.length > 1 ? "strong" : "p", {}, z)));
    tipp.hidden = false;
    const b = tipp.getBoundingClientRect();
    tipp.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.x - b.width / 2))}px`;
    tipp.style.top = `${r.y + b.height + 24 > innerHeight ? r.y - b.height - 12 : r.y + 16}px`;
  };
  n.addEventListener("pointermove", (e) => e.pointerType === "mouse" && auf({ x: e.clientX, y: e.clientY }));
  n.addEventListener("pointerleave", () => { tipp.hidden = true; });
  if (fokus) {
    fokus.addEventListener("focus", () => { if (fokus.matches(":focus-visible")) { const r = fokus.getBoundingClientRect(); auf({ x: r.left + r.width / 2, y: r.bottom }); } });
    fokus.addEventListener("blur", () => { tipp.hidden = true; });
  }
}
addEventListener("keydown", (e) => { if (e.key === "Escape") tipp.hidden = true; });
addEventListener("scroll", () => { tipp.hidden = true; }, { passive: true });

try {
  const antwort = await fetch("data.json");
  if (!antwort.ok) throw new Error(String(antwort.status));
  start(await antwort.json());
} catch (fehler) {
  console.error(fehler);
  $("#spuren").textContent = "Die Daten konnten nicht geladen werden. Bitte die Seite neu laden.";
}
