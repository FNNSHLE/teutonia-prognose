(function () {
  'use strict';
  const APP = 'Anwurf';
  const ABSENDER = 'Anwurf ist ein privates Fan-Projekt, kein Angebot von SC Teutonia 10 oder handball.net. Daten: handball.net.';
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const merk = {
    get(k, d) { try { const v = localStorage.getItem('hbprog.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('hbprog.' + k, JSON.stringify(v)); } catch (e) {} },
  };
  // Früher eine eigene Trainerinnen-Ansicht (#trainerin). Jetzt für alle sichtbar und nicht mehr eigens gekennzeichnet;
  // die Konstante bleibt, damit die Bedingungen im Code lesbar bleiben.
  const TRAINERIN = true;

  // ================= Zahlensatz =================
  const NB = ' ', MINUS = '−';
  const dez = (x, n = 1) => x.toFixed(n).replace('.', ',').replace('-', MINUS);
  const vz = (x, n = 1) => { const r = Number(x.toFixed(n)); return (r > 0 ? '+' : r < 0 ? MINUS : '±') + Math.abs(r).toFixed(n).replace('.', ','); };
  const vzGanz = x => { const r = Math.round(x); return (r > 0 ? '+' : r < 0 ? MINUS : '±') + Math.abs(r); };
  const pct = x => Math.round(x * 100) + NB + '%';
  function drei(a, b, c) {
    const roh = [a, b, c].map(x => x * 100), ganz = roh.map(Math.floor);
    let rest = 100 - ganz.reduce((x, y) => x + y, 0);
    roh.map((x, i) => [x - ganz[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (rest > 0) { ganz[i]++; rest--; } });
    return ganz;
  }
  const stand = (a, b) => `${a}${NB}:${NB}${b}`;

  const D = window.HB_DATA;
  if (!D || !D.pages || !D.pages.length) {
    $('#inhalt').innerHTML = `<div class="leer" style="padding-top:20vh">${ico('tafel')}<b>Noch keine Daten</b><p>Öffne ${APP} über „Start (Mac)“ oder „Start (Windows)“. Beim ersten Start braucht es Internet.</p></div>`;
    return;
  }

  // ================= Daten =================
  const roh = D.pages.flatMap(p => p.data || []);
  const teams = {};
  const spiele = roh.map(m => {
    [m.local, m.visitor].forEach(t => { if (t && !teams[t.id]) teams[t.id] = { id: t.id, roh: t.name, logo: t.club && t.club.logo }; });
    // Von Hand eingetragener Endstand (daten/ergebnisse.js), solange handball.net das Spiel noch nicht abgeschlossen hat
    const hand = !m.status.is_finished && (window.HB_ERGEBNISSE || {})[m.id];
    const r = hand ? { local: hand.heim, visitor: hand.gast } : m.result || {};
    const fertig = m.status.is_finished || !!hand;
    // 0:0 bei einem beendeten Spiel ist eine Wertung am grünen Tisch (z. B. Absage), kein echtes Ergebnis
    const hat = typeof r.local === 'number' && typeof r.visitor === 'number' && !(r.local === 0 && r.visitor === 0);
    const inst = m.field && m.field.installation;
    // Termin aus dem HHV-Spielplan (daten/termine.js), solange handball.net noch „Termin folgt“ zeigt
    const ter = /T00:00:00/.test(m.date) && !fertig && (window.HB_TERMINE || {})[m.id];
    const datumStr = ter ? `${ter.datum}:00+00:00` : m.date;
    return {
      id: m.id, runde: m.round, datum: new Date(datumStr), terminOffen: /T00:00:00/.test(datumStr), terminHand: !!ter,
      heim: m.local.id, gast: m.visitor.id,
      toreHeim: hat ? r.local : null, toreGast: hat ? r.visitor : null,
      gewertet: fertig && hat, urteil: fertig && !hat, offen: !fertig,
      hand: !!hand,
      hzHand: hand && typeof hand.hzHeim === 'number' ? { heim: hand.hzHeim, gast: hand.hzGast } : null,
      halle: inst ? String(inst.name || '').replace(/^\d+\s*[-–]\s*/, '') : (m.field && m.field.name) || (ter && ter.halle) || '',
      adresse: inst && inst.address ? inst.address : (ter && ter.adresse) || '',
      lat: inst && inst.latitude, lon: inst && inst.longitude,
    };
  }).filter(g => g.heim && g.gast).sort((a, b) => a.datum - b.datum || a.runde - b.runde);
  const spielNach = {}; spiele.forEach(g => spielNach[g.id] = g);
  const teamIds = Object.keys(teams).map(Number);
  const gewertet = spiele.filter(g => g.gewertet);
  const offen = spiele.filter(g => g.offen);
  const urteile = spiele.filter(g => g.urteil);
  // Abgesagt ohne Wertung (daten/urteile.js mit abgesagt: true): wird überall gezeigt, bringt aber keine Punkte
  const abg = g => !!(g && g.urteil && URTEIL_HAND[g.id] && URTEIL_HAND[g.id].abgesagt);
  const URTEIL_HAND = window.HB_URTEILE || {};
  const ligaName = normalisiere((roh[0] && roh[0].phase && roh[0].phase.name) || 'Liga').replace(/\s*\(\d+\)$/, '');
  const DETAILS = window.HB_DETAILS || {};

  function normalisiere(s) {
    return String(s).replace(/\s+[–—-]\s+/g, ' · ').split(' ').map(w => {
      if (/^(SC|TSV|TV|FC|HT|TH|SG|HSG|SV|TUS|VFL|MTV|TSG|HG|HL|II|III|IV|V|VI)$/.test(w)) return w === 'TUS' ? 'TuS' : w === 'VFL' ? 'VfL' : w;
      if (w.length > 1 && w === w.toUpperCase() && /[A-ZÄÖÜ]{2,}/.test(w)) return w.split('-').map(t => t.charAt(0) + t.slice(1).toLowerCase()).join('-');
      return w;
    }).join(' ');
  }
  // Adresse wie „NEUMOORSTüCK 1, 21147 HAMBURG“ in Titelschreibung
  const adresseSchoen = a => String(a).toLowerCase().replace(/(^|[\s,/-])([a-zäöüß])/g, (m, p, c) => p + c.toUpperCase()).replace(/(\d)([A-Z])/g, '$1$2');
  teamIds.forEach(id => {
    const t = teams[id];
    t.lang = normalisiere(t.roh);
    t.kurz = t.lang.replace(/^(SC|TSV|TV|FC|HT|TH|SG|HSG|SV|TuS|VfL|MTV|TSG)\s+/, '');
    t.mono = t.kurz.replace(/[^A-Za-zÄÖÜäöü]/g, '').slice(0, 2).toUpperCase();
  });
  const kurz = id => teams[id] ? teams[id].kurz : '?';
  const lang = id => teams[id] ? teams[id].lang : '?';
  window.kurzname = kurz;
  const UNSER = D.teamId;

  // ================= Modelle =================
  const modell = schaetzeModell(gewertet, teamIds);
  const vorher = {}, cache = {};
  // Chance vor dem Anpfiff auch für von Hand gewertete Spiele am grünen Tisch (daten/urteile.js)
  gewertet.concat(urteile.filter(g => URTEIL_HAND[g.id])).forEach(g => {
    const tag = g.datum.toISOString().slice(0, 10);
    if (!cache[tag]) cache[tag] = schaetzeModell(gewertet.filter(x => x.datum.toISOString().slice(0, 10) < tag), teamIds);
    vorher[g.id] = prognose(cache[tag], g.heim, g.gast);
  });
  const B = werteSpielberichteAus(DETAILS, spiele, modell, goalkeeperIds(window.HB_TORWART));
  const muster = teamMuster(spiele, B.verlaeufe, teamIds);
  const K = teamKennzahlen(DETAILS, spiele, B.verlaeufe, teamIds);
  const LIGA = ligaKennzahlen(K);
  const alleSp = Object.values(B.teams).flatMap(t => t.liste);
  const spNach = {}; alleSp.forEach(s => spNach[s.id] = s);
  // Torhüterinnen aus der eigenen Erfassung (window.HB_TORWART, app/goalkeepers.js): Kennzahlen an die
  // Spielerin hängen; ab genug Würfen ersetzt die Paradenquote die generische Torwirkung.
  const TW = evaluateGoalkeepers(window.HB_TORWART || []);
  Object.values(TW.players).forEach(t => {
    const s = spNach[t.playerId]; if (!s) return;
    s.torwart = true; s.tw = t;
    if (t.reliable) s.einfluss = Math.max(SPIELERIN.MIN, Math.min(SPIELERIN.MAX, t.influence));
  });
  Object.values(B.teams).forEach(t => t.liste.sort((a, b) => b.einfluss - a.einfluss || b.tore - a.tore));

  const eigeneTab = tabelleAus(gewertet, teamIds);
  const stRoh = (D.standings && D.standings.data) || [];
  const maxRunde = Math.max(0, ...gewertet.map(g => g.runde));
  const offiziell = {};
  stRoh.forEach(z => { const id = z.team.id; if (!offiziell[id] || z.round > offiziell[id].round) offiziell[id] = z; });
  // Offizielle Tabelle nur, wenn sie alle beendeten Spiele enthält. handball.net zieht sie oft erst Tage später
  // nach; dann rechnet die App selbst und übernimmt aus der offiziellen nur die Punkte aus Urteilen.
  const offAlle = Object.keys(offiziell).length === teamIds.length;
  const urteileAuto = urteile.filter(g => !URTEIL_HAND[g.id]);
  const gewertetOff = gewertet.filter(g => !g.hand);
  // Pro Team: enthält die offizielle Tabelle mindestens alle Spiele mit Ergebnis? Urteile ohne Wertung (z. B. Absage,
  // bei handball.net „beendet durch Sanktion“, aber noch keine Punkte) zählen erst, wenn die offizielle Tabelle sie führt.
  const offAktuell = offAlle && teamIds.every(id => offiziell[id].played >= gewertetOff.filter(g => g.heim === id || g.gast === id).length);
  const bonus = {};
  let tabelle;
  if (offAktuell) {
    tabelle = Object.values(offiziell).sort((a, b) => a.position - b.position).map(z => ({ id: z.team.id, sp: z.played, s: z.won, u: z.drawn, n: z.lost, tp: z.goals_for, tm: z.goals_against, pkt: z.points }));
    tabelle.forEach(z => { const e = eigeneTab.find(x => x.id === z.id); bonus[z.id] = Math.max(0, z.pkt - e.pkt); });
    // Von Hand eingetragene Wertungen dazurechnen, solange die offizielle Tabelle das Spiel noch nicht zählt
    tabelle.forEach(z => {
      const bekannt = gewertetOff.concat(urteileAuto).filter(g => g.heim === z.id || g.gast === z.id).length;
      if (z.sp > bekannt) return;
      urteile.filter(g => URTEIL_HAND[g.id] && !abg(g) && (g.heim === z.id || g.gast === z.id)).forEach(g => {
        const p = g.heim === z.id ? URTEIL_HAND[g.id].heim : URTEIL_HAND[g.id].gast, q = g.heim === z.id ? URTEIL_HAND[g.id].gast : URTEIL_HAND[g.id].heim;
        z.pkt += p; z.sp += 1; if (p > q) z.s += 1; else if (p < q) z.n += 1; else z.u += 1;
        bonus[z.id] = (bonus[z.id] || 0) + p;
      });
      // Von Hand eingetragene Endstände (daten/ergebnisse.js) ebenso
      gewertet.filter(g => g.hand && (g.heim === z.id || g.gast === z.id)).forEach(g => {
        const a = g.heim === z.id ? g.toreHeim : g.toreGast, b = g.heim === z.id ? g.toreGast : g.toreHeim;
        z.sp += 1; z.tp += a; z.tm += b; if (a > b) { z.s += 1; z.pkt += 2; } else if (a < b) z.n += 1; else { z.u += 1; z.pkt += 1; }
      });
    });
    // Bei Punktgleichheit gilt die Reihenfolge von handball.net (direkter Vergleich), sonst Tordifferenz
    const offPos = id => offiziell[id] && typeof offiziell[id].position === 'number' ? offiziell[id].position : 99;
    tabelle.sort((a, b) => b.pkt - a.pkt || offPos(a.id) - offPos(b.id) || (b.tp - b.tm) - (a.tp - a.tm) || b.tp - a.tp);
  } else {
    // Von Hand eingetragene Wertungen (daten/urteile.js) gehen vor, die übrigen Urteile kommen aus der offiziellen Tabelle
    const urteilVon = id => urteile.filter(g => (g.heim === id || g.gast === id) && !URTEIL_HAND[g.id]).length;
    tabelle = eigeneTab.map(z => {
      const r = { id: z.id, sp: z.sp, s: z.s, u: z.u, n: z.n, tp: z.tp, tm: z.tm, pkt: z.pkt, mpkt: z.mpkt }, nu = urteilVon(z.id);
      urteile.filter(g => URTEIL_HAND[g.id] && !abg(g) && (g.heim === z.id || g.gast === z.id)).forEach(g => {
        const p = g.heim === z.id ? URTEIL_HAND[g.id].heim : URTEIL_HAND[g.id].gast, q = g.heim === z.id ? URTEIL_HAND[g.id].gast : URTEIL_HAND[g.id].heim;
        r.pkt += p; r.mpkt += q; r.sp += 1; if (p > q) r.s += 1; else if (p < q) r.n += 1; else r.u += 1;
        bonus[z.id] = (bonus[z.id] || 0) + p;
      });
      if (!nu) return r;
      // Punkte aus Urteilen: offizielle Punkte minus eigene Punkte aus genauso vielen gewerteten Spielen wie offiziell gezählt
      const o = offiziell[z.id], frueh = gewertet.filter(g => g.heim === z.id || g.gast === z.id).slice(0, o ? Math.max(0, o.played - nu) : 0);
      const pFrueh = frueh.reduce((a, g) => { const eig = g.heim === z.id ? g.toreHeim - g.toreGast : g.toreGast - g.toreHeim; return a + (eig > 0 ? 2 : eig === 0 ? 1 : 0); }, 0);
      const b = o ? Math.max(0, Math.min(2 * nu, o.points - pFrueh)) : 0;
      bonus[z.id] = (bonus[z.id] || 0) + b; r.pkt += b; r.sp += nu; r.s += Math.floor(b / 2); r.n += nu - Math.floor(b / 2); r.mpkt += 2 * nu - b;
      return r;
    }).sort((x, y) => y.pkt - x.pkt || x.mpkt - y.mpkt || (y.tp - y.tm) - (x.tp - x.tm) || y.tp - x.tp);
  }
  const platz = id => tabelle.findIndex(z => z.id === id) + 1;
  const verlaufTab = {};
  stRoh.forEach(z => { if (z.round <= maxRunde) (verlaufTab[z.team.id] = verlaufTab[z.team.id] || {})[z.round] = z.position; });
  const simBasis = simuliereSaison(modell, gewertet, offen, teamIds, 5000, {}, bonus);
  const rang = teamIds.slice().sort((a, b) => staerke(modell, b) - staerke(modell, a));

  // ================= Was hat sich geändert? =================
  // Neu = alle Ergebnisse der letzten 7 Tage bis zum jüngsten Ergebnis. Verglichen wird der Stand ohne diese Spiele
  // (Tabelle und Modell) mit dem jetzigen: Platz, wer vorbeigezogen ist, Siegchancen der nächsten eigenen Spiele.
  const AEND = (() => {
    const fertig = gewertet.concat(urteile);
    if (!fertig.length || !teams[UNSER]) return null;
    const tag = d => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const jungst = Math.max(...fertig.map(g => tag(g.datum)));
    // Nur die letzte Spielwoche: Montag bis Sonntag der Woche mit dem jüngsten Ergebnis
    const montag = jungst - ((new Date(jungst).getUTCDay() + 6) % 7) * 864e5;
    const neu = fertig.filter(g => tag(g.datum) >= montag).sort((a, b) => a.datum - b.datum || (a.heim === UNSER || a.gast === UNSER ? -1 : 0));
    const gewV = gewertet.filter(g => !neu.includes(g)), urtV = urteile.filter(g => !neu.includes(g));
    if (!gewV.length) return null;
    const tabV = tabelleAus(gewV, teamIds).map(z => {
      const r = Object.assign({}, z), nu = urtV.filter(g => g.heim === z.id || g.gast === z.id).length;
      if (nu) { const b = Math.min(2 * nu, bonus[z.id] || 0); r.pkt += b; r.sp += nu; r.mpkt += 2 * nu - b; }
      return r;
    }).sort((x, y) => y.pkt - x.pkt || x.mpkt - y.mpkt || (y.tp - y.tm) - (x.tp - x.tm) || y.tp - x.tp);
    const platzV = id => tabV.findIndex(z => z.id === id) + 1;
    const mV = schaetzeModell(gewV, teamIds);
    const chance = (m, g) => { const p = prognose(m, g.heim, g.gast); return g.heim === UNSER ? p.pHeim : p.pGast; };
    const meine = offen.filter(g => g.heim === UNSER || g.gast === UNSER).slice(0, 4);
    const chancen = meine.map(g => ({ g, geg: g.heim === UNSER ? g.gast : g.heim, vorher: Math.round(chance(mV, g) * 100), jetzt: Math.round(chance(modell, g) * 100) }))
      .map(x => Object.assign(x, { d: x.jetzt - x.vorher }));
    const vorbei = teamIds.filter(id => id !== UNSER && platzV(id) > platzV(UNSER) && platz(id) < platz(UNSER));
    const zurueck = teamIds.filter(id => id !== UNSER && platzV(id) < platzV(UNSER) && platz(id) > platz(UNSER));
    return { neu, von: new Date(montag), bis: new Date(montag + 6 * 864e5), platzVorher: platzV(UNSER), platzJetzt: platz(UNSER), vorbei, zurueck, chancen, chanceVon: g => chancen.find(x => x.g === g) };
  })();
  function ergebnisSatz(g) {
    if (abg(g)) return `${kurz(g.heim)} gegen ${kurz(g.gast)}: abgesagt`;
    if (g.urteil) return URTEIL_HAND[g.id] ? `${kurz(g.heim)} gegen ${kurz(g.gast)}: ${URTEIL_HAND[g.id].notiz}` : `${kurz(g.heim)} gegen ${kurz(g.gast)} am grünen Tisch gewertet`;
    const sieger = g.toreHeim > g.toreGast ? g.heim : g.toreHeim < g.toreGast ? g.gast : null;
    const st = g.toreHeim >= g.toreGast ? stand(g.toreHeim, g.toreGast) : stand(g.toreGast, g.toreHeim);
    if (!sieger) return `${kurz(g.heim)} und ${kurz(g.gast)} spielen ${stand(g.toreHeim, g.toreGast)} unentschieden`;
    const verlierer = sieger === g.heim ? g.gast : g.heim;
    return `${kurz(sieger)} gewinnt ${st} ${sieger === g.heim ? 'gegen' : 'bei'} ${kurz(verlierer)}`;
  }
  function platzSatz(a) {
    const nennen = l => l.map(id => kurz(id)).join(' und ');
    if (a.platzJetzt === a.platzVorher) return `Ihr bleibt auf Platz ${a.platzJetzt}.`;
    const wegen = a.platzJetzt > a.platzVorher ? (a.vorbei.length ? ` ${nennen(a.vorbei)} ${a.vorbei.length > 1 ? 'sind' : 'ist'} an euch vorbeigezogen.` : '') : (a.zurueck.length ? ` Ihr habt ${nennen(a.zurueck)} überholt.` : '');
    return `Ihr ${a.platzJetzt > a.platzVorher ? 'rutscht' : 'klettert'} von Platz ${a.platzVorher} auf Platz ${a.platzJetzt}.${wegen}`;
  }
  function chanceSatz(x) {
    const wo = x.g.heim === UNSER ? 'gegen' : 'bei';
    if (Math.abs(x.d) < 1) return `${wo} ${kurz(x.geg)}: unverändert ${x.jetzt} %`;
    return `${wo} ${kurz(x.geg)}: ${x.vorher} % → <b>${x.jetzt} %</b> <span class="delta ${x.d > 0 ? 'plus' : 'minus'}">${x.d > 0 ? '+' : MINUS}${Math.abs(x.d)}</span>`;
  }

  // ================= Zustand =================
  // Der Fokus wird bewusst nicht gespeichert: Beim Öffnen zeigt die App immer das eigene Team.
  let fokus = teams[UNSER] ? UNSER : teamIds[0];
  let bereich = merk.get('bereich', 'heute');
  const ui = { spieleTeam: 'fokus', spieleStatus: 'alle', tabelleAnsicht: 'tabelle', spSuche: '', spTeam: UNSER, spSort: 'tore', tmSort: 'staerke', tmAb: true };
  let fest = merk.get('fest', {}); Object.keys(fest).forEach(k => { if (!spielNach[k] || !spielNach[k].offen) delete fest[k]; });
  const labor = { spiel: null, dabei: {}, eigene: merk.get('eigene', {}), form: { f: 0, g: 0 }, neutral: false, offen: null };
  const kader = merk.get('kader', {});
  const datumKurz = iso => { const [j, m, t] = String(iso).split('-'); return `${t}.${m}.${j}`; };
  const kaderVon = id => (kader[id] = kader[id] || { verf: {}, pins: {} });
  // Zu- und Absagen aus SpielerPlus (daten/zusagen.js, von Hand gepflegt). Für das Spiel g einmal je Stand in den
  // lokalen Kader übernehmen; danach kann man am Gerät weiter umschalten, bis ein neuer Stand kommt.
  const ZUSAGEN = window.HB_ZUSAGEN || {};
  function zusagenFuer(g) { const z = g && (g.heim === UNSER || g.gast === UNSER) ? ZUSAGEN[g.id] : null; return z && Array.isArray(z.dabei) ? z : null; }
  const immerRaus = Array.isArray(ZUSAGEN.immerRaus) ? ZUSAGEN.immerRaus : [];
  // „Immer raus“ (z. B. die ganze Saison weg): bleibt in Listen sichtbar, aber ausgegraut, und fehlt im Matchplan,
  // auf dem Kabinenblatt und in der WhatsApp-Nachricht. Dafür bekommt der Matchplan eine Sicht ohne sie (Bmp).
  const istRaus = s => !!s && immerRaus.includes(s.id);
  const rausGrund = s => (ZUSAGEN.grund && ZUSAGEN.grund[s.id]) || 'Diese Saison nicht dabei';
  const Bmp = Object.assign({}, B, { teams: Object.fromEntries(Object.entries(B.teams).map(([k, t]) => [k, Object.assign({}, t, { liste: t.liste.filter(s => !istRaus(s)) })])) });
  // Matchplan ohne „Anfragen“ (AU2): für das Team nicht hilfreich
  const matchplanFuer = (g, f) => { const mp = erzeugeMatchplan({ modell, B: Bmp, K, liga: LIGA, g, fokus: f, eigene: labor.eigene, tw: TW }); mp.empfehlungen = mp.empfehlungen.filter(e => e.id !== 'AU2'); return mp; };
  function zusagenAnwenden(g) {
    if (!g || fokus !== UNSER || !B.teams[UNSER]) return;
    const z = zusagenFuer(g), kd = kaderVon(UNSER);
    const key = z ? `${g.id}@${z.stand}` : `${g.id}@raus:${immerRaus.join(',')}`;
    if (kd.zusagen === key) return;
    if (z) { kd.verf = {}; B.teams[UNSER].liste.forEach(s => { if (!z.dabei.includes(s.id)) kd.verf[s.id] = false; }); }
    immerRaus.forEach(id => { kd.verf[id] = false; });
    kd.zusagen = key; merk.set('kader', kader);
  }

  // ================= Perspektive =================
  function sicht(g) {
    const dabei = g.heim === fokus || g.gast === fokus;
    return { dabei, heim: g.heim === fokus, gegner: dabei ? (g.heim === fokus ? g.gast : g.heim) : null };
  }
  function ausFokus(p, g) {
    const s = sicht(g);
    if (!s.dabei) return { a: p.pHeim, u: p.pRemis, b: p.pGast, neutral: true };
    return s.heim ? { a: p.pHeim, u: p.pRemis, b: p.pGast } : { a: p.pGast, u: p.pRemis, b: p.pHeim };
  }
  // Streifen aus Fokus-Sicht: Sieg links
  function streifen(w, dick) {
    const r = drei(w.a, w.u, w.b);
    const c = w.neutral ? ['h', 'u', 'g'] : ['s', 'u', 'n'];
    const lab = w.neutral ? ['Heim', 'Remis', 'Gast'] : ['Sieg', 'Remis', 'Niederlage'];
    return `<div class="streifen${dick ? '' : ' d'}" role="img" aria-label="${lab.map((l, i) => l + ' ' + r[i] + ' Prozent').join(', ')}">${r.map((v, i) => `<i class="${c[i]}" style="flex:${Math.max(v, 1)} 1 0"></i>`).join('')}</div>`;
  }
  // Streifen räumlich an Heim und Gast gebunden (Spiel-Sheet, Labor): Farbe aus Fokus-Sicht
  function streifenHG(p, g, dick) {
    const s = sicht(g), r = drei(p.pHeim, p.pRemis, p.pGast);
    const c = !s.dabei ? ['h', 'u', 'g'] : s.heim ? ['s', 'u', 'n'] : ['n', 'u', 's'];
    return `<div class="streifen${dick ? '' : ' d'}" role="img" aria-label="Sieg ${esc(kurz(g.heim))} ${r[0]} Prozent, Remis ${r[1]} Prozent, Sieg ${esc(kurz(g.gast))} ${r[2]} Prozent">${r.map((v, i) => `<i class="${c[i]}" style="flex:${Math.max(v, 1)} 1 0"></i>`).join('')}</div>`;
  }
  function dreiHG(p, g) {
    const s = sicht(g), r = drei(p.pHeim, p.pRemis, p.pGast);
    const farbe = i => !s.dabei || i === 1 ? '' : ((i === 0) === s.heim ? 'plus' : 'minus');
    const lab = [`Sieg ${esc(kurz(g.heim))}`, 'Remis', `Sieg ${esc(kurz(g.gast))}`];
    return `<div class="ergebnis3">${r.map((v, i) => `<div><div class="w ${farbe(i)}">${v}<span class="pz">%</span></div><div class="lab">${lab[i]}</div></div>`).join('')}</div>`;
  }
  const erwartet = (p, g) => `Erwartet etwa ${esc(kurz(g.heim))} ${Math.round(p.eHeim)}, ${esc(kurz(g.gast))} ${Math.round(p.eGast)}`;
  const ergebnisAus = (g, id) => {
    if (abg(g)) return 'A';
    const u = g.urteil && URTEIL_HAND[g.id];
    const e = u ? (g.heim === id ? u.heim - u.gast : u.gast - u.heim) : g.heim === id ? g.toreHeim - g.toreGast : g.toreGast - g.toreHeim;
    return e > 0 ? 'S' : e < 0 ? 'N' : 'U';
  };
  // Stand aus Sicht eines Teams; bei einer Wertung am grünen Tisch steht dort „Wertung“
  const standSicht = (g, id) => abg(g) ? 'abgesagt' : g.urteil ? 'Wertung' : g.heim === id ? stand(g.toreHeim, g.toreGast) : stand(g.toreGast, g.toreHeim);
  const SUN = { S: 'Sieg', U: 'Remis', N: 'Niederlage', A: 'Abgesagt' };

  // ================= Icons =================
  function ico(n, k) {
    const P = {
      tafel: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>',
      mikro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
      kamera: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
      extern: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
      play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
      pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
      ausruf: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 6.5v7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.5" fill="#fff" stroke="none"/>',
      download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
      stern: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
      plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 12l2 2 4-4"/>',
      kalender: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
      tabelle: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
      labor: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
      trikot: '<path d="M8 3l-4 3 2 4 2-1v12h8V9l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
      schilde: '<path d="M8 4l5 2v5c0 4-2.5 6.5-5 8-2.5-1.5-5-4-5-8V6zM16 4l5 2v5c0 4-2.5 6.5-5 8"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
      mehr: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
      chev: '<path d="M8 10l4 4 4-4"/>', chevr: '<path d="M10 7l5 5-5 5"/>',
      zu: '<path d="M7 7l10 10M17 7L7 17"/>', haken: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
      druck: '<path d="M7 9V4h10v5M7 17H5a1 1 0 01-1-1v-6a1 1 0 011-1h14a1 1 0 011 1v6a1 1 0 01-1 1h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>',
      uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      teilen: '<path d="M12 4v11M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5"/>',
      pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
      ort: '<path d="M12 21s-6-5.5-6-10a6 6 0 0112 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
      schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
      tor: '<path d="M4 20V6h16v14"/><path d="M4 11h16M9.3 6v14M14.7 6v14M4 15.5h16"/>',
    };
    return `<svg class="ico${k ? ' k' : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  }
  const wortmarke = gr => `<span class="wortmarke"${gr ? ` style="font-size:${gr}px"` : ''}>${APP}<span class="ws" aria-hidden="true"><i></i><i></i><i></i></span></span>`;

  function logo(id, g = 20) {
    // Zuerst die lokale Kopie aus daten/logos/ (scripts/logos.sh), sonst das Original bei Handball 360
    const t = teams[id], lk = (window.HB_LOGOS || {})[id];
    const src = lk ? `../daten/logos/${id}.jpg?u=${encodeURIComponent(lk)}` : t && t.logo;
    const fallback = lk && t && t.logo ? `if(!this.dataset.f){this.dataset.f=1;this.src='${esc(t.logo)}'}else this.remove()` : 'this.remove()';
    const img = src ? `<img alt="" loading="lazy" src="${esc(src)}" onload="this.classList.add('da')" onerror="${fallback}">` : '';
    return `<span class="logo l${g}" aria-hidden="true"><span class="mono">${esc(t ? t.mono : '?')}</span>${img}</span>`;
  }
  // Spielerin als runder Avatar. Fotos gibt es nur fürs eigene Team (nur dieses hat zugestimmt, scripts/fotos.sh);
  // alle anderen, auch ohne Foto, bekommen Initialen.
  const FOTOS = window.HB_FOTOS || {};
  const initialen = name => String(name || '').trim().split(/\s+/).filter(Boolean).map((w, i, a) => i === 0 || i === a.length - 1 ? w.charAt(0) : '').join('').toUpperCase() || '?';
  function avatar(id, name, team, g = 32) {
    const k = Number(team) === Number(UNSER) && FOTOS[id];
    const img = k ? `<img alt="" loading="lazy" src="../daten/fotos/${encodeURIComponent(id)}.jpg?u=${encodeURIComponent(k)}" onload="this.classList.add('da')" onerror="this.remove()">` : '';
    return `<span class="ava a${g}" aria-hidden="true"><span class="ini">${esc(initialen(name))}</span>${img}</span>`;
  }
  const ava = (s, g) => avatar(s.id, s.name, s.team, g);
  // Von Hand gepflegte Positionen und ein Satz je Spielerin des eigenen Teams (daten/profile.js)
  const PROFIL = window.HB_PROFILE || {};
  const POS = { TW: 'Torhüterin', LA: 'Linksaußen', RL: 'Rückraum links', RM: 'Rückraum Mitte', RR: 'Rückraum rechts', RA: 'Rechtsaußen', KM: 'Kreis' };
  const profil = s => Number(s.team) === Number(UNSER) ? PROFIL[s.id] || null : null;
  const positionen = s => { const p = profil(s); return p && Array.isArray(p.position) ? p.position.filter(x => POS[x]) : []; };
  const posKurz = s => positionen(s).join('/');
  const mitPos = s => posKurz(s) ? `${posKurz(s)} · ` : '';
  const aemter = s => { const p = profil(s); return p && Array.isArray(p.aemter) ? p.aemter.filter(Boolean) : []; };

  // ================= Datum (Ortszeit mit falscher UTC-Kennung, UTC-Werte direkt lesen) =================
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  const zeit = d => String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  const tagKurz = d => String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.';
  const tagLang = d => `${WT[d.getUTCDay()]}, ${d.getUTCDate()}. ${MON[d.getUTCMonth()]}`;
  function tageBis(d) {
    const h = new Date(); const heute = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
    return Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - heute) / 864e5);
  }
  const naechstes = id => offen.filter(g => g.heim === id || g.gast === id)[0];
  const spieleVon = id => gewertet.filter(g => g.heim === id || g.gast === id);
  // Für Form-Anzeigen: gewertete Spiele plus von Hand gewertete Spiele am grünen Tisch, nach Datum
  const formVon = id => gewertet.concat(urteile.filter(g => URTEIL_HAND[g.id])).filter(g => g.heim === id || g.gast === id).sort((a, b) => a.datum - b.datum);
  const routeLink = g => g.lat && g.lon ? `<a class="route" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.lat + ',' + g.lon)}" target="_blank" rel="noopener">Route</a>` : '';

  // ================= Bereiche =================
  const BEREICHE = [
    { id: 'heute', name: 'Start', kurz: 'Start', ico: 'tafel' },
    { id: 'matchplan', name: 'Matchplan', kurz: 'Matchplan', ico: 'plan' },
    { id: 'spiele', name: 'Spiele', kurz: 'Spiele', ico: 'kalender' },
    { id: 'tabelle', name: 'Tabelle', kurz: 'Tabelle', ico: 'tabelle' },
    { id: 'labor', name: 'Durchspielen', kurz: 'Durchspielen', ico: 'labor' },
    { id: 'spielerinnen', name: 'Spielerinnen', kurz: 'Spielerinnen', ico: 'trikot' },
    { id: 'teams', name: 'Teams', kurz: 'Teams', ico: 'schilde' },
    { id: 'social', name: 'Social & Assets', kurz: 'Social', ico: 'kamera' },
    { id: 'podcast', name: 'Analyse-Podcast', kurz: 'Podcast', ico: 'mikro' },
    { id: 'training', name: 'Training', kurz: 'Training', ico: 'labor' },
    { id: 'erfassung', name: 'Torhüterin erfassen', kurz: 'Erfassung', ico: 'tor' },
    { id: 'methodik', name: 'So rechnet Anwurf', kurz: 'Methodik', ico: 'info' },
  ];
  // Bereich per Link öffnen, z. B. app/index.html#erfassung für die Bank
  const bereichAusHash = () => { const h = location.hash.replace('#', '').toLowerCase(); return BEREICHE.some(b => b.id === h) ? h : null; };
  if (bereichAusHash()) bereich = bereichAusHash();
  const geholt = new Date(D.fetchedAt);
  const datenstand = `Datenstand ${geholt.toLocaleDateString('de-DE')} ${geholt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;

  function gerüst() {
    $('#seitenleiste').innerHTML = `
      <div class="marke">${wortmarke(24)}</div>
      <button class="wechsler" data-aktion="team">${logo(fokus, 28)}<span class="txt"><span class="n" style="display:block">${esc(kurz(fokus))}</span><small>Platz ${platz(fokus)} · ${(tabelle.find(z => z.id === fokus) || {}).pkt || 0} Punkte</small></span>${ico('chev', 1)}</button>
      <button class="btn prim erfassen-knopf${bereich === 'erfassung' ? ' an' : ''}" data-bereich="erfassung">${ico('tor', 1)}<span>${erfassungLaeuft() ? 'Erfassung läuft' : 'Torhüterin erfassen'}</span>${erfassungLaeuft() ? '<span class="punkt" aria-hidden="true"></span>' : ''}</button>
      <nav>${BEREICHE.filter(b => b.id !== 'erfassung').map((b, i) => `${i === 4 ? '<div class="luecke"></div>' : ''}<button data-bereich="${b.id}" class="${bereich === b.id ? 'an' : ''}">${ico(b.ico)}${b.name}</button>`).join('')}</nav>
      <div class="fuss">${esc(datenstand)}<div class="absender">${esc(ABSENDER)}</div></div>`;
    $('#kopf').innerHTML = `<button class="wechsler" data-aktion="team" aria-label="Team wählen">${logo(fokus, 24)}<span class="n">${esc(kurz(fokus))}</span>${ico('chev', 1)}</button><span class="platz"></span>
      `;
    const tabs = ['heute', 'matchplan', 'spiele', 'tabelle'];
    $('#tabbar').innerHTML = tabs.map(id => { const b = BEREICHE.find(x => x.id === id); return `<button data-bereich="${id}" class="${bereich === id ? 'an' : ''}">${ico(b.ico)}<span>${b.kurz}</span></button>`; }).join('') +
      `<button data-aktion="mehr" class="${tabs.includes(bereich) ? '' : 'an'}">${ico('mehr')}<span>Mehr</span></button>`;
  }

  // ================= Sheet =================
  const sheet = $('#sheet');
  function oeffneSheet(titel, html) {
    sheet.innerHTML = `<div class="skopf"><h2 class="titel" id="sheetTitel">${titel}</h2><button class="zu" data-aktion="zu" aria-label="Schließen"><span>${ico('zu', 1)}</span></button></div><div class="sinhalt">${html}</div>`;
    sheet.setAttribute('aria-labelledby', 'sheetTitel');
    if (!sheet.open) { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', ''); }
    sheet.querySelector('.sinhalt').scrollTop = 0;
  }
  function schliesseSheet() { if (sheet.open) sheet.close ? sheet.close() : sheet.removeAttribute('open'); }
  sheet.addEventListener('click', e => { if (e.target === sheet) schliesseSheet(); });

  // ================= Bausteine =================
  const seitenkopf = (titel, metaZeile, rechts) => `<div class="seitenkopf"><div><h1 class="h1">${titel}</h1>${metaZeile ? `<div class="meta">${metaZeile}</div>` : ''}</div>${rechts || ''}</div>`;
  const modul = (titel, inhalt, opt = {}) => `<section class="modul${opt.klasse ? ' ' + opt.klasse : ''}"${opt.id ? ` id="${opt.id}"` : ''}>${titel ? `<div class="mkopf"><div>${opt.eyebrow ? `<span class="micro">${opt.eyebrow}</span>` : ''}<h2 class="titel">${titel}</h2></div>${opt.aktion || ''}</div>` : ''}${inhalt}${opt.fuss ? `<div class="fussnote">${opt.fuss}</div>` : ''}</section>`;
  const kachel = (lab, wert, ctx, delta) => `<div class="kachel"><div class="lab">${lab}</div><div class="kpi"><span>${wert}</span>${delta || ''}</div>${ctx ? `<div class="ctx">${ctx}</div>` : ''}</div>`;
  const etikett = (t, kontur) => `<span class="etikett${kontur ? ' kontur' : ''}">${t}</span>`;
  const ausSpielen = n => etikett(`aus ${n} Spiel${n === 1 ? '' : 'en'}`);
  const breite = (abzug = 0) => {
    const el = $('#inhalt'); const cs = getComputedStyle(document.documentElement);
    const rand = parseFloat(cs.getPropertyValue('--rand')) || 16, pad = parseFloat(cs.getPropertyValue('--pad')) || 16;
    return Math.max(260, Math.min(1040, el.clientWidth - 2 * rand) - 2 * pad - 2 - abzug);
  };

  function hinweisFokus() {
    if (fokus === UNSER) return '';
    return `<div class="hinweis">${ico('info')}<span>Du schaust auf ${esc(kurz(fokus))}.</span><button class="textaktion" data-fokus="${UNSER}">Zurück zu ${esc(kurz(UNSER))}</button></div>`;
  }

  function tafel(id) {
    const g = naechstes(id);
    if (!g) {
      const erw = simBasis.plaetze[id].indexOf(Math.max(...simBasis.plaetze[id])) + 1;
      return `<section class="tafel"><div class="zone-a"><span class="micro">Saison</span></div><div class="zahl"><div><div class="hero">${erw}.</div><div class="lab">Platz am Saisonende erwartet</div></div></div><div class="aktionen"><button class="btn prim" data-bereich="tabelle">Zur Tabelle</button></div></section>`;
    }
    const p = prognose(modell, g.heim, g.gast), w = ausFokus(p, g), r = drei(w.a, w.u, w.b);
    const s = sicht(g), t = tageBis(g.datum);
    const count = g.terminOffen ? '' : t === 0 ? '' : t === 1 ? '<span class="count">morgen</span>' : t > 1 ? `<span class="count">in ${t} Tagen</span>` : '';
    const seite = (tid, rolle) => `<div>${logo(tid, 48)}<div class="nm">${esc(kurz(tid))}</div><div class="pl">${rolle} · Platz ${platz(tid)}</div>${tid === fokus ? '<div class="fstrich"></div>' : ''}</div>`;
    const eyebrow = t === 0 && !g.terminOffen ? `Heute ist Anwurf · ${zeit(g.datum)} Uhr` : id === UNSER ? `Nächstes Spiel · Spieltag ${g.runde}` : `Nächstes Spiel von ${esc(kurz(id))}`;
    const eF = s.heim ? p.eHeim : p.eGast, eG = s.heim ? p.eGast : p.eHeim;
    return `<section class="tafel">
      <div class="zone-a"><span class="micro">${eyebrow}</span>${count}</div>
      <div class="termin">${g.terminOffen ? 'Termin noch offen' : `${tagLang(g.datum)} · ${zeit(g.datum)} Uhr · ${s.heim ? 'zu Hause' : 'auswärts'}`}</div>
      ${g.halle ? `<div class="halle">${esc(normalisiere(g.halle))}${g.adresse ? ` · ${esc(adresseSchoen(g.adresse))}` : ''} ${routeLink(g)}</div>` : ''}
      <div class="kern">
        <button class="paarung" data-spiel="${g.id}" aria-label="Spieldetails">${seite(g.heim, 'Heim')}<div class="vs">${s.heim ? 'gegen' : 'bei'}</div>${seite(g.gast, 'Gast')}</button>
        <div>
          <div class="zahl"><div><div class="hero">${r[0]}<span class="pz">%</span></div><div class="lab">Siegchance ${esc(kurz(id))}</div></div>
          <div class="neben">Remis <b>${r[1]}${NB}%</b><br>Niederlage <b>${r[2]}${NB}%</b></div></div>
          ${streifen(w, true)}
          <div class="erw">Erwartet etwa ${Math.round(eF)}${NB}:${NB}${Math.round(eG)} · aus je ${B.teams[id] ? B.teams[id].spiele.length : 0} Spielen mit Spielbericht</div>
        </div>
      </div>
      <div class="aktionen"><button class="btn prim" data-bereich="matchplan">Matchplan</button><button class="btn" data-labor="${g.id}">Durchspielen</button></div>
    </section>`;
  }

  function spielZeile(g, opt = {}) {
    const s = sicht(g), d = g.datum;
    const datum = g.terminOffen ? `<div class="wt">Termin</div><div class="tg t3">offen</div>` : `<div class="wt">${WT[d.getUTCDay()]}</div><div class="tg">${tagKurz(d)}</div>${g.offen ? `<div class="cap t2">${zeit(d)}</div>` : ''}`;
    let paar, rechts;
    if (g.gewertet) {
      const hs = g.toreHeim > g.toreGast ? 'sieger' : g.toreHeim < g.toreGast ? 'verl' : '';
      const gs = g.toreGast > g.toreHeim ? 'sieger' : g.toreGast < g.toreHeim ? 'verl' : '';
      paar = `<div class="${hs}">${logo(g.heim)}<span>${esc(kurz(g.heim))}</span></div><div class="${gs}">${logo(g.gast)}<span>${esc(kurz(g.gast))}</span></div>`;
      const v = B.verlaeufe[g.id];
      const e = s.dabei ? ergebnisAus(g, fokus) : null;
      rechts = `<div class="ergbox">${e ? `<span class="sun ${e}" aria-label="${SUN[e]}">${e}</span>` : ''}<div class="tz" style="grid-template-columns:auto"><span>${g.toreHeim}</span><span>${g.toreGast}</span></div></div>${v ? `<div class="cap t3">Halbzeit ${stand(v.halbzeit.heim, v.halbzeit.gast)}</div>` : ''}`;
    } else {
      paar = `<div>${logo(g.heim)}<span>${esc(kurz(g.heim))}</span></div><div>${logo(g.gast)}<span>${esc(kurz(g.gast))}</span></div>`;
      if (abg(g)) {
        rechts = `<div class="ergbox">${s.dabei ? '<span class="sun A" aria-label="Abgesagt">A</span>' : ''}<span class="cap t2">abgesagt</span></div><div class="cap t3">${esc(URTEIL_HAND[g.id].notiz || 'Spiel abgesagt')}</div>`;
      } else if (g.urteil && URTEIL_HAND[g.id]) {
        const u = URTEIL_HAND[g.id], e = s.dabei ? ergebnisAus(g, fokus) : null;
        paar = `<div class="${u.heim > u.gast ? 'sieger' : u.heim < u.gast ? 'verl' : ''}">${logo(g.heim)}<span>${esc(kurz(g.heim))}</span></div><div class="${u.gast > u.heim ? 'sieger' : u.gast < u.heim ? 'verl' : ''}">${logo(g.gast)}<span>${esc(kurz(g.gast))}</span></div>`;
        rechts = `<div class="ergbox">${e ? `<span class="sun ${e}" aria-label="${SUN[e]}">${e}</span>` : ''}<div class="tz" style="grid-template-columns:auto"><span>${u.heim}</span><span>${u.gast}</span></div></div><div class="cap t3">Punkte · am grünen Tisch</div>`;
      } else if (g.urteil) rechts = '<span class="cap t2">am grünen Tisch</span>';
      else {
        const p = prognose(modell, g.heim, g.gast), w = ausFokus(p, g), r = drei(w.a, w.u, w.b);
        rechts = `<div class="chance">${s.dabei ? `${r[0]}${NB}%` : `<span class="cap t2">Heim ${r[0]}${NB}%</span>`}</div>${streifen(w)}`;
      }
    }
    return `<button class="spiel${s.dabei && !opt.ohneMarke ? ' fokus' : ''}" data-spiel="${g.id}"><div class="dat">${datum}</div><div class="paar">${paar}</div><div class="erg">${rechts}</div></button>`;
  }

  function formSun(g, id, gr) { const e = ergebnisAus(g, id); return `<span class="sun ${e}${gr ? ' gross' : ''}" aria-label="${SUN[e]}"${gr ? '' : ' style="width:18px;height:18px;font-size:11px"'}>${e}</span>`; }
  function tabelleHtml(zeilen, kompakt) {
    return `<div class="${kompakt ? 'kompakt' : 'scrollx'}"><table class="tab"><thead><tr><th>#</th><th class="l">Team</th><th>Sp</th><th class="opt">S</th><th class="opt">U</th><th class="opt">N</th><th class="opt tore">Tore</th><th>Diff</th><th>${kompakt ? 'Pkt' : 'Punkte'}</th><th class="opt l form" style="padding-left:12px">Form</th></tr></thead><tbody>
      ${zeilen.map(z => { const i = platz(z.id), d = z.tp - z.tm; return `<tr class="klick${z.id === fokus ? ' f' : ''}" data-team="${z.id}"><td class="t2">${i}</td><td class="l tw"><span class="team">${logo(z.id)}<span>${esc(kurz(z.id))}</span></span></td><td>${z.sp}</td><td class="opt">${z.s}</td><td class="opt">${z.u}</td><td class="opt">${z.n}</td><td class="opt tore">${stand(z.tp, z.tm)}</td><td>${d > 0 ? '+' : d < 0 ? MINUS : ''}${Math.abs(d)}</td><td class="pk">${z.pkt}</td><td class="opt l form" style="padding-left:12px"><span style="display:inline-flex;gap:3px">${formVon(z.id).slice(-5).reverse().map(g => formSun(g, z.id)).join('')}</span></td></tr>`; }).join('')}
    </tbody></table></div>`;
  }

  // ================= Diagramme =================
  function siegchanceVerlauf(id) {
    const liste = spiele.filter(g => (g.heim === id || g.gast === id) && (!g.urteil || URTEIL_HAND[g.id]));
    if (liste.length < 2) return '';
    const W = breite(), H = 184, L = 4, R = 8, T = 16, Bt = 28;
    const x = i => L + 44 + i * (W - L - R - 44) / (liste.length - 1);
    const y = v => T + (1 - v) * (H - T - Bt);
    const jede = Math.ceil(liste.length / Math.max(4, Math.floor(W / 64)));
    let pfad = '', punkte = '';
    liste.forEach((g, i) => {
      const fertig = g.gewertet || g.urteil;
      const p = fertig ? vorher[g.id] : prognose(modell, g.heim, g.gast);
      const v = g.heim === id ? p.pHeim : p.pGast;
      pfad += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1);
      const geg = kurz(g.heim === id ? g.gast : g.heim);
      const e = fertig ? ergebnisAus(g, id) : null;
      const farbe = e ? { S: 'var(--sieg)', U: 'var(--remis)', N: 'var(--niederlage)', A: 'var(--text-3)' }[e] : 'var(--bg-1)';
      const info = `${g.terminOffen ? 'Termin offen' : tagKurz(g.datum)} ${g.heim === id ? 'gegen' : 'bei'} ${geg} · Siegchance ${pct(v)}` + (g.gewertet ? ` · ${stand(g.toreHeim, g.toreGast)}` : abg(g) ? ' · abgesagt' : g.urteil ? ` · ${ergebnisAus(g, id) === 'S' ? 'Sieg' : ergebnisAus(g, id) === 'N' ? 'Niederlage' : 'Remis'} am grünen Tisch` : '');
      punkte += `<g class="pkt" data-wert="${esc(info)}" data-spiel="${g.id}" style="cursor:pointer"><circle cx="${x(i)}" cy="${y(v)}" r="14" fill="transparent"/><circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${farbe}" stroke="${e ? farbe : 'var(--accent)'}" stroke-width="2"/></g>`;
      if (i % jede === 0) punkte += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--text-3)">${g.terminOffen ? 'offen' : tagKurz(g.datum)}</text>`;
    });
    const gitter = [0, .5, 1].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line-1)"/><text x="${L}" y="${y(v) - 4}" font-size="12" fill="var(--text-3)">${v * 100}${NB}%</text>`).join('');
    return modul('Siegchance je Spiel', `<div class="wertzeile" data-wertzeile>Punkt antippen für Details</div><svg class="diagramm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Siegchance je Spiel der Saison">${gitter}<path d="${pfad}" fill="none" stroke="var(--line-2)" stroke-width="1.5"/>${punkte}</svg>`,
      { fuss: 'Gefüllt: gespielt, die Farbe zeigt das Ergebnis, der Wert die Chance vor dem Anpfiff. Leer: noch offen.' });
  }

  function tabellenVerlauf() {
    const runden = []; for (let r = 1; r <= maxRunde; r++) runden.push(r);
    if (runden.length < 2 || !Object.keys(verlaufTab).length) return `<div class="leer">${ico('tabelle')}<b>Noch kein Verlauf</b><p>Der Verlauf erscheint ab dem zweiten Spieltag.</p></div>`;
    const n = teamIds.length, W = breite(), lab = W < 500 ? 96 : 130, H = 28 * n + 30, L = 22, R = lab, T = 10, Bt = 22;
    const x = r => L + (r - 1) * (W - L - R) / (runden.length - 1);
    const y = p => T + (p - 1) * (H - T - Bt) / (n - 1);
    const reihen = teamIds.slice().sort((a, b) => (a === fokus) - (b === fokus));
    const linien = reihen.map(id => {
      const v = verlaufTab[id] || {};
      const pts = runden.filter(r => v[r]).map(r => [x(r), y(v[r])]);
      if (!pts.length) return '';
      const f = id === fokus, letzte = pts[pts.length - 1];
      return `<g data-team="${id}" style="cursor:pointer"><path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}" fill="none" stroke="${f ? 'var(--accent)' : 'var(--text-3)'}" stroke-width="${f ? 2.5 : 1.25}" stroke-linejoin="round"/>
        ${f ? pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--accent)"/>`).join('') : ''}
        <text x="${letzte[0] + 8}" y="${letzte[1] + 4}" font-size="12" fill="${f ? 'var(--accent)' : 'var(--text-2)'}" font-weight="${f ? 600 : 400}">${esc(kurz(id).slice(0, lab > 100 ? 18 : 12))}</text></g>`;
    }).join('');
    const achse = runden.map(r => `<text x="${x(r)}" y="${H - 4}" text-anchor="middle" font-size="12" fill="var(--text-3)">${r}</text>`).join('') +
      Array.from({ length: n }, (_, i) => `<text x="${L - 8}" y="${y(i + 1) + 4}" text-anchor="end" font-size="12" fill="var(--text-3)">${i + 1}</text>`).join('');
    return `<svg class="diagramm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Tabellenplatz je Spieltag">${achse}${linien}</svg>`;
  }

  function phasenGrafik(mp) {
    const ph = mp.phasen; if (!ph.fokus || !ph.gegner) return '';
    const W = breite(), rowH = 76, kopfH = 22, zw = 18, H = kopfH + rowH + zw + kopfH + rowH + 24;
    const hzL = 20, abst = 4, sw = (W - hzL - abst * 4) / 6;
    const sx = i => i * (sw + abst) + (i >= 3 ? hzL - abst : 0);
    const max = Math.max(5, ...ph.fokus.map(Math.abs), ...ph.gegner.map(Math.abs));
    const bw = Math.min(28, sw * .5);
    const reihe = (werte, y0, eigen, name) => {
      const mitte = y0 + kopfH + rowH / 2, halb = rowH / 2 - 16;
      let s = `<text x="0" y="${y0 + 12}" font-size="12" font-weight="600" fill="var(--text-1)">${esc(name)}</text><line x1="0" x2="${W}" y1="${mitte}" y2="${mitte}" stroke="var(--line-2)"/>`;
      werte.forEach((v, i) => {
        const h = Math.abs(v) / max * halb, bx = sx(i) + sw / 2 - bw / 2, by = v >= 0 ? mitte - h : mitte;
        const fill = eigen ? (v >= 0 ? 'var(--sieg)' : 'var(--niederlage)') : (v >= 0 ? 'var(--text-2)' : 'none');
        if (v !== 0) s += `<rect class="b" x="${bx}" y="${by}" width="${bw}" height="${Math.max(h, 1.5)}" rx="2" fill="${fill}" stroke="${eigen ? 'none' : 'var(--text-2)'}" stroke-width="${eigen ? 0 : 1.5}" style="animation-delay:${i * 30}ms"/>`;
        s += `<text x="${sx(i) + sw / 2}" y="${v >= 0 ? by - 5 : by + h + 14}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--text-2)">${vzGanz(v)}</text>`;
      });
      return s;
    };
    let svg = reihe(ph.fokus, 0, true, kurz(fokus)) + reihe(ph.gegner, kopfH + rowH + zw, false, kurz(mp.gegner));
    const hzX = sx(3) - hzL / 2 - abst / 2 + 2;
    svg += `<line x1="${hzX}" x2="${hzX}" y1="${kopfH}" y2="${H - 22}" stroke="var(--line-2)" stroke-dasharray="3 3"/>`;
    const grenze = i => i === 0 ? 0 : i === 6 ? W : i === 3 ? hzX : sx(i) - abst / 2;
    for (let i = 0; i <= 6; i++) svg += `<text x="${grenze(i)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === 6 ? 'end' : 'middle'}" font-size="12" fill="var(--text-3)">${i * 10}'</text>`;
    return `<svg class="diagramm wachsen" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Tordifferenz je Zehn-Minuten-Abschnitt">${svg}</svg>`;
  }

  function spielverlaufSvg(g, v, W) {
    const s = sicht(g), vzF = s.dabei && !s.heim ? -1 : 1;
    const H = W > 420 ? 200 : 160, L = 4, R = 36, T = 12, Bt = 22;
    const pts = [[0, 0]].concat(v.tore.map(t => [t.min, vzF * (t.heim - t.gast)])); pts.push([60, vzF * (g.toreHeim - g.toreGast)]);
    const mx = Math.max(4, ...pts.map(p => Math.abs(p[1])));
    const x = m => L + Math.min(60, m) / 60 * (W - L - R);
    const y = d => T + (mx - d) / (2 * mx) * (H - T - Bt);
    let pfad = `M${x(0)} ${y(0)}`;
    for (let i = 1; i < pts.length; i++) pfad += `H${x(pts[i][0]).toFixed(1)}V${y(pts[i][1]).toFixed(1)}`;
    const fl = pfad + `H${x(60)}V${y(0)}H${x(0)}Z`;
    const oben = s.dabei ? 'var(--sieg)' : 'var(--text-3)', unten = s.dabei ? 'var(--niederlage)' : 'var(--text-3)', dk = s.dabei ? .16 : .12;
    const ziele = v.tore.map(t => `<rect x="${x(t.min) - 6}" y="${T}" width="12" height="${H - T - Bt}" fill="transparent" data-wert="${t.min}. Minute · ${stand(t.heim, t.gast)}${t.name ? ' · ' + esc(t.name) : ''}${t.sm ? ' · 7m' : ''}"/>`).join('');
    let hoch = 0, tief = 0; pts.forEach(p => { hoch = Math.max(hoch, p[1]); tief = Math.min(tief, p[1]); });
    const obenName = s.dabei ? kurz(fokus) : kurz(g.heim), untenName = s.dabei ? kurz(s.gegner) : kurz(g.gast);
    return `<div class="wertzeile" data-wertzeile>Größte Führung ${esc(obenName)} ${hoch > 0 ? '+' + hoch : '0'}, ${esc(untenName)} ${tief < 0 ? '+' + (-tief) : '0'}</div>
      <svg class="diagramm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Spielverlauf">
      <clipPath id="ob${g.id}"><rect x="0" y="0" width="${W}" height="${y(0)}"/></clipPath><clipPath id="un${g.id}"><rect x="0" y="${y(0)}" width="${W}" height="${H}"/></clipPath>
      <path d="${fl}" fill="${oben}" opacity="${dk}" clip-path="url(#ob${g.id})"/><path d="${fl}" fill="${unten}" opacity="${dk}" clip-path="url(#un${g.id})"/>
      <line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line-2)"/>
      <line x1="${x(30)}" x2="${x(30)}" y1="${T}" y2="${H - Bt}" stroke="var(--line-2)"/><text x="${x(30) + 4}" y="${T + 8}" font-size="11" font-weight="600" fill="var(--text-3)">Halbzeit</text>
      <path d="${pfad}" fill="none" stroke="var(--text-1)" stroke-width="1.5"/>
      <text x="${W - R + 6}" y="${y(pts[pts.length - 1][1]) + 4}" font-size="12" font-weight="600" fill="var(--text-1)">${vzGanz(pts[pts.length - 1][1])}</text>
      ${[0, 15, 30, 45, 60].map(m => `<text x="${x(m)}" y="${H - 4}" text-anchor="${m === 0 ? 'start' : m === 60 ? 'end' : 'middle'}" font-size="12" fill="var(--text-3)">${m}'</text>`).join('')}
      <text x="${L}" y="${T + 8}" font-size="11" fill="var(--text-3)">${esc(obenName)} führt</text><text x="${L}" y="${H - Bt - 4}" font-size="11" fill="var(--text-3)">${esc(untenName)} führt</text>
      ${ziele}</svg>`;
  }

  function verteilungSvg(p, basis, g) {
    const W = breite(), H = 150, T = 18, Bt = 22, von = W < 500 ? -12 : -14, bis = -von;
    const n = bis - von + 1, bw = W / n, s = sicht(g);
    const sd = modell.sigma;
    const pd = (d, m) => normCdf((d + .5 - m) / sd) - normCdf((d - .5 - m) / sd);
    let mx = 0; for (let d = von; d <= bis; d++) mx = Math.max(mx, pd(d, p.diff), pd(d, basis.diff));
    const hh = v => v / mx * (H - T - Bt);
    // x-Achse Heim links, Gast rechts: Differenz Gast minus Heim nach rechts
    let bars = '', huelle = '';
    for (let d = von; d <= bis; d++) {
      const xx = (d - von) * bw, diffHeim = -d;
      const heimGewinnt = diffHeim > 0, gastGewinnt = diffHeim < 0;
      const c = !s.dabei ? (heimGewinnt ? 'var(--neutral-heim)' : gastGewinnt ? 'var(--neutral-gast)' : 'var(--remis)')
        : (diffHeim === 0 ? 'var(--remis)' : (heimGewinnt === s.heim) ? 'var(--sieg)' : 'var(--niederlage)');
      const v = pd(diffHeim, p.diff), vb = pd(diffHeim, basis.diff);
      bars += `<rect x="${xx + bw * .18}" y="${H - Bt - hh(v)}" width="${bw * .64}" height="${hh(v)}" rx="1.5" fill="${c}"/>`;
      huelle += (d === von ? 'M' : 'L') + xx.toFixed(1) + ' ' + (H - Bt - hh(vb)).toFixed(1) + 'H' + (xx + bw).toFixed(1);
    }
    const achse = [-10, -5, 0, 5, 10].map(d => `<text x="${(d - von + .5) * bw}" y="${H - 4}" text-anchor="middle" font-size="12" fill="${d === 0 ? 'var(--text-2)' : 'var(--text-3)'}" font-weight="${d === 0 ? 600 : 400}">${d === 0 ? 'Remis' : '+' + Math.abs(d)}</text>`).join('');
    return `<svg class="diagramm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Verteilung der Tordifferenz"><text x="0" y="10" font-size="12" fill="var(--text-3)">${esc(kurz(g.heim))} gewinnt</text><text x="${W}" y="10" text-anchor="end" font-size="12" fill="var(--text-3)">${esc(kurz(g.gast))} gewinnt</text>${bars}<path d="${huelle}" fill="none" stroke="var(--text-1)" stroke-width="1.5" stroke-dasharray="4 3" opacity=".7"/>${achse}</svg>`;
  }

  // ================= Start =================
  function auffaelligkeiten(id) {
    const t = B.teams[id], m = muster[id], kz = K[id], liste = [];
    const r = rang.indexOf(id) + 1, pl = platz(id);
    if (r - pl >= 2) liste.push(`Die Tabelle schmeichelt: Platz <b>${pl}</b>, nach Toren und Gegnern eher Platz <b>${r}</b>.`);
    if (pl - r >= 2) liste.push(`Stärker als der Tabellenplatz: Platz <b>${pl}</b>, nach Toren und Gegnern eher Platz <b>${r}</b>.`);
    if (t && t.liste.length) {
      const top = t.liste.slice().sort((a, b) => b.tore - a.tore)[0];
      liste.push(`<b>${esc(top.name)}</b> wirft ${pct(top.anteil)} der Teamtore, ${top.tore} in ${top.anz} Spiel${top.anz > 1 ? 'en' : ''}.`);
    }
    if (kz && kz.spiele >= 2) {
      const d = kz.diffAbschnitt; const best = d.indexOf(Math.max(...d)), worst = d.indexOf(Math.min(...d));
      if (d[best] >= 1.5) liste.push(`Stärkste Phase: Minute ${best * 10} bis ${best * 10 + 10}, im Schnitt <b>${vz(d[best])}</b> Tore pro Spiel.`);
      if (d[worst] <= -1.5) liste.push(`Schwächste Phase: Minute ${worst * 10} bis ${worst * 10 + 10}, im Schnitt <b>${vz(d[worst])}</b> Tore pro Spiel.`);
    }
    if (m && m.n) {
      const h1 = m.hz1 / m.n, h2 = m.hz2 / m.n;
      if (Math.abs(h2 - h1) >= 1) liste.push(`Erste Hälfte im Schnitt <b>${vz(h1)}</b> Tore, zweite Hälfte <b>${vz(h2)}</b>.`);
      if (m.knapp) liste.push(`${m.knapp} Spiel${m.knapp > 1 ? 'e' : ''} mit höchstens zwei Toren Unterschied, davon ${m.knappGewonnen} gewonnen.`);
    }
    if (kz && kz.spiele) liste.push(`${dez(kz.zweiProSpiel)} Zeitstrafen pro Spiel, Ligaschnitt ${dez(LIGA.zweiProSpiel)}.`);
    return liste;
  }

  // Großer Störer auf Start, solange für das eigene Team kein Spiel terminiert ist (z. B. Hinrunde vorbei,
  // Rückrundentermine fehlen noch). Verschwindet von selbst, sobald ein Termin bei handball.net steht.
  function winterpause(z, pl) {
    if (fokus !== UNSER) return '';
    const meine = offen.filter(g => g.heim === UNSER || g.gast === UNSER);
    if (!meine.length || meine.some(g => !g.terminOffen)) return '';
    const g = meine[0], geg = g.heim === UNSER ? g.gast : g.heim;
    const bilanz = [z.s ? `${z.s} Sieg${z.s === 1 ? '' : 'e'}` : '', z.u ? `${z.u} Remis` : '', z.n ? `${z.n} Niederlage${z.n === 1 ? '' : 'n'}` : ''].filter(Boolean).join(', ');
    return `<section class="stoerer">
      <span class="stoerer-label">Winterpause</span>
      <h2>Hinrunde geschafft!</h2>
      <p class="stoerer-sub">Wir warten auf die Termine für die Rückrunde.</p>
      <div class="stoerer-zahlen"><div><b>${pl}.</b><span>Platz</span></div><div><b>${z.pkt}</b><span>Punkte</span></div><div><b>${z.s || 0}</b><span>Siege</span></div></div>
      <p class="stoerer-fuss">${bilanz ? `${esc(bilanz)} · ` : ''}Zum Rückrundenauftakt ${g.heim === UNSER ? 'gegen' : 'bei'} <b style="white-space:nowrap">${logo(geg, 18)} ${esc(kurz(geg))}</b>, Termin folgt</p>
    </section>`;
  }

  function seiteHeute() {
    const z = tabelle.find(x => x.id === fokus) || { pkt: 0, tp: 0, tm: 0, sp: 0 };
    const r = rang.indexOf(fokus) + 1, pl = platz(fokus), diff = z.tp - z.tm;
    const alter = (Date.now() - geholt) / 864e5;
    const alt = alter > 7 ? `<div class="hinweis">${ico('uhr')}<span>Die Daten sind ${Math.floor(alter)} Tage alt. ${location.protocol === 'file:' ? 'Für den aktuellen Stand die App über die Start-Datei neu öffnen.' : 'Neue Daten kommen, sobald sie eingespielt sind.'}</span></div>` : '';
    const intro = merk.get('intro', false) ? '' : `<section class="intro">${bildDa.keyvisual ? `<div class="bild" style="background-image:url('assets/keyvisual-1600x900.png')"></div>` : ''}
      <div>${wortmarke(26)}</div>
      <p><b style="color:var(--text-1)">${APP} rechnet aus Ergebnissen und Spielberichten von handball.net aus, wie die Chancen im nächsten Spiel stehen.</b> Die Zahlen sind Richtwerte aus wenigen Spielen, keine Gewissheit.</p>
      <p class="cap">${esc(ABSENDER)}</p>
      <div class="aktionen"><button class="btn prim" data-aktion="introWeg">Verstanden</button><button class="btn" data-bereich="methodik">Wie entsteht die Zahl?</button></div></section>`;
    const sim = simBasis.plaetze[fokus];
    const kach = `<div class="kacheln">
      ${kachel('Tabellenplatz', `${pl}.`, r === pl ? 'passt zu Toren und Gegnern' : `nach Toren und Gegnern eher ${r}.`)}
      ${kachel('Punkte', `${z.pkt}`, `aus ${z.sp || 0} Spielen`)}
      ${kachel('Tordifferenz', `${diff > 0 ? '+' : diff < 0 ? MINUS : ''}${Math.abs(diff)}`, `${stand(z.tp, z.tm)} Tore`)}
      ${kachel('Platz 1 am Saisonende', `${Math.round(sim[0] * 100)}<span class="pz">%</span>`, `unter die ersten 3: ${pct(sim[0] + sim[1] + sim[2])}`)}
    </div>`;
    const form = formVon(fokus).slice(-5).reverse();
    const letztes = form[0];
    let moment = '';
    if (letztes) {
      const e = ergebnisAus(letztes, fokus), geg = kurz(letztes.heim === fokus ? letztes.gast : letztes.heim), wo = letztes.heim === fokus ? 'gegen' : 'bei';
      const st = standSicht(letztes, fokus);
      moment = abg(letztes) ? `Spiel ${wo} ${esc(geg)} abgesagt` : letztes.urteil ? `${e === 'S' ? 'Sieg' : e === 'N' ? 'Niederlage' : 'Remis'} am grünen Tisch ${wo} ${esc(geg)}` : e === 'S' ? `Sieg ${wo} ${esc(geg)}, ${st}!` : e === 'U' ? `Remis ${wo} ${esc(geg)}, ${st}` : `${st} ${wo} ${esc(geg)}`;
    }
    const formHtml = form.length ? `${letztes ? `<p style="margin:0 0 12px">Zuletzt: <b>${moment}</b> <span class="t2">${tagLang(letztes.datum)}</span></p>` : ''}
      <div class="formreihe">${form.map((g, i) => { const geg = g.heim === fokus ? g.gast : g.heim; return `<button data-spiel="${g.id}">${i === 0 ? '<span class="micro" style="font-size:11px">zuletzt</span>' : '<span class="micro" style="font-size:11px;visibility:hidden">.</span>'}${formSun(g, fokus, true)}<span>${esc(kurz(geg).split(' ')[0])}</span><span class="t3">${standSicht(g, fokus)}</span></button>`; }).join('')}</div>
      <div class="legende-sun"><span>${'<span class="sun S" style="width:16px;height:16px;font-size:10px">S</span>'} Sieg</span><span><span class="sun U" style="width:16px;height:16px;font-size:10px">U</span> Remis</span><span><span class="sun N" style="width:16px;height:16px;font-size:10px">N</span> Niederlage</span></div>` : '<p class="meta">Noch keine Spiele.</p>';
    const ins = auffaelligkeiten(fokus);
    const pIdx = tabelle.findIndex(x => x.id === fokus), start = Math.max(0, Math.min(pIdx - 2, tabelle.length - 5)), mini = tabelle.slice(start, start + 5);
    const bald = offen.filter(g => !g.terminOffen).slice(0, 5);
    // Am Spieltag oder während einer laufenden Erfassung steht die Erfassen-Karte ganz oben
    const erfassungOben = !!erfassungLaeuft() || tageBisSpiel(naechstes(fokus)) === 0;
    return `${seitenkopf(esc(kurz(fokus)), `Platz ${pl} · ${z.pkt} Punkte · ${esc(ligaName)}`)}${alt}${winterpause(z, pl)}${intro}
      ${erfassungOben ? erfassungKarte(naechstes(fokus)) : ''}<div class="hero-raster">${tafel(fokus)}${kach}</div>
      ${erfassungOben ? '' : erfassungKarte(naechstes(fokus))}
      ${aenderungKarte()}
      ${vibePlayer()}
      ${teamKarussell()}
      ${newsroom()}
      <div class="zwei-sp">${modul('Form', formHtml, { eyebrow: 'Letzte Spiele', aktion: `<button class="textaktion" data-kader="${fokus}">Kader</button>` })}
      ${modul('Auffälligkeiten', ins.slice(0, 4).map(x => `<div class="satz">${x}</div>`).join('') || '<p class="meta">Noch zu wenig Daten.</p>', { aktion: ins.length > 4 ? '<button class="textaktion" data-aktion="alleInsights">Alle</button>' : '', fuss: `Aus ${B.teams[fokus] ? B.teams[fokus].spiele.length : 0} Spielen mit Spielbericht.` })}</div>
      ${siegchanceVerlauf(fokus)}
      <div class="zwei-sp">${modul('Tabelle', tabelleHtml(mini, true), { aktion: '<button class="textaktion" data-bereich="tabelle">Ganze Tabelle</button>' })}
      ${modul('Nächste Spiele der Liga', `<div class="zeilen">${bald.map(g => spielZeile(g)).join('') || '<p class="meta">Keine terminierten Spiele.</p>'}</div>`, { aktion: '<button class="textaktion" data-aktion="alleSpiele">Alle</button>' })}</div>
      <div class="datenfuss">${esc(datenstand)}<br>${esc(ABSENDER)}</div>`;
  }

  // ================= Karussell „Get to know the team“ =================
  // Nur das eigene Team: Foto, Nummer, Positionen und Satz aus daten/profile.js. Läuft von selbst weiter,
  // hält bei Berührung, Maus oder Fokus an und bleibt bei „weniger Bewegung“ ganz stehen.
  function teamKarussell() {
    if (fokus !== UNSER || !B.teams[UNSER]) return '';
    const liste = B.teams[UNSER].liste.slice().sort((a, b) => a.nummer - b.nummer || a.name.localeCompare(b.name));
    if (!liste.length) return '';
    const karte = s => {
      const pos = positionen(s), p = profil(s);
      return `<button class="kk${istRaus(s) ? ' raus' : ''}" data-spielerin="${esc(s.id)}" aria-label="${esc(s.name)}, Nummer ${s.nummer}">
        <span class="kk-bild">${ava(s, 96)}<span class="kk-nr">${s.nummer}</span></span>
        <span class="kk-name">${esc(s.name)}</span>
        ${pos.length ? `<span class="kk-pos">${pos.map((x, i) => i === 0 ? `<span class="etikett lieb">${ico('stern', 1)}${POS[x]}</span>` : etikett(POS[x], true)).join('')}</span>` : ''}
        ${p && p.satz ? `<span class="kk-satz">„${esc(p.satz)}“</span>` : ''}
        ${istRaus(s) ? `<span class="kk-amt" style="color:var(--text-2)">${esc(rausGrund(s))}</span>` : ''}
        ${aemter(s).length ? `<span class="kk-amt">${aemter(s).map(esc).join(' · ')}</span>` : ''}
      </button>`;
    };
    const pfeile = `<span class="kk-pfeile"><button class="icobtn" data-karussell="-1" aria-label="Zurück"><span style="display:inline-block;transform:scaleX(-1)">${ico('chevr', 1)}</span></button><button class="icobtn" data-karussell="1" aria-label="Weiter">${ico('chevr', 1)}</button></span>`;
    return modul('Get to know the team', `<div class="karussell" id="karussell" tabindex="0" aria-label="Spielerinnen von ${esc(kurz(UNSER))}">${liste.map(g => karte(g)).join('')}</div>`,
      { eyebrow: `${esc(kurz(UNSER))} · ${liste.length} Spielerinnen`, aktion: pfeile, klasse: 'karussell-modul' });
  }
  let karussellUhr = null, karussellPause = 0;
  function karussellSchritt(r) {
    const el = $('#karussell'); if (!el) return;
    const k = el.querySelector('.kk'); if (!k) return;
    const w = k.getBoundingClientRect().width + 12;
    const ende = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (r > 0 && ende) el.scrollTo({ left: 0, behavior: 'smooth' });
    else if (r < 0 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    else el.scrollBy({ left: r * w, behavior: 'smooth' });
  }
  function karussellStart() {
    clearInterval(karussellUhr); karussellUhr = null;
    const el = $('#karussell'); if (!el) return;
    const halt = () => { karussellPause = Date.now() + 8000; };
    ['pointerdown', 'pointerenter', 'wheel', 'focusin', 'touchstart'].forEach(ev => el.addEventListener(ev, halt, { passive: true }));
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    karussellUhr = setInterval(() => {
      if (!document.body.contains(el)) { clearInterval(karussellUhr); karussellUhr = null; return; }
      if (document.hidden || Date.now() < karussellPause || (sheet && sheet.open)) return;
      karussellSchritt(1);
    }, 3500);
  }

  // ================= Gegner im Blick (für „Das Wichtigste“, Kabinenblatt, WhatsApp) =================
  // Torgefährlichste Werferinnen, Siebenmeterschützin, stärkste und schwächste Phase, Form der Gegnerin.
  function gegnerWichtig(g, f) {
    const geg = g.heim === f ? g.gast : g.heim, t = Bmp.teams[geg], k = K[geg], z = [];
    const kn = n => { const x = n.split(' '); return x.length > 1 ? `${x[0]} ${x[x.length - 1]}` : n; };
    if (t && t.spiele.length) {
      const top = t.liste.filter(s => s.anz >= 1 && s.tore > 0).sort((a, b) => b.toreProSpiel - a.toreProSpiel || b.tore - a.tore).slice(0, 3);
      if (top.length) z.push(['Torgefährlich', top.map(s => `#${s.nummer} ${kn(s.name)} (${dez(s.toreProSpiel)} pro Spiel)`).join(' · ')]);
      const sm = t.liste.filter(s => s.smVers >= 2).sort((a, b) => b.smVers - a.smVers || b.sm - a.sm)[0];
      if (sm) z.push(['7m-Schützin', `#${sm.nummer} ${kn(sm.name)} trifft ${sm.sm} von ${sm.smVers}`]);
    }
    if (k && k.spiele >= 1 && Array.isArray(k.tore)) {
      const fenster = [0, 1, 2, 3, 4].map(i => ({ i, d: (k.tore[i] + k.tore[i + 1] - k.gegen[i] - k.gegen[i + 1]) / k.spiele }));
      const best = fenster.slice().sort((a, b) => b.d - a.d)[0], worst = fenster.slice().sort((a, b) => a.d - b.d)[0];
      const vz1 = x => `${x > 0 ? '+' : x < 0 ? MINUS : ''}${dez(Math.abs(x))}`;
      if (best && best.d > 0.4) z.push(['Stärkste Phase', `Minute ${best.i * 10} bis ${best.i * 10 + 20} (im Schnitt ${vz1(best.d)} Tore) – hier dagegenhalten`]);
      if (worst && worst.d < -0.4) z.push(['Schwächste Phase', `Minute ${worst.i * 10} bis ${worst.i * 10 + 20} (im Schnitt ${vz1(worst.d)} Tore) – hier zuschlagen`]);
    }
    const form = formVon(geg).slice(-3).reverse();
    if (form.length) z.push(['Form', form.map(x => { const e = ergebnisAus(x, geg); return abg(x) ? `abgesagt ${x.heim === geg ? 'gegen' : 'bei'} ${kurz(x.heim === geg ? x.gast : x.heim)}` : `${e === 'S' ? 'Sieg' : e === 'U' ? 'Remis' : 'Niederlage'} ${x.urteil ? 'am grünen Tisch' : standSicht(x, geg)} ${x.heim === geg ? 'gegen' : 'bei'} ${kurz(x.heim === geg ? x.gast : x.heim)}`; }).join(' · ')]);
    return z.map(([k2, v2]) => [`${kurz(geg)}: ${k2}`, v2]);
  }

  // ================= WhatsApp-Zusammenfassung =================
  // Text fürs Team zum nächsten Spiel des eigenen Teams. Automatisch in eine Gruppe schreiben erlaubt WhatsApp nicht,
  // deshalb öffnet ein Knopf WhatsApp mit dem fertigen Text (wa.me), Empfänger und Senden wählt man selbst.
  const APP_URL = 'https://fnnshle.github.io/teutonia-prognose/app/index.html';
  // WhatsApp zeigt manche Zeichen aus dem Link (wa.me) als Kästchen oder �: schmale und geschützte Leerzeichen,
  // das echte Minuszeichen, Emoji mit Verbindern (ZWJ) oder Variantenwähler. Für WhatsApp deshalb nur einfache Zeichen.
  const waText = t => String(t)
    .replace(/[    ]/g, ' ')
    .replace(/−/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[„“”]/g, '"')
    .replace(/[‍️︎]/g, '')
    .replace(/[♀♂]/g, '')
    .replace(/(\d) : (\d)/g, '$1:$2')
    .replace(/ {2,}/g, ' ');
  function whatsappText() {
    const g = naechstes(UNSER); if (!g) return '';
    const heim = g.heim === UNSER, geg = heim ? g.gast : g.heim;
    const mp = matchplanFuer(g, UNSER);
    const r = drei(mp.basis.s, mp.basis.u, mp.basis.n);
    const kn = n => { const t = n.split(' '); return t.length > 1 ? `${t[0]} ${t[t.length - 1][0]}.` : n; };
    const z = [];
    z.push(`🤾 *${kurz(UNSER)} ${heim ? 'gegen' : 'bei'} ${kurz(geg)}*`);
    z.push(`📅 ${g.terminOffen ? 'Termin noch offen' : `${tagLang(g.datum)} · ${zeit(g.datum)} Uhr`} · ${heim ? 'Heimspiel' : 'auswärts'}`);
    if (g.halle) z.push(`📍 ${normalisiere(g.halle)}${g.adresse ? `, ${adresseSchoen(g.adresse)}` : ''}`);
    if (g.lat && g.lon) z.push(`🧭 https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.lat + ',' + g.lon)}`);
    z.push(`📊 Siegchance ${r[0]} % · Remis ${r[1]} % · Niederlage ${r[2]} %`);
    const w = [];
    const au1 = mp.empfehlungen.filter(e => e.id === 'AU1'), au6 = mp.empfehlungen.find(e => e.id === 'AU6');
    const tw1 = mp.empfehlungen.find(e => e.id === 'TW1'), tw3 = mp.empfehlungen.find(e => e.id === 'TW3'), ph1 = mp.befunde.find(b => b.id === 'PH1');
    if (au6) w.push(`Unsere 7-Meter: ${au6.siebenmeter.slice(0, 3).map((x, i) => `${i + 1}. ${kn(x.s.name)}`).join(' · ')}`);
    if (tw1 || tw3) w.push(`Im Tor: ${[tw1 ? tw1.person.name : '', tw3 ? `bei 7 m ${tw3.person.name}` : ''].filter(Boolean).join(' · ')}`);
    gegnerWichtig(g, UNSER).forEach(([k, v]) => w.push(`${k}: ${v}`));
    if (w.length) { z.push(''); z.push('*Das Wichtigste*'); w.forEach(x => z.push(`• ${x}`)); }
    z.push(''); z.push(`👉 Matchplan: ${APP_URL}#matchplan`);
    return waText(z.join('\n'));
  }
  const whatsappLink = () => { const t = whatsappText(); return t ? `https://wa.me/?text=${encodeURIComponent(t)}` : ''; };
  function whatsappSheet() {
    const t = whatsappText();
    if (!t) return oeffneSheet('Nachricht fürs Team', `<div class="leer">${ico('plan')}<b>Kein offenes Spiel</b><p>Für ${esc(kurz(UNSER))} steht kein Spiel mehr an.</p></div>`);
    oeffneSheet('Nachricht fürs Team', `<p class="meta" style="margin:0 0 12px">Tippe auf „In WhatsApp öffnen“, wähle die Teamgruppe und sende ab.</p>
      <pre class="wa-vorschau">${esc(t)}</pre>
      <div style="display:grid;gap:8px;margin-top:12px"><a class="btn prim wa-knopf" href="${whatsappLink()}" target="_blank" rel="noopener">${ico('teilen', 1)} In WhatsApp öffnen</a>
      <button class="btn" data-aktion="waKopieren">Text kopieren</button></div>`);
  }

  // ================= Team-Song „Teutonia, Teutonia“ =================
  // Ein einziges Audio-Objekt außerhalb des DOM, damit die Musik beim Wechsel der Bereiche weiterläuft.
  // Alle Team-Songs, neuester zuerst. Der erste läuft im Player auf der Startseite, alle stehen unter Social & Assets.
  const SONGS = [
    { src: 'assets/teutonia-weihnachten.mp3', cover: 'assets/teutonia-weihnachten-cover.jpg', titel: 'Teutonia, Teutonia', zusatz: 'Weihnachtsheimspiel gegen St. Pauli', datei: 'teutonia-teutonia-weihnachten.mp3', dauer: 195 },
    { src: 'assets/teutonia-alstertal.mp3', cover: 'assets/teutonia-alstertal-cover.jpg', titel: 'Teutonia, Teutonia', zusatz: 'Wetten, dass wir? Primetime gegen Alstertal', datei: 'teutonia-teutonia-wetten-dass-wir.mp3', dauer: 190 },
    { src: 'assets/teutonia-ellerbek.mp3', cover: 'assets/teutonia-ellerbek-cover.jpg', titel: 'Teutonia, wir laufen euch davon', zusatz: 'Harzverbot in Ellerbek', datei: 'teutonia-wir-laufen-euch-davon-ellerbek.mp3', dauer: 187 },
    { src: 'assets/teutonia-vibe-norderstedt.mp3', cover: 'assets/teutonia-vibe-norderstedt-cover.jpg', titel: 'Teutonia, Teutonia', zusatz: 'unser Vibe für Norderstedt', datei: 'teutonia-teutonia-norderstedt.mp3', dauer: 183 },
    { src: 'assets/teutonia-vibe.mp3', cover: 'assets/teutonia-vibe-cover.jpg', titel: 'Teutonia, Teutonia', zusatz: 'der erste Team-Song', datei: 'teutonia-teutonia.mp3', dauer: 184 },
  ];
  const SONG = SONGS[0];
  let songAudio = null;
  const song = () => songAudio || (songAudio = Object.assign(new Audio(), { preload: 'none', src: SONG.src }));
  const mmss = t => { t = Math.max(0, Math.floor(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function vibePlayer() {
    if (fokus !== UNSER) return '';
    const a = songAudio, laeuft = a && !a.paused, pos = a ? a.currentTime : 0, dauer = (a && a.duration) || SONG.dauer;
    return `<section class="vibe nicht-druck" aria-label="Team-Song">
      <img class="vibe-cover" src="${SONG.cover}" alt="" width="96" height="96" loading="lazy">
      <div class="vibe-txt">
        <span class="micro">Unser Spirit passt in keine Statistik</span>
        <h2 class="titel">Hier ist unser Vibe!</h2>
        <span class="cap">„${SONG.titel}“ · ${SONG.zusatz}</span>
        <div class="vibe-zeit"><span id="vibeJetzt">${mmss(pos)}</span><input type="range" id="vibeLeiste" min="0" max="${Math.round(dauer)}" step="1" value="${Math.round(pos)}" aria-label="Position im Song"><span id="vibeDauer">${mmss(dauer)}</span></div>
      </div>
      <button class="vibe-knopf" data-aktion="vibe" aria-label="${laeuft ? 'Pause' : 'Abspielen'}">${ico(laeuft ? 'pause' : 'play')}</button>
    </section>`;
  }
  function vibeAnzeige() {
    const a = songAudio; if (!a) return;
    const k = $('.vibe-knopf'), l = $('#vibeLeiste'), j = $('#vibeJetzt'), d = $('#vibeDauer');
    if (k) { k.innerHTML = ico(a.paused ? 'play' : 'pause'); k.setAttribute('aria-label', a.paused ? 'Abspielen' : 'Pause'); k.classList.toggle('an', !a.paused); }
    if (l && !l.matches(':active')) { if (a.duration) l.max = Math.round(a.duration); l.value = Math.round(a.currentTime); }
    if (j) j.textContent = mmss(a.currentTime);
    if (d && a.duration) d.textContent = mmss(a.duration);
  }
  function vibeUmschalten() {
    const a = song();
    if (!a._an) { a._an = true; ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'].forEach(ev => a.addEventListener(ev, vibeAnzeige)); }
    if (a.paused) a.play().catch(() => {}); else a.pause();
  }

  // ================= Karte „Was sich geändert hat“ =================
  const aendSeit = () => { const t = window.HB_AENDERUNG && window.HB_AENDERUNG.seit ? new Date(window.HB_AENDERUNG.seit) : geholt; return `${t.toLocaleDateString('de-DE')}, ${t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`; };
  const aendIco = () => `<span class="ausruf" role="img" aria-label="Neu">${ico('ausruf')}</span>`;
  function aenderungKarte() {
    const a = AEND; if (!a || fokus !== UNSER) return '';
    const relevant = a.chancen.filter(x => Math.abs(x.d) >= 1);
    const woche = `${tagKurz(a.von).replace(/^\D+/, '').trim()} bis ${tagKurz(a.bis).replace(/^\D+/, '').trim()}`;
    const eigen = g => g.heim === UNSER || g.gast === UNSER;
    const team = (id, tore, sieg) => `<span class="ae-team${sieg ? ' sieg' : ''}${id === UNSER ? ' wir' : ''}">${logo(id, 20)}<span>${esc(kurz(id))}</span></span><span class="ae-tor${sieg ? ' sieg' : ''}">${tore}</span>`;
    const spiel = g => {
      if (g.urteil) return `<button class="ae-spiel${eigen(g) ? ' eigen' : ''}" data-spiel="${g.id}"><span class="ae-tag">${esc(tagKurz(g.datum))}</span><span class="ae-paar">${team(g.heim, '', false)}${team(g.gast, '', false)}</span><span class="ae-urteil">${abg(g) ? 'abgesagt' : 'am grünen Tisch'}</span></button>`;
      const sh = g.toreHeim > g.toreGast, sg = g.toreGast > g.toreHeim;
      return `<button class="ae-spiel${eigen(g) ? ' eigen' : ''}" data-spiel="${g.id}"><span class="ae-tag">${esc(tagKurz(g.datum))}</span><span class="ae-paar">${team(g.heim, g.toreHeim, sh)}${team(g.gast, g.toreGast, sg)}</span></button>`;
    };
    const bild = a.neu.filter(g => g.gewertet && eigen(g)).map(g => `<button class="btn prim wa-knopf ae-bild" data-spiel="${g.id}">${ico('teilen', 1)} Ergebnis-Bild teilen</button>`).join('');
    const dPl = a.platzVorher - a.platzJetzt;
    const platzBox = `<div class="ae-platz"><span class="ae-pz">${a.platzJetzt}.</span>${dPl ? `<span class="delta ${dPl > 0 ? 'plus' : 'minus'}">${dPl > 0 ? '▲' : '▼'} ${Math.abs(dPl)}</span>` : '<span class="delta">±0</span>'}<p>${esc(platzSatz(a))}</p></div>`;
    const ch = (relevant.length ? relevant : a.chancen.slice(0, 1)).map(x => `<div class="ae-chance">${logo(x.geg, 20)}<span>${x.g.heim === UNSER ? 'gegen' : 'bei'} ${esc(kurz(x.geg))}</span><span class="ae-proz"><span class="t3">${x.vorher}</span> → <b>${x.jetzt} %</b></span>${Math.abs(x.d) >= 1 ? `<span class="delta ${x.d > 0 ? 'plus' : 'minus'}">${x.d > 0 ? '+' : MINUS}${Math.abs(x.d)}</span>` : '<span class="delta">±0</span>'}</div>`).join('');
    return modul(`${aendIco()}Was sich geändert hat`, `<div class="aend">
        <div class="aend-block"><span class="micro">Ergebnisse der Spielwoche</span><div class="ae-liste">${a.neu.map(spiel).join('')}</div>${bild}</div>
        <div class="aend-block"><span class="micro">Tabelle</span>${platzBox}</div>
        ${a.chancen.length ? `<div class="aend-block"><span class="micro">Eure Siegchancen</span><div class="ae-liste">${ch}</div>${relevant.length ? '' : '<p class="cap" style="margin:4px 0 0">Die neuen Ergebnisse ändern an euren Chancen kaum etwas.</p>'}</div>` : ''}
      </div>`, { eyebrow: `Spielwoche ${woche}`, klasse: 'aend-modul', fuss: `Verglichen mit dem Stand vor dieser Spielwoche. Auch fremde Spiele verschieben eure Chancen, weil die Teamstärken neu geschätzt werden. Aktualisiert am ${aendSeit()}.` });
  }

  // ================= Ergebnis-Bild (app/ergebnisbild.js) =================
  const LOGOS = window.HB_LOGOS || {};
  const logoLokal = id => LOGOS[id] ? `../daten/logos/${id}.jpg?u=${encodeURIComponent(LOGOS[id])}` : null;
  // Auf den Social-Bildern steht immer die eigene Halle (wie auf den Instagram-Posts), nicht der Spielort
  const HEIMHALLE = 'Thedestraße 100 · 22767 Hamburg';
  const VEREIN = 'SC Teutonia von 1910 e.V.';
  const SPRUECHE = {
    siegKnapp: ['Nervenstark bis zur letzten Sekunde.', 'Knapp ist auch gewonnen.', 'Puls 180, Punkte zwei.', 'Ein Tor reicht, wenn es das richtige ist.'],
    sieg: ['Zwei Punkte, null Diskussion.', 'So sieht Teamhandball aus.', 'Gemeinsam geackert, gemeinsam gewonnen.'],
    siegHoch: ['Ein Spiel zum Einrahmen.', 'Volle Kraft, volle Punkte.', 'Das war eine Ansage.'],
    remis: ['Geteilte Punkte, volle Leidenschaft.', 'Ein Punkt Moral.', 'Unentschieden – aber nicht unverdient.'],
    niederlageKnapp: ['Ein Tor fehlt, der Kampf nicht.', 'So nah dran – nächstes Mal gehört das Spiel uns.', 'Kopf hoch, weiter geht’s.'],
    niederlage: ['Abhaken, trainieren, zurückschlagen.', 'Nicht unser Tag – aber unser Team.', 'Aus Niederlagen lernt man. Wir lernen schnell.'],
    heim: ['Heimspiel! Kommt vorbei und macht Lärm.', 'Unsere Halle, unser Spiel.', 'Thedestraße wird laut – seid dabei!'],
    auswaerts: ['Auswärts – wir holen uns die Punkte.', 'Fremde Halle, gleiche Leidenschaft.', 'Kommt mit, wir brauchen jede Stimme!'],
  };
  function spruchFuer(g) {
    if (!g.gewertet) { const l = SPRUECHE[g.heim === UNSER ? 'heim' : 'auswaerts']; return l[Math.abs(Number(g.id)) % l.length]; }
    const eig = g.heim === UNSER ? g.toreHeim - g.toreGast : g.toreGast - g.toreHeim;
    const k = eig > 0 ? (eig <= 2 ? 'siegKnapp' : eig >= 8 ? 'siegHoch' : 'sieg') : eig === 0 ? 'remis' : (eig >= -2 ? 'niederlageKnapp' : 'niederlage');
    const l = SPRUECHE[k]; return l[Math.abs(Number(g.id)) % l.length];
  }
  function ergebnisDaten(g) {
    if (g.ai) return aiDaten(g);
    if (g.sponsor) return sponsorDaten(g);
    if (g.urteil && !abg(g) && URTEIL_HAND[g.id]) {
      const u = URTEIL_HAND[g.id], wir = g.heim === UNSER ? u.heim : u.gast, sie = g.heim === UNSER ? u.gast : u.heim;
      return Object.assign(matchdayDaten(g), { datumLang: `${tagLang(g.datum)} ${g.datum.getUTCFullYear()}`, zeit: null, titel: 'ABGESAGT', boxGross: `${u.heim}:${u.gast}`, boxKlein: 'PUNKTE', halle: wir > sie ? 'Am grünen Tisch für uns gewertet' : 'Am grünen Tisch gewertet', etikett: '', spruch: wir > sie ? 'Zwei Punkte, null Minuten. Weiter geht’s!' : 'Wir sehen uns in der Rückrunde.' });
    }
    if (abg(g)) return Object.assign(matchdayDaten(g), { datumLang: `${tagLang(g.datum)} ${g.datum.getUTCFullYear()}`, zeit: null, titel: 'ABGESAGT', boxGross: tagKurz(g.datum), boxKlein: 'KEIN SPIEL', halle: 'Kurzfristig abgesagt, noch ohne Wertung', etikett: '', spruch: 'Wir sehen uns in der Rückrunde.' });
    if (!g.gewertet) return matchdayDaten(g);
    const eigen = g.heim === UNSER ? 'heim' : g.gast === UNSER ? 'gast' : null;
    const eig = eigen === 'heim' ? g.toreHeim - g.toreGast : g.toreGast - g.toreHeim;
    const v = B.verlaeufe[g.id], d = DETAILS[g.id];
    let top = null;
    if (eigen && d && d.l && d.l.data) {
      const ps = ((d.l.data[eigen === 'heim' ? 'local' : 'visitor'] || {}).players || []).filter(p => !p.is_staff && p.goals > 0).sort((a, b) => b.goals - a.goals);
      if (ps.length) { const p = ps[0], name = `${p.player.first_name} ${p.player.last_name}`.trim();
        top = { name, tore: p.goals, ini: initialen(name), foto: FOTOS[p.player.id] ? `../daten/fotos/${encodeURIComponent(p.player.id)}.jpg?u=${encodeURIComponent(FOTOS[p.player.id])}` : null }; }
    }
    const j = g.datum.getUTCFullYear(), saison = g.datum.getUTCMonth() >= 6 ? `${j}/${String(j + 1).slice(2)}` : `${j - 1}/${String(j).slice(2)}`;
    const team = id => ({ name: lang(id), logo: logoLokal(id), mono: teams[id] ? teams[id].mono : '?' });
    return {
      heim: team(g.heim), gast: team(g.gast), toreHeim: g.toreHeim, toreGast: g.toreGast,
      halbzeit: v ? `${v.halbzeit.heim}:${v.halbzeit.gast}` : g.hzHand ? `${g.hzHand.heim}:${g.hzHand.gast}` : '', runde: g.runde, saison, liga: ligaName,
      datumLang: `${tagLang(g.datum)} ${j}`, ort: `${VEREIN} · ${HEIMHALLE}`,
      mannschaft: '1. Damen', eigenLogo: logoLokal(UNSER), eigenSeite: eigen,
      etikett: !eigen ? '' : eig > 0 ? 'SIEG' : eig === 0 ? 'REMIS' : 'NIEDERLAGE', etikettFarbe: eig > 0 ? '#E2231A' : '#6E6E73',
      spruch: eigen ? spruchFuer(g) : 'Handball in Hamburg.', top: null, art: 'ergebnis',
    };
  }
  const BILDFORMATE = [['feed', 'Feed 4:5'], ['quadrat', 'Quadrat 1:1'], ['story', 'Story 9:16']];
  let bildFormat = 'feed';
  function matchdayDaten(g) {
    const j = g.datum.getUTCFullYear(), saison = g.datum.getUTCMonth() >= 6 ? `${j}/${String(j + 1).slice(2)}` : `${j - 1}/${String(j).slice(2)}`;
    const team = id => ({ name: lang(id), logo: logoLokal(id), mono: teams[id] ? teams[id].mono : '?' });
    const heim = g.heim === UNSER;
    return {
      art: 'matchday', heim: team(g.heim), gast: team(g.gast), runde: g.runde, saison, liga: ligaName, mannschaft: '1. Damen', eigenLogo: logoLokal(UNSER),
      datumLang: g.terminOffen ? 'Termin folgt' : `${tagLang(g.datum)} ${j}`, zeit: g.terminOffen ? null : zeit(g.datum),
      halle: g.halle ? normalisiere(g.halle) : '', ort: `${VEREIN} · ${HEIMHALLE}`,
      etikett: heim ? 'HEIMSPIEL' : 'AUSWÄRTS', etikettFarbe: heim ? '#E2231A' : '#F5C21B', etikettText: heim ? '#FFFFFF' : '#0B0B0C',
      spruch: spruchFuer(g),
    };
  }
  // ================= Spielbericht für Instagram =================
  // Aus dem Liveticker (B.verlaeufe): Start, größte Führungen, Läufe, Halbzeit, Aufholjagden, Schlussphase.
  // Bewusst ohne Namen von Spielerinnen. Aus Sicht des eigenen Teams („wir“).
  function spielberichtText(g) {
    if (!g || !g.gewertet || (g.heim !== UNSER && g.gast !== UNSER)) return '';
    const heim = g.heim === UNSER, geg = kurz(heim ? g.gast : g.heim);
    const wir = heim ? g.toreHeim : g.toreGast, sie = heim ? g.toreGast : g.toreHeim, diff = wir - sie;
    const st = (a, b) => `${a}:${b}`;
    const v = B.verlaeufe[g.id];
    const zeilen = [];
    const kopf = diff > 0 ? (heim ? '💪 Heimsieg!' : `💪 Auswärtssieg bei ${geg}!`) : diff === 0 ? `🤝 Unentschieden ${heim ? 'gegen' : 'bei'} ${geg}` : `${heim ? 'Niederlage gegen' : 'Niederlage bei'} ${geg}`;
    zeilen.push(kopf);
    zeilen.push(`🤾‍♀️ ${lang(g.heim)} – ${lang(g.gast)} ${g.toreHeim}:${g.toreGast}${v ? ` (${v.halbzeit.heim}:${v.halbzeit.gast})` : g.hzHand ? ` (${g.hzHand.heim}:${g.hzHand.gast})` : ''}`);
    zeilen.push('');
    if (v && v.tore.length > 4) {
      // Verlauf aus unserer Sicht
      const T = v.tore.map(t => ({ min: t.min, hz: t.hz, w: heim ? t.heim : t.gast, s: heim ? t.gast : t.heim })).map(t => Object.assign(t, { d: t.w - t.s }));
      const bis = m => { let x = { w: 0, s: 0, d: 0 }; T.forEach(t => { if (t.min <= m) x = t; }); return x; };
      const hz1 = T.filter(t => t.hz === 1), hz2 = T.filter(t => t.hz === 2);
      const maxF = l => l.reduce((a, t) => t.d > a.d ? t : a, { d: 0 }), minF = l => l.reduce((a, t) => t.d < a.d ? t : a, { d: 0 });
      // Läufe: längste Serie eines Teams
      let lauf = { n: 0 }, cur = { n: 0 };
      T.forEach((t, i) => { const prev = i ? T[i - 1] : { w: 0, s: 0 }; const wer = t.w > prev.w ? 'w' : 's';
        if (cur.wer === wer) { cur.n++; cur.bis = t; } else cur = { wer, n: 1, von: prev, bis: t, start: t.min };
        if (cur.n > lauf.n) lauf = Object.assign({}, cur); });
      const zahl = n => ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'][n] || String(n);
      const toreW = n => `${zahl(n)} Tor${n === 1 ? '' : 'e'}`, toreD = n => `${zahl(n)} Tor${n === 1 ? '' : 'en'}`;
      const ev = []; // [Minute, Satz] – am Ende chronologisch sortiert
      // Start
      const z10 = bis(10);
      if (Math.abs(z10.d) <= 1) ev.push([10, `Ausgeglichener Start: Nach zehn Minuten stand es ${st(z10.w, z10.s)}.`]);
      else if (z10.d > 1) ev.push([10, `Wir sind hellwach gestartet und lagen nach zehn Minuten mit ${st(z10.w, z10.s)} vorn. 🔥`]);
      else ev.push([10, `${geg} erwischte den besseren Start, nach zehn Minuten stand es ${st(z10.w, z10.s)}.`]);
      // Erste Halbzeit: größte Führungen, nur wenn deutlicher als nach zehn Minuten
      const m1 = maxF(hz1), n1 = minF(hz1);
      if (m1.d >= 3 && m1.d > z10.d) ev.push([m1.min <= 10 ? 10.5 : m1.min, m1.min <= 12 ? `Zwischenzeitlich führten wir sogar mit ${toreD(m1.d)} (${st(m1.w, m1.s)}).` : `Bis zur ${m1.min}. Minute konnten wir uns auf ${toreW(m1.d)} absetzen (${st(m1.w, m1.s)}).`]);
      if (n1.d <= -3 && n1.d < z10.d) ev.push([n1.min <= 10 ? 10.5 : n1.min, `${geg} zog in der ${n1.min}. Minute auf ${toreW(-n1.d)} davon (${st(n1.w, n1.s)}).`]);
      // Läufe ab Minute 11 (der Start ist oben schon beschrieben)
      const h0 = v.halbzeit, start2v = (heim ? h0.heim - h0.gast : h0.gast - h0.heim);
      const ausgl2v = T.filter(t => t.hz === 2).find(t => (start2v > 0 && t.d <= 0) || (start2v < 0 && t.d >= 0));
      const laufInAusgleich = ausgl2v && lauf.n >= 4 && lauf.start >= 30 && lauf.start <= ausgl2v.min && ((lauf.wer === 'w' && start2v < 0) || (lauf.wer === 's' && start2v > 0));
      if (lauf.n >= 4 && lauf.start > 10 && !laufInAusgleich) {
        const vorher = lauf.von.w - lauf.von.s;
        ev.push([lauf.start, lauf.wer === 'w'
          ? (vorher < 0 ? `Mit einem ${lauf.n}:0-Lauf ab der ${lauf.start}. Minute haben wir uns zurückgekämpft. 🚀` : `Mit einem ${lauf.n}:0-Lauf ab der ${lauf.start}. Minute haben wir uns abgesetzt. 🚀`)
          : (vorher > 0 ? `Mit einem ${lauf.n}:0-Lauf ab der ${lauf.start}. Minute kam ${geg} zurück.` : `Ein ${lauf.n}:0-Lauf von ${geg} ab der ${lauf.start}. Minute hat uns wehgetan.`)]);
      }
      // Halbzeit
      const h = v.halbzeit, hw = heim ? h.heim : h.gast, hs = heim ? h.gast : h.heim;
      ev.push([30, hw > hs ? `Zur Pause führten wir mit ${st(hw, hs)}.` : hw < hs ? `Zur Pause lagen wir mit ${st(hw, hs)} hinten.` : `Zur Pause stand es ${st(hw, hs)} – alles offen.`]);
      // Zweite Halbzeit: Ausgleich oder Wende, dann wer die Führung bis zum Ende hielt
      const start2 = hw - hs;
      const ausgl2 = hz2.find(t => (start2 > 0 && t.d <= 0) || (start2 < 0 && t.d >= 0));
      const mitLauf = laufInAusgleich ? `Mit einem ${lauf.n}:0-Lauf ab der ${lauf.start}. Minute ` : '';
      if (ausgl2 && start2 > 0) ev.push([ausgl2.min, `${mitLauf ? mitLauf + 'kämpfte sich ' + geg + ' heran' : 'Nach dem Wechsel kämpfte sich ' + geg + ' heran'} und ${ausgl2.d === 0 ? `glich in der ${ausgl2.min}. Minute zum ${st(ausgl2.w, ausgl2.s)} aus` : `drehte in der ${ausgl2.min}. Minute das Spiel (${st(ausgl2.w, ausgl2.s)})`}.`]);
      else if (ausgl2 && start2 < 0) ev.push([ausgl2.min, `${mitLauf ? mitLauf + 'kämpften wir uns zurück' : 'Nach dem Wechsel kamen wir zurück'} und ${ausgl2.d === 0 ? `glichen in der ${ausgl2.min}. Minute zum ${st(ausgl2.w, ausgl2.s)} aus` : `drehten in der ${ausgl2.min}. Minute das Spiel (${st(ausgl2.w, ausgl2.s)})`}. 💥`]);
      // Ab wann stand der Sieger dauerhaft vorn?
      if (diff !== 0) {
        let ab = null; for (let i = T.length - 1; i >= 0; i--) { if ((diff > 0 && T[i].d <= 0) || (diff < 0 && T[i].d >= 0)) { ab = T[i + 1]; break; } }
        const wieder = ausgl2 && ab && ab.min >= ausgl2.min;
        if (ab && ab.hz === 2) ev.push([ab.min + 0.5, diff > 0
          ? (wieder ? `In der ${ab.min}. Minute gingen wir wieder in Führung (${st(ab.w, ab.s)}) und gaben sie nicht mehr her.` : `Ab der ${ab.min}. Minute (${st(ab.w, ab.s)}) lagen wir vorn und gaben die Führung nicht mehr her.`)
          : (wieder ? `Doch in der ${ab.min}. Minute ging ${geg} wieder in Führung (${st(ab.w, ab.s)}) und brachte sie über die Zeit.` : `Ab der ${ab.min}. Minute (${st(ab.w, ab.s)}) lag ${geg} vorn und gab die Führung nicht mehr her.`)]);
        else if (!ausgl2 && start2 !== 0 && Math.sign(start2) === Math.sign(diff)) ev.push([45, diff > 0 ? 'Nach der Pause blieb es umkämpft, die Führung gaben wir aber nicht mehr her.' : `Auch nach der Pause rannten wir hinterher.`]);
      }
      // Auszeiten: was in den fünf Minuten danach passierte
      const ev2 = (DETAILS[g.id] && DETAILS[g.id].e && DETAILS[g.id].e.data) || [];
      ev2.filter(e => e.event_type && e.event_type.id === 30).forEach(e => {
        const m = e.global_minute || 0, unsere = e.is_home === heim;
        const vor = bis(m), nach = bis(m + 5), w5 = nach.w - vor.w, s5 = nach.s - vor.s;
        const stand0 = st(vor.w, vor.s);
        if (unsere && m >= 45 && Math.abs(vor.d) <= 1 && diff > 0) ev.push([m + 0.2, `Unsere Auszeit beim ${stand0} (${m}.) saß: Danach haben wir die Nerven behalten. ⏱️`]);
        else if (unsere && w5 - s5 >= 2) ev.push([m + 0.2, `Nach unserer Auszeit in der ${m}. Minute (${stand0}) drehten wir auf: ${st(w5, s5)} in den folgenden fünf Minuten.`]);
        else if (!unsere && m >= 45 && diff > 0 && Math.abs(vor.d) <= 2) ev.push([m + 0.2, `Auch die Auszeit von ${geg} beim ${stand0} (${m}.) brachte uns nicht aus dem Konzept.`]);
        else if (!unsere && s5 - w5 >= 3) ev.push([m + 0.2, `Nach einer Auszeit von ${geg} in der ${m}. Minute zog der Gegner mit ${st(s5, w5)} an.`]);
      });
      // Disqualifikationen ohne Namen
      ev2.filter(e => e.event_type && e.event_type.id === 8).forEach(e => { const m = e.global_minute || 0; ev.push([m + 0.1, e.is_home === heim ? `In der ${m}. Minute mussten wir nach einer Disqualifikation eine Spielerin ersetzen.` : `${geg} musste ab der ${m}. Minute nach einer Disqualifikation auf eine Spielerin verzichten.`]); });
      // Schlussphase, wenn es eng war und nicht gerade erst ausgeglichen wurde
      const z55 = bis(55);
      if (Math.abs(z55.d) <= 2 && !(ausgl2 && ausgl2.min >= 52)) ev.push([55, `Fünf Minuten vor Schluss stand es ${st(z55.w, z55.s)} – Spannung bis zum Ende! 😮‍💨`]);
      else if (ausgl2 && ausgl2.min >= 52 && diff > 0) ev.push([59, 'Spannung bis zum Schluss! 😮‍💨']);
      const satz = ev.sort((x, y) => x[0] - y[0]).map(x => x[1]);
      zeilen.push(satz.join(' '));
      zeilen.push('');
    }
    // Von Hand ergänzter Absatz (daten/berichte.js), z. B. Einordnung des Spiels
    const eigen = (window.HB_BERICHTE || {})[g.id];
    if (eigen && eigen.einschub) { zeilen.push(eigen.einschub.trim()); zeilen.push(''); }
    // Zahlen aus Aufstellung und eigener Torhüterinnen-Erfassung
    const L = DETAILS[g.id] && DETAILS[g.id].l && DETAILS[g.id].l.data;
    if (L) {
      const seite = k => ((L[k] || {}).players || []).filter(p => !p.is_staff);
      const uns = seite(heim ? 'local' : 'visitor'), die = seite(heim ? 'visitor' : 'local');
      const summe = (l, f) => l.reduce((a, p) => a + (p[f] || 0), 0);
      const smW = summe(uns, 'seven_meter_goals'), smV = summe(uns, 'seven_meter_attempts'), smGW = summe(die, 'seven_meter_goals'), smGV = summe(die, 'seven_meter_attempts');
      const zw = summe(uns, 'two_minutes'), zg = summe(die, 'two_minutes');
      const schuetz = uns.filter(p => p.goals > 0).length;
      const saetze = [];
      if (smV) saetze.push(smW === smV ? `Vom Siebenmeterpunkt blieben wir eiskalt: ${smW} von ${smV} verwandelt. 🎯` : `Vom Siebenmeterpunkt trafen wir ${smW} von ${smV}.`);
      if (smGV && smGV - smGW >= 2) saetze.push(`${geg} vergab ${smGV - smGW} von ${smGV} Siebenmetern. 🧤`);
      const v1 = B.verlaeufe[g.id];
      if (v1) { const a1 = heim ? v1.halbzeit.heim : v1.halbzeit.gast, b1 = heim ? v1.halbzeit.gast : v1.halbzeit.heim, a2 = wir - a1, b2 = sie - b1;
        if (a2 > b2 && a1 <= b1) saetze.push(`Die zweite Hälfte ging mit ${st(a2, b2)} an uns${diff < 0 ? ' – darauf lässt sich aufbauen' : ''}.`); }
      if (schuetz >= 7) saetze.push(`${schuetz} verschiedene Torschützinnen – das war echte Teamleistung! 🙌`);
      if (zw + zg && Math.abs(zw - zg) >= 2 && !(eigen && eigen.einschub)) saetze.push(zw < zg ? `Diszipliniert: nur ${zw} Zeitstrafe${zw === 1 ? '' : 'n'} gegen uns, ${zg} gegen ${geg}.` : `Mit ${zw} Zeitstrafen machten wir es uns selbst schwer.`);
      // Paraden aus der eigenen Erfassung von der Bank
      const rec = ((window.HB_TORWART || {}).records || []).find(r => String(r.matchId) === String(g.id) && Number(r.teamId) === Number(UNSER));
      let par = null;
      if (rec && Array.isArray(rec.events)) {
        const sh = rec.events.filter(e => e.type === 'shot'), auf = sh.filter(e => e.result !== 'miss'), geh = auf.filter(e => e.result === 'save');
        const sm = auf.filter(e => e.sevenMeter), smG = sm.filter(e => e.result === 'save');
        if (auf.length) { par = { geh: geh.length, auf: auf.length, sm: sm.length, smG: smG.length };
          saetze.push(`Unsere Torhüterinnen parierten ${geh.length} von ${auf.length} Würfen aufs Tor (${Math.round(geh.length / auf.length * 100)} %)${smG.length ? `, darunter ${smG.length} Siebenmeter` : ''}. 🧤`); }
      }
      if (saetze.length) { zeilen.push(saetze.join(' ')); zeilen.push(''); }
      const v0 = B.verlaeufe[g.id];
      const hzW = v0 ? (heim ? v0.halbzeit.heim : v0.halbzeit.gast) : null, hzS = v0 ? (heim ? v0.halbzeit.gast : v0.halbzeit.heim) : null;
      zeilen.push('📊 Zahlen zum Spiel');
      if (v0) zeilen.push(`• Halbzeiten: ${st(hzW, hzS)} | ${st(wir - hzW, sie - hzS)}`);
      zeilen.push(`• Siebenmeter: ${smW}/${smV} (${geg}: ${smGW}/${smGV})`);
      zeilen.push(`• Zeitstrafen: ${zw} (${geg}: ${zg})`);
      zeilen.push(`• Torschützinnen: ${schuetz}`);
      if (par) zeilen.push(`• Paraden: ${par.geh}/${par.auf} (${Math.round(par.geh / par.auf * 100)} %)${par.sm ? `, Siebenmeter ${par.smG}/${par.sm}` : ''}`);
      zeilen.push('');
    }
    zeilen.push(diff > 0 ? `Am Ende steht ein ${st(wir, sie)} – zwei Punkte für uns! 🎉${diff <= 2 ? ' Nervenstark, Mädels!' : ''}` : diff === 0 ? `Am Ende ein ${st(wir, sie)} – ein Punkt, den wir mitnehmen.` : `Am Ende ${st(wir, sie)}. Kopf hoch – wir haben gezeigt, was in uns steckt! 💪`);
    const n = offen.find(x => x.heim === UNSER || x.gast === UNSER);
    if (n) zeilen.push(`📅 Nächstes Spiel: ${n.terminOffen ? 'Termin folgt' : `${tagLang(n.datum)}, ${zeit(n.datum)} Uhr`}, ${n.heim === UNSER ? 'zu Hause gegen' : 'bei'} ${kurz(n.heim === UNSER ? n.gast : n.heim)}.${n.heim === UNSER ? ' Kommt vorbei! 📣' : ''}`);
    zeilen.push('');
    zeilen.push('#SchwarzWeissBunt #Teutonia10 #Handball #Frauenhandball #Hamburg');
    return zeilen.join('\n');
  }
  const berichtHtml = g => { const t = spielberichtText(g); return t ? `<details class="bericht"><summary>Spielbericht für Instagram</summary><pre class="wa-vorschau">${esc(t)}</pre><button class="btn" data-aktion="berichtKopieren" data-spiel-id="${g.id}" style="width:100%;margin-top:8px">Text kopieren</button></details>` : ''; };

  // ================= Sponsoren =================
  // Bilder für Sponsoren (Social & Assets). Logo und Foto liegen in app/assets/sponsor/.
  const SPONSOR = { name: 'Growport', foto: 'assets/sponsor/growport-trikot.jpg', logo: 'assets/sponsor/growport-logo.png', fokusY: 0.45 };
  const SPONSOR_BILDER = [
    { id: 'sponsor-growport-logo', sponsor: true, variante: 'logo', titel: 'Logo in der Mitte' },
    { id: 'sponsor-growport-foto', sponsor: true, variante: 'foto', titel: 'Mit Trikotfoto' },
  ];
  const SPONSOR_NACH = Object.fromEntries(SPONSOR_BILDER.map(x => [x.id, x]));
  const bildObj = id => spielNach[id] || SPONSOR_NACH[id] || (AI_BILDER.find(b => b.id === id) || null);
  function sponsorDaten(x) {
    const h = new Date(), j = h.getFullYear(), saison = h.getMonth() >= 6 ? `${j}/${String(j + 1).slice(2)}` : `${j - 1}/${String(j).slice(2)}`;
    return { art: 'sponsor', variante: x.variante, name: SPONSOR.name, foto: SPONSOR.foto, logo: SPONSOR.logo, fokusY: SPONSOR.fokusY,
      kicker: `1. Damen · Saison ${saison}`, zeile1: 'Wir bedanken uns bei unserem neuen', zeile2: 'Trikotsponsor',
      etikett: x.variante === 'logo' ? 'NEUER PARTNER' : 'DANKE!', spruch: 'Gemeinsam stark durch die Saison!', ort: HEIMHALLE };
  }
  const sponsorText = () => [
    '🖤🤍 Neues Trikot, neuer Partner!', '',
    `Wir bedanken uns bei unserem neuen Trikotsponsor ${SPONSOR.name} für die Unterstützung unserer 1. Damen. 🙌`,
    `Ab sofort laufen wir mit ${SPONSOR.name} auf der Brust auf – auf eine starke Saison in der Bezirksoberliga Hamburg! 💪`, '',
    'Kommt vorbei und feuert uns an: Heimspiele in der Thedestraße 100. 📣', '',
    `#SchwarzWeissBunt #Teutonia10 #Handball #Frauenhandball #Hamburg #${SPONSOR.name}`,
  ].join('\n');

  // ================= Kattas AI-Analyse Freitag =================
  // Cover-Bild für das Freitags-Format, nur Titel ohne Inhalte.
  // Slideshow „Spielplan Rückrunde“ (fertige Bilder in app/assets/social/)
  const SPIELPLAN_BILDER = ['assets/social/rueckrunde-1.png', 'assets/social/rueckrunde-2.png'];
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-spielplan-teilen]'); if (!b) return;
    try {
      const blob = await (await fetch(b.dataset.spielplanTeilen)).blob();
      const file = new File([blob], b.dataset.spielplanTeilen.split('/').pop(), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Spielplan Rückrunde' });
      else window.open(b.dataset.spielplanTeilen, '_blank');
    } catch (err) { /* abgebrochen */ }
  });
  const AI_BILD = { id: 'ai-analyse', ai: true, titel: 'Kattas AI-Analyse Freitag', tag: 'FREITAG' };
  const AI_BILDER = [AI_BILD, { id: 'ai-analyse-mi', ai: true, titel: 'Kattas AI-Analyse Mittwoch', tag: 'MITTWOCH' }];
  const aiDaten = g => ({ art: 'ai', tag: (g && g.tag) || 'FREITAG', ort: `${VEREIN} · ${HEIMHALLE}` });

  const bildName = g => g.ai ? `kattas-ai-analyse-freitag-${bildFormat}.png` : g.sponsor ? `${g.id}-${bildFormat}.png` : `${g.gewertet ? 'ergebnis' : 'matchday'}-${kurz(g.heim)}-${kurz(g.gast)}-${g.datum.toISOString().slice(0, 10)}-${bildFormat}.png`.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
  let bildCache = {};
  function ergebnisBildFuer(g) {
    const k = `${g.id}:${bildFormat}`;
    if (!bildCache[k]) bildCache[k] = window.ergebnisBildBlob ? window.ergebnisBildBlob(ergebnisDaten(g), bildFormat) : Promise.resolve(null);
    return bildCache[k];
  }
  const formatWahl = () => `<div class="seg ebild-format">${BILDFORMATE.map(([k, l]) => `<button data-aktion="bildFormat" data-format="${k}" class="${bildFormat === k ? 'an' : ''}">${l}</button>`).join('')}</div>`;
  const ergebnisBildHtml = (g, ohneFormat) => `<div class="ebild" data-ebild="${g.id}">${ohneFormat ? '' : formatWahl()}<div class="ebild-vorschau f-${bildFormat}"><span class="cap t2">Bild wird erstellt …</span></div>
      <div class="ebild-knoepfe"><button class="btn prim wa-knopf" data-aktion="bildTeilen" data-spiel-id="${g.id}">${ico('teilen', 1)} Bild teilen</button><button class="btn" data-aktion="bildSpeichern" data-spiel-id="${g.id}">Speichern</button></div></div>`;
  function ergebnisBildZeigen() {
    $$('[data-ebild]').forEach(el => {
      const g = bildObj(el.dataset.ebild); if (!g) return;
      const zu = el.closest('details:not([open])'); if (zu) return;
      ergebnisBildFuer(g).then(blob => {
        const v = el.querySelector('.ebild-vorschau'); if (!v) return;
        v.className = `ebild-vorschau f-${bildFormat}`;
        v.innerHTML = blob ? `<img src="${URL.createObjectURL(blob)}" alt="${g.ai ? g.titel : g.sponsor ? `Sponsor-Bild ${SPONSOR.name}` : `${g.gewertet ? 'Ergebnis' : 'Matchday'}-Bild ${esc(kurz(g.heim))} gegen ${esc(kurz(g.gast))}`}">` : '<span class="cap t2">Bild konnte nicht erstellt werden.</span>';
      });
    });
  }
  async function bildTeilen(g, knopf) {
    const blob = await ergebnisBildFuer(g); if (!blob) return;
    const datei = new File([blob], bildName(g), { type: 'image/png' });
    const text = g.ai ? g.titel : g.sponsor ? `Danke an unseren neuen Trikotsponsor ${SPONSOR.name}!` : g.gewertet ? `${kurz(g.heim)} ${g.toreHeim}:${g.toreGast} ${kurz(g.gast)} · ${spruchFuer(g)}` : `Matchday: ${kurz(g.heim)} gegen ${kurz(g.gast)} · ${g.terminOffen ? 'Termin folgt' : `${tagLang(g.datum)}, ${zeit(g.datum)} Uhr`}`;
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { try { await navigator.share({ files: [datei], text }); } catch (e) {} return; }
    bildSpeichern(g, knopf);
  }
  async function bildSpeichern(g) {
    const blob = await ergebnisBildFuer(g); if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = bildName(g);
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ================= Social & Assets =================
  // Alles zum Teilen an einem Ort: Ergebnis-Bilder, Nachricht fürs Team, Team-Song, Instagram.
  function seiteSocial() {
    const kopf = seitenkopf('Social & Assets', `${esc(kurz(UNSER))} · Bilder, Nachrichten und Song zum Teilen, z. B. in WhatsApp`);
    const meine = spiele.filter(g => g.heim === UNSER || g.gast === UNSER);
    const kommend = meine.filter(g => g.offen), gespielt = meine.filter(g => g.gewertet || g.urteil).slice().sort((a, b) => b.datum - a.datum);
    const naechstes = kommend[0];
    const titelVon = g => `${g.terminOffen ? 'Termin folgt' : tagKurz(g.datum)} · ${g.heim === UNSER ? 'gegen' : 'bei'} ${esc(kurz(g.heim === UNSER ? g.gast : g.heim))}${g.gewertet ? ` · ${g.heim === UNSER ? stand(g.toreHeim, g.toreGast) : stand(g.toreGast, g.toreHeim)}` : abg(g) ? ' · abgesagt' : g.urteil ? ' · am grünen Tisch' : ''}`;
    // Am Handy als aufklappbare Zeile (nur das nächste Spiel offen), am Computer immer offen
    const mobil = window.innerWidth < 600;
    const karte = (g, offen) => `<details class="ebild-karte"${!mobil || offen ? ' open' : ''}><summary class="ebild-titel">${g.gewertet || g.urteil ? `<span class="sun ${ergebnisAus(g, UNSER)}">${ergebnisAus(g, UNSER)}</span>` : `<span class="md-punkt">${ico('kalender', 1)}</span>`}<span>${titelVon(g)}</span>${mobil ? ico('chev', 1) : ''}</summary>${ergebnisBildHtml(g, true)}${g.gewertet ? berichtHtml(g) : ''}</details>`;
    const leiste = `<div class="social-leiste"><span class="cap t2">Format für alle Bilder</span>${formatWahl()}</div>`;
    const t = whatsappText();
    const nachricht = t ? `<div><div class="ebild-titel">Nachricht fürs Team</div><pre class="wa-vorschau">${esc(t)}</pre><div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:8px"><a class="btn prim wa-knopf" href="${whatsappLink()}" target="_blank" rel="noopener">${ico('teilen', 1)} In WhatsApp öffnen</a><button class="btn" data-aktion="waKopieren">Text kopieren</button></div></div>` : '';
    const vorSpiel = naechstes ? modul('Nächstes Spiel', `<div class="social-zwei">${karte(naechstes, true)}${nachricht}</div>`, { eyebrow: 'Vor dem Spiel teilen', klasse: 'social-naechstes' }) : '';
    const weitere = kommend.slice(1);
    const ankuend = weitere.length ? modul('Ankündigungen', `<div class="ebild-raster">${weitere.map(g => karte(g)).join('')}</div>`, { eyebrow: `Matchday · ${weitere.length} weitere Spiele`, fuss: 'Für jedes kommende Spiel liegt ein Matchday-Bild bereit. Spiele ohne festen Termin zeigen „Termin folgt“ und aktualisieren sich, sobald handball.net den Termin kennt.' }) : '';
    const ergebn = gespielt.length ? modul('Ergebnisse', `<div class="ebild-raster">${gespielt.map(g => karte(g)).join('')}</div>`, { eyebrow: 'Endstand · nach jedem Spiel automatisch' }) : '';
    const songK = modul('Team-Songs', `<div class="songliste">${SONGS.map((x, i) => `<div class="songzeile"><img src="${x.cover}" alt="" width="56" height="56" loading="lazy"><div class="songinfo"><b>„${x.titel}“</b><span class="cap t2">${x.zusatz} · ${mmss(x.dauer)}</span></div><div class="songknoepfe"><button class="btn prim wa-knopf" data-aktion="songTeilen" data-song="${i}" aria-label="Song teilen">${ico('teilen', 1)}</button><a class="btn" href="${x.src}" download="${x.datei}" aria-label="Herunterladen">${ico('download', 1)}</a></div></div>`).join('')}</div>`, { eyebrow: 'Hier ist unser Vibe', fuss: 'Teilen öffnet am Handy das Teilen-Menü, z. B. für WhatsApp.' });
    const sponsK = g => `<details class="ebild-karte"${!mobil ? ' open' : ''}><summary class="ebild-titel"><span class="md-punkt">${ico('stern', 1)}</span><span>${SPONSOR.name} · ${g.titel}</span>${mobil ? ico('chev', 1) : ''}</summary>${ergebnisBildHtml(g, true)}</details>`;
    const sponsoren = modul('Sponsoren', `<div class="ebild-raster">${SPONSOR_BILDER.map(sponsK).join('')}</div>
      <details class="bericht"><summary>Text für Instagram</summary><pre class="wa-vorschau">${esc(sponsorText())}</pre><button class="btn" data-aktion="sponsorKopieren" style="width:100%;margin-top:8px">Text kopieren</button></details>`,
      { eyebrow: `Danke an ${SPONSOR.name}`, fuss: 'Zwei Varianten: Logo groß in der Mitte oder mit dem Trikotfoto. Format oben wählen.' });
    const aiK = modul('Kattas AI-Analyse', `<div class="ebild-raster">${AI_BILDER.map(b => `<div class="ebild-karte">${ergebnisBildHtml(b, true)}</div>`).join('')}</div>`,
      { eyebrow: 'Cover · Freitag und Mittwoch', fuss: 'Cover für das Analyse-Format, zum Beispiel als Instagram-Beitrag, Story oder Podcast-Bild. Format oben wählen.' });
    const plan = SPIELPLAN_BILDER.length ? modul('Spielplan Rückrunde', `<div class="ebild-raster">${SPIELPLAN_BILDER.map((b, i) => `<div class="ebild-karte"><img src="${b}" alt="Spielplan Rückrunde, Slide ${i + 1} von ${SPIELPLAN_BILDER.length}" style="width:100%;border-radius:12px;display:block" loading="lazy"><div class="aktionen" style="margin-top:8px"><button class="btn prim wa-knopf" data-spielplan-teilen="${b}">${ico('teilen', 1)} Bild teilen</button><a class="btn" href="${b}" download>${ico('download', 1)} Speichern</a></div></div>`).join('')}</div>`,
      { eyebrow: 'Slideshow für Instagram · 2 Slides', fuss: 'Termine aus dem HHV-Spielplan vom 28.12.2026. Beide Bilder nacheinander als Karussell posten.' }) : '';
    return `${kopf}${leiste}${plan}${vorSpiel}${aiK}${ankuend}${ergebn}${sponsoren}<div class="mkopf" style="margin-top:8px"><div><span class="micro">Immer da</span><h2 class="titel">Mehr zum Teilen</h2></div></div><div class="zwei-sp">${songK}${newsroom()}</div>
      <p class="fussnote">Formate: Feed 4:5 für Instagram-Beiträge und WhatsApp, Quadrat 1:1, Story 9:16 für Instagram-Story und WhatsApp-Status. „Bild teilen“ öffnet am Handy das Teilen-Menü.</p>`;
  }
  async function songTeilen(x = SONG) {
    try {
      const blob = await (await fetch(x.src)).blob();
      const datei = new File([blob], x.datei, { type: 'audio/mpeg' });
      if (navigator.canShare && navigator.canShare({ files: [datei] })) return navigator.share({ files: [datei], text: `${x.titel} – ${x.zusatz}` }).catch(() => {});
    } catch (e) {}
    const a = document.createElement('a'); a.href = x.src; a.download = x.datei; document.body.appendChild(a); a.click(); a.remove();
  }

  // ================= Analyse-Podcast =================
  // Folgen von „Kattas AI-Analyse Freitag“. Audio liegt in app/assets/podcast/, neue Folgen oben in FOLGEN eintragen.
  const PODCAST = { titel: 'Kattas AI-Analyse Freitag', cover: 'assets/podcast/cover.jpg' };
  const FOLGEN = [
    { id: '2026-12-16', datum: '2026-12-16', titel: 'Teutonia 10 ohne Trainer auf Platz drei', src: 'assets/podcast/2026-12-16-ohne-trainer-platz-drei.m4a', cover: 'assets/podcast/cover-mittwoch.jpg', seite: 'podcast/2026-12-16.html', dauer: 1212,
      text: 'Platz drei zum Fest: die Wertung gegen Alstertal, das 22:8 gegen St. Pauli und das Warten auf den Spielplan der Rückrunde.' },
    { id: '2026-11-20', datum: '2026-11-20', titel: 'Die taktische Metamorphose der Teutonia-Handballerinnen', src: 'assets/podcast/2026-11-20-taktische-metamorphose.m4a', dauer: 1264,
      text: 'Die erste Folge: Was die Spieldaten über die Saison der 1. Damen verraten.' },
  ];
  // Teilen: eigene Folgenseite mit Vorschaubild (Open Graph), sonst die Audiodatei direkt
  const folgeUrl = f => new URL(f.seite || f.src, location.href).href;
  const datumDe = s => { const [j, m, t] = s.split('-').map(Number); return `${t}. ${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][m - 1]} ${j}`; };
  // ================= Training (app/training.js) =================
  // Planer ohne KI aus der Übungsbibliothek, dazu der Trainingsplaner mit Claude (Artifact) für individuelle Pläne.
  const KI_PLANER = 'https://claude.ai/artifact/GyyQ1Fx7wsNq3zuZHVUKLX';
  const trainingStand = () => Object.assign({ ziele: ['rueckzug', 'spass'], dabei: null, herren: 0, start: '19:00', dauer: 90, material: ['Bälle', 'Leibchen', 'Hütchen', 'Matten'] }, merk.get('training', {}));
  function trainingKader() {
    const t = B.teams[UNSER]; if (!t) return [];
    return t.liste.filter(s => !istRaus(s)).map(s => ({ id: s.id, name: s.name, pos: (PROFIL[s.id] && PROFIL[s.id].position) || [], tw: !!s.torwart }))
      .sort((a, b) => (a.tw ? 0 : 1) - (b.tw ? 0 : 1) || a.name.localeCompare(b.name));
  }
  function seiteTraining() {
    const st = trainingStand(), kader = trainingKader();
    const dabei = st.dabei || kader.map(k => k.id);
    const n = kader.filter(k => dabei.includes(k.id)).length + Number(st.herren || 0);
    const plan = window.trainingPlan ? window.trainingPlan({ goals: st.ziele, players: n, minutes: Number(st.dauer), start: st.start, gear: st.material }) : [];
    const plus = (t, m) => { const [h, mi] = t.split(':').map(Number), x = h * 60 + mi + m; return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
    let uhr = st.start;
    const bloecke = plan.map(e => { const von = uhr; uhr = plus(uhr, e.mins); return `<div class="tr-block"><div class="tr-uhr"><b>${von}</b><span class="cap t2">${e.mins} Min.</span></div><div><b style="font-weight:600">${esc(e.title)}</b><p class="t2" style="margin:2px 0 4px">${esc(e.text)}</p>${e.cue.length ? `<span class="cap">${e.cue.map(esc).join(' · ')}</span>` : ''}</div></div>`; }).join('');
    const chip = (gruppe, wert, name, an) => `<button class="tr-chip" data-tr="${gruppe}" data-wert="${esc(wert)}" aria-pressed="${an}">${esc(name)}</button>`;
    const ziele = (window.TRAINING_GOALS || []).map(([id, name]) => chip('ziel', id, name, st.ziele.includes(id))).join('');
    const leute = kader.map(k => chip('dabei', k.id, `${k.name.split(' ')[0]}${k.tw ? ' (TW)' : ''}`, dabei.includes(k.id))).join('');
    const mat = ['Bälle', 'Leibchen', 'Hütchen', 'Matten', 'Koordinationsleiter', 'Basketballkörbe'].map(m => chip('mat', m, m, st.material.includes(m))).join('');
    const txt = `*Training ${st.start} Uhr (${st.dauer} Min.)*\n` + (() => { let u = st.start; return plan.map(e => { const v = u; u = plus(u, e.mins); return `${v} ${e.title} (${e.mins} Min.)`; }).join('\n'); })();
    const eingabe = `<div class="tr-form">
        <div><span class="micro">Ziele</span><div class="tr-chips">${ziele}</div></div>
        <div><span class="micro">Wer kommt · ${n} insgesamt</span><div class="tr-chips">${leute}</div>
          <label class="tr-num">Herren <input type="number" min="0" max="20" value="${Number(st.herren) || 0}" data-tr-feld="herren"></label></div>
        <div class="tr-zeile"><label class="tr-num">Start <input type="time" value="${esc(st.start)}" data-tr-feld="start"></label>
          <label class="tr-num">Minuten <select data-tr-feld="dauer">${[60, 75, 90, 105, 120].map(m => `<option${m === Number(st.dauer) ? ' selected' : ''}>${m}</option>`).join('')}</select></label></div>
        <div><span class="micro">Material</span><div class="tr-chips">${mat}</div></div>
      </div>`;
    return `${seitenkopf('Training', 'Ziel wählen, Zusagen abhaken, Plan bekommen')}
      <div class="tr-ki"><div><b>Individueller Plan mit Claude</b><p class="t2" style="margin:2px 0 0">Ziele, Zusagen und Wünsche eingeben, Claude schreibt den ganzen Plan mit Übungen und Ansagen. Jeder Plan landet im gemeinsamen Archiv. Zum Ausprobieren für alle, dafür braucht ihr einen kostenlosen Claude-Zugang.</p></div><a class="btn prim" href="${KI_PLANER}" target="_blank" rel="noopener">Trainingsplaner öffnen</a></div>
      ${modul('Eingabe', eingabe, { eyebrow: 'Schneller Plan aus der Übungsbibliothek' })}
      ${modul('Vorschlag', `${bloecke}<div class="aktionen" style="margin-top:12px"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${ico('teilen', 1)} Per WhatsApp teilen</a></div>`,
        { eyebrow: `${st.start} bis ${uhr} Uhr · ${n} Personen`, fuss: 'Aufbau wie bei euch üblich: 10 Minuten laufen, Spiel bis halb, dann Übungen. Kraft nur mit eigenem Körpergewicht. Herren spielen gemischt mit, nicht gegen euch.' })}`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tr]'); if (!b) return;
    const st = trainingStand(), w = b.dataset.wert;
    const tausch = (l, v) => l.includes(v) ? l.filter(x => x !== v) : l.concat(v);
    if (b.dataset.tr === 'ziel') st.ziele = tausch(st.ziele, w);
    if (b.dataset.tr === 'mat') st.material = tausch(st.material, w);
    if (b.dataset.tr === 'dabei') st.dabei = tausch(st.dabei || trainingKader().map(k => k.id), w);
    merk.set('training', st); zeichne();
  });
  document.addEventListener('change', e => {
    const f = e.target.closest && e.target.closest('[data-tr-feld]'); if (!f) return;
    const st = trainingStand(); st[f.dataset.trFeld] = f.value; merk.set('training', st); zeichne();
  });

  function seitePodcast() {
    const kopf = seitenkopf('Analyse-Podcast', `${esc(PODCAST.titel)} · jeden Freitag`);
    const folge = (f, neu) => `<article class="folge${neu ? ' neu' : ''}">
        <img class="folge-cover" src="${f.cover || PODCAST.cover}" alt="Cover ${esc(PODCAST.titel)}" width="${neu ? 200 : 72}" height="${neu ? 200 : 72}" loading="lazy">
        <div class="folge-txt">
          <span class="micro">${neu ? 'Neue Folge · ' : ''}${datumDe(f.datum)} · ${Math.round(f.dauer / 60)} Min.</span>
          <h3>${esc(f.titel)}</h3>
          ${f.text ? `<p class="t2">${esc(f.text)}</p>` : ''}
          <audio controls preload="none" src="${f.src}"></audio>
          <div class="folge-knoepfe">
            <button class="btn prim wa-knopf" data-aktion="folgeTeilen" data-folge="${f.id}">${ico('teilen', 1)} Link teilen</button>
            <button class="btn" data-aktion="folgeLink" data-folge="${f.id}">Link kopieren</button>
            <a class="btn" href="${f.src}" download>${ico('download', 1)} Herunterladen</a>
          </div>
          <div class="folge-link cap t2">Direktlink: <a href="${f.seite || f.src}" target="_blank" rel="noopener">${esc(folgeUrl(f))}</a></div>
        </div>
      </article>`;
    const [erste, ...rest] = FOLGEN;
    return `${kopf}${erste ? modul('', folge(erste, true), { klasse: 'podcast-neu' }) : ''}${rest.length ? modul('Alle Folgen', rest.map(f => folge(f)).join(''), { eyebrow: 'Archiv' }) : ''}
      <p class="fussnote">Erstellt mit KI-Unterstützung auf Basis der Spieldaten von handball.net. Der Direktlink spielt die Folge in jedem Browser ab, auch ohne die App.</p>`;
  }
  function folgeAktion(a, el) {
    const f = FOLGEN.find(x => x.id === el.dataset.folge); if (!f) return;
    const url = folgeUrl(f), text = `🎙️ ${PODCAST.titel}: ${f.titel}`;
    if (a === 'folgeTeilen' && navigator.share) return navigator.share({ title: PODCAST.titel, text, url }).catch(() => {});
    if (navigator.clipboard) navigator.clipboard.writeText(a === 'folgeTeilen' ? `${text}\n${url}` : url).then(() => { const t = el.textContent; el.textContent = 'Kopiert ✓'; setTimeout(() => { el.innerHTML = a === 'folgeTeilen' ? `${ico('teilen', 1)} Link teilen` : t; }, 2000); }, () => {});
  }

  // ================= Newsroom =================
  // Vorerst nur ein Verweis aufs Instagram-Profil. Beiträge selbst bräuchten einen Feed mit Zustimmung des Kontos
  // (z. B. Behold); ohne den lädt die App nichts von Instagram, es fließen also keine Daten an Meta.
  const INSTAGRAM = { handle: 'scteutonia10handballdamen', url: 'https://www.instagram.com/scteutonia10handballdamen/' };
  function newsroom() {
    if (fokus !== UNSER) return '';
    return modul('Neues aus dem Team', `<div class="news">
        <span class="news-ico" aria-hidden="true">${ico('kamera')}</span>
        <div class="news-txt"><b>@${esc(INSTAGRAM.handle)}</b><p>Spielberichte, Fotos und alles rund um die Damen von ${esc(kurz(UNSER))} gibt es auf Instagram.</p></div>
        <a class="btn prim" href="${INSTAGRAM.url}" target="_blank" rel="noopener noreferrer">Zu Instagram ${ico('extern', 1)}</a>
      </div>`, { eyebrow: 'Newsroom · Instagram', klasse: 'news-modul' });
  }

  // ================= Matchplan =================
  const kurzName = n => { const t = n.split(' '); return t.length > 1 ? `${t[0]} ${t[t.length - 1][0]}.` : n; };
  function seiteMatchplan() {
    const g = naechstes(fokus);
    zusagenAnwenden(g);
    if (!g) return seitenkopf('Matchplan') + modul('', `<div class="leer">${ico('plan')}<b>Kein offenes Spiel</b><p>Für ${esc(kurz(fokus))} steht kein Spiel mehr an.</p></div>`);
    const s = sicht(g);
    const mp = matchplanFuer(g, fokus);
    const r = drei(mp.basis.s, mp.basis.u, mp.basis.n), n = Math.min(mp.n || 0, mp.nG || 0);
    const au1 = mp.empfehlungen.filter(e => e.id === 'AU1'), au6 = mp.empfehlungen.find(e => e.id === 'AU6');
    const ph1 = mp.befunde.find(b => b.id === 'PH1');
    const wichtig = [];
    if (au6) wichtig.push(['Unsere 7-Meter', au6.siebenmeter.slice(0, 3).map((x, i) => `${i + 1}. ${esc(kurzName(x.s.name))}`).join(' · ')]);
    const tw1 = mp.empfehlungen.find(e => e.id === 'TW1'), tw3 = mp.empfehlungen.find(e => e.id === 'TW3');
    if (tw1 || tw3) wichtig.push(['Im Tor', [tw1 ? esc(tw1.person.name) : '', tw3 ? `bei 7 m ${esc(tw3.person.name)}` : ''].filter(Boolean).join(' · ')]);
    gegnerWichtig(g, fokus).forEach(([k, v]) => wichtig.push([k, esc(v)]));
    const kopf = seitenkopf('Matchplan', `${s.heim ? 'gegen' : 'bei'} ${esc(kurz(mp.gegner))} · ${g.terminOffen ? 'Termin offen' : `${tagLang(g.datum)} · ${zeit(g.datum)} Uhr`}`,
      `<div style="text-align:right"><div class="kpi">${r[0]}<span class="pz">%</span></div><div class="cap t2">Siegchance</div></div>`);
    const aktionen = `<div style="display:flex;gap:8px;margin-bottom:var(--gap)" class="nicht-druck"><button class="btn prim" data-aktion="kabine">${ico('druck', 1)} Kabinenblatt</button>${fokus === UNSER ? `<button class="btn wa-knopf" data-aktion="whatsapp">${ico('teilen', 1)} WhatsApp</button>` : ''}${navigator.share ? `<button class="btn" data-aktion="teilen">${ico('teilen', 1)} Teilen</button>` : ''}</div>`;
    const das = wichtig.length ? `<section class="wichtigstes"><div class="mkopf"><div><span class="micro">Auf einen Blick</span><h2 class="titel">Das Wichtigste</h2></div></div>${wichtig.map(([k, v]) => `<div class="zeile"><span class="micro">${k}</span><span>${v}</span></div>`).join('')}</section>` : '';
    const hinweis = `<div class="hinweis">${ico('info')}<span>${n || 'Wenige'} Spielberichte je Team. Genug für eine Richtung, zu wenig für Gewissheit.</span></div>`;
    const maxEff = Math.max(1, ...mp.empfehlungen.map(e => Math.abs(e.eff || 0)));
    const karte = e => {
      let links = '';
      if (e.id === 'AU1') links = `<span class="kpi">${Math.round(e.eff)}<span class="pz">%</span></span><small>Siegchance hängt an ihr</small><div class="spur"><i style="width:${Math.abs(e.eff) / maxEff * 100}%"></i></div>`;
      else if (e.id === 'AU2') links = `<span class="kpi gut">+${Math.round(e.eff)}<span class="pz">%</span></span><small>Siegchance mit ihr</small><div class="spur"><i style="width:${Math.abs(e.eff) / maxEff * 100}%"></i></div>`;
      else if (e.id === 'AU5') links = `<span class="kpi">${Math.round(B.teams[fokus].liste.slice().sort((a, b) => b.tore - a.tore).slice(0, 2).reduce((a, x) => a + x.anteil, 0) * 100)}<span class="pz">%</span></span><small>der Tore von zwei</small>`;
      else if (e.id === 'AU7') links = `<span class="kpi">${e.text.match(/^(\d+)/)[1]}/${e.text.match(/ihrer (\d+)/)[1]}</span><small>Tore ${/zweiten/.test(e.titel) ? '2.' : '1.'} Hälfte</small>`;
      else if (e.id === 'DI1') links = `<span class="kpi">${e.text.match(/hat (\d+)/)[1]}</span><small>Zeitstrafen</small>`;
      else if (e.id === 'DI2') links = `<span class="kpi">${dez(K[fokus].zweiProSpiel)}</span><small>Zeitstrafen pro Spiel</small>`;
      else if (e.id === 'TW1') links = `<span class="kpi gut">${Math.round(e.person.tw.rate * 100)}<span class="pz">%</span></span><small>gehalten</small>`;
      else if (e.id === 'TW3') links = `<span class="kpi gut">${e.person.tw.sevenMeter.saves}<span class="pz">/${e.person.tw.sevenMeter.onTarget}</span></span><small>7 m gehalten</small>`;
      return `<article class="karte"><div class="eff">${links}</div><div><span class="micro">${e.kat}</span><h3${e.person ? ' style="display:flex;gap:8px;align-items:center"' : ''}>${e.person ? ava(e.person, 28) : ''}<span>${esc(e.titel)}</span></h3><p>${esc(e.text)}</p><div class="belege">${ausSpielen(e.n)}</div></div></article>`;
    };
    const karten = mp.empfehlungen.filter(e => e.id !== 'AU6');
    const empf = karten.length ? `<div class="karten zwei">${karten.map(g => karte(g)).join('')}</div>` : modul('', `<div class="leer">${ico('plan')}<b>Noch zu früh für Empfehlungen</b><p>Ab 2 Spielberichten je Team stehen hier Hinweise zur Aufstellung. Bisher: ${n || 0}.</p></div>`);
    const siebenmeter = au6 ? modul('7-Meter-Reihenfolge', `<div class="siebenmeter">${au6.siebenmeter.slice(0, 4).map((x, i) => `<div class="platz7"><span class="nr">${i + 1}.</span><span style="display:flex;gap:12px;align-items:center;min-width:0">${ava(x.s, 40)}<span style="min-width:0"><b style="font-weight:600">${esc(x.s.name)}</b><span class="cap t2" style="display:block">#${x.s.nummer}</span></span></span><span style="font-weight:600">${x.s.sm} von ${x.s.smVers}</span></div>`).join('')}</div>`,
      { id: 'mp7m', fuss: `Reihenfolge nach Trefferquote, bei wenigen Würfen vorsichtig Richtung Ligaschnitt (${pct(LIGA.smQuote)}) gezogen. Das Team trifft ${B.teams[fokus].liste.reduce((a, x) => a + x.sm, 0)} von ${B.teams[fokus].liste.reduce((a, x) => a + x.smVers, 0)}.` }) : '';
    const befund = b => `<div class="satz"><span class="micro">${b.kat}</span><div style="font-weight:600;margin:2px 0">${esc(b.titel)}</div><div class="t2">${esc(b.text)}</div></div>`;
    const phasenBef = mp.befunde.filter(b => b.id === 'PH1' || b.id === 'PH2'), weitere = mp.befunde.filter(b => b.id !== 'PH1' && b.id !== 'PH2' && b.id !== 'TW4');
    const gegnerinnen = mp.gegnerinnen.length ? `<div class="mkopf" style="margin-top:8px"><div><span class="micro">${esc(kurz(mp.gegner))}</span><h2 class="titel">Gegnerinnen im Blick</h2></div></div><div class="karten zwei">${mp.gegnerinnen.map(x => `<article class="karte"><div class="eff"><span class="kpi">#${x.s.nummer}</span></div><div><h3 style="margin-top:0;display:flex;gap:8px;align-items:center">${ava(x.s, 28)}<span>${esc(x.s.name)}</span></h3><div class="tags">${x.tags.map(t => etikett(esc(t.replace(/(\d)× 2'/, '$1 Zeitstrafen').replace(' Sp.', ' Spielen').replace('HZ', 'Hälfte')))).join('')}</div></div></article>`).join('')}</div>` : '';
    const twTeam = TW.teams[fokus];
    // Siegchance je Torhüterin: sie im Tor, die anderen Torhüterinnen nicht, sonst die übliche Besetzung
    const keeperinnen = B.teams[fokus].liste.filter(x => x.tw || x.torwart);
    const basisDabei = ueblicheBesetzung(B, [fokus, mp.gegner]);
    const mitIhr = k => { const d = Object.assign({}, basisDabei); keeperinnen.forEach(x => d[x.id] = x.id === k.id); return chanceFokus(modell, g, fokus, B, d, labor.eigene).s; };
    const belegbar = keeperinnen.some(x => x.tw && x.tw.reliable);
    const imTor = twTeam ? modul('Im Tor', `<div class="zeilen">${keeperinnen.filter(x => x.tw).sort((a, b) => mitIhr(b) - mitIhr(a) || b.tw.onTarget - a.tw.onTarget).map(x => `<button class="spiel" style="grid-template-columns:40px minmax(0,1fr) auto;min-height:56px" data-spielerin="${esc(x.id)}">${ava(x, 40)}<span class="paar"><div style="height:auto"><span style="font-weight:500">${esc(x.name)}</span></div><div style="height:auto"><span class="cap t2">#${x.nummer} · ${x.tw.saves} von ${x.tw.onTarget} gehalten (${x.tw.onTarget ? pct(x.tw.rate) : '–'})${x.tw.sevenMeter.onTarget ? ` · 7 m ${x.tw.sevenMeter.saves}/${x.tw.sevenMeter.onTarget}` : ''} · ${x.tw.matches} Spiel${x.tw.matches === 1 ? '' : 'e'}</span></div></span><span style="text-align:right"><span style="font-weight:600;font-size:17px">${pct(mitIhr(x))}</span><span class="cap t3" style="display:block">Siegchance mit ihr</span></span></button>`).join('')}</div>`,
      { eyebrow: 'Eigene Erfassung', fuss: `Siegchance mit ihr im Tor und der üblichen Besetzung sonst${belegbar ? '' : `, vorerst gleich für alle: ab ${GOALKEEPER.MIN_SHOTS} Würfen aufs Tor zählt die Paradenquote`}. Team hält ${pct(twTeam.rate)} aus ${twTeam.matches} erfassten Spiel${twTeam.matches === 1 ? '' : 'en'}${TW.league.records > twTeam.matches ? `, alle erfassten Teams ${pct(TW.league.rate)}` : ''}.` }) : '';
    const tw4 = mp.befunde.find(b => b.id === 'TW4');
    const hinspiel = tw4 ? modul(`Letztes Spiel gegen ${esc(kurz(mp.gegner))}`, `${goalZoneSvg(tw4.zonen, 320)}<div class="satz" style="margin-top:8px"><div style="font-weight:600;margin:2px 0">${esc(tw4.titel)}</div><div class="t2">${esc(tw4.text)}</div></div>`, { eyebrow: 'Wohin die Gegentore kamen', fuss: 'Gehalten von Würfen aufs Tor je Zone aus Sicht der Werferin, dunkler heißt mehr Gegentore. Aus der eigenen Erfassung.' }) : '';
    const trainerin = TRAINERIN ? optimiererModul(g) : modul('Aufstellung durchrechnen', `<p class="meta" style="margin:0 0 12px">Für die Trainerin: Absagen eintragen, Torhüterinnen festlegen und sehen, wie sich die Siegchance verändert. Die Ansicht zeigt Werte je Spielerin und ist deshalb nicht für die ganze Gruppe gedacht.</p><button class="btn" data-aktion="trainerin">${ico('schloss', 1)} Ansicht für die Trainerin öffnen</button>`, { eyebrow: 'Für die Trainerin', klasse: 'nicht-druck', fuss: 'Diese Ansicht hat keinen Passwortschutz. Sie ist über den Link mit #trainerin am Ende erreichbar.' });
    return `${kopf}${aktionen}${das}${aufstellungsTipps(g, mp)}${hinweis}
      <div class="mkopf" style="margin-top:8px"><div><span class="micro">Aufstellung und Disziplin</span><h2 class="titel">Empfehlungen</h2></div></div>
      ${empf}${siebenmeter}${imTor}${hinspiel}${trainerin}
      ${mp.phasen.fokus && mp.phasen.gegner ? modul('Spielphasen', `${phasenGrafik(mp)}${phasenBef.map(befund).join('')}`, { eyebrow: 'Befund', fuss: `Tordifferenz je 10 Minuten, Summe aus ${mp.phasen.nF === mp.phasen.nG ? 'je ' + mp.phasen.nF : mp.phasen.nF + ' und ' + mp.phasen.nG} Spielen mit Spielbericht. Gestrichelt: Halbzeit. Warum die Phasen so verlaufen, zeigen die Daten nicht.` }) : ''}
      ${gegnerinnen}
      ${weitere.length ? modul('Weitere Befunde', weitere.map(befund).join('')) : ''}
      ${kabinenblatt(g, mp, r, wichtig)}`;
  }

  function kabinenblatt(g, mp, r, wichtig) {
    const t = B.teams[fokus], kd = kaderVon(fokus);
    const kaderListe = t ? t.liste.slice().sort((a, b) => a.nummer - b.nummer).filter(s => TRAINERIN ? kd.verf[s.id] !== false : ueblichDabei(s)) : [];
    const au6 = mp.empfehlungen.find(e => e.id === 'AU6');
    return `<section class="kabinenblatt" aria-hidden="true">
      <div style="display:flex;justify-content:space-between;align-items:flex-end"><h1>${esc(kurz(g.heim))} gegen ${esc(kurz(g.gast))}</h1><div>${wortmarke(16)}</div></div>
      <div>${g.terminOffen ? 'Termin offen' : `${tagLang(g.datum)} · ${zeit(g.datum)} Uhr`}${g.halle ? ` · ${esc(normalisiere(g.halle))}${g.adresse ? ', ' + esc(adresseSchoen(g.adresse)) : ''}` : ''}</div>
      <div class="gross" style="margin-top:3mm">Siegchance ${esc(kurz(fokus))}: ${r[0]} % · Remis ${r[1]} % · Niederlage ${r[2]} %</div>
      <h2>Das Wichtigste</h2><table>${wichtig.map(([k, v]) => `<tr><th style="width:28mm">${k}</th><td>${v}</td></tr>`).join('')}</table>
      <div class="spalten"><div>${au6 ? `<h2>7-Meter</h2><table>${au6.siebenmeter.slice(0, 4).map((x, i) => `<tr><td class="gross" style="width:10mm">${i + 1}.</td><td>#${x.s.nummer} ${esc(x.s.name)}</td><td>${x.s.sm}/${x.s.smVers}</td></tr>`).join('')}</table>` : ''}
        <h2>Kader</h2><table>${kaderListe.map(s => `<tr><td style="width:10mm">${s.nummer}</td><td>${esc(s.name)}${kd.pins[s.id] ? ' (immer dabei)' : ''}</td></tr>`).join('')}</table></div>
      <div><h2>Gegnerinnen im Blick</h2><table>${mp.gegnerinnen.map(x => `<tr><td style="width:10mm">${x.s.nummer}</td><td>${esc(x.s.name)}<br><span style="color:#555">${esc(x.tags.join(' · ').replace(' Sp.', ' Spielen'))}</span></td></tr>`).join('')}</table>
        <h2>Spielphasen</h2>${mp.befunde.filter(b => b.id === 'PH1' || b.id === 'PH2').map(b => `<p style="margin:0 0 2mm">${esc(b.titel)}. ${esc(b.text)}</p>`).join('')}</div></div>
      <div class="fuss">${esc(datenstand)} · Grundlage je ${Math.min(mp.n, mp.nG)} Spielberichte. Richtwerte, keine Gewissheit. ${esc(ABSENDER)}</div>
    </section>`;
  }

  // Konkrete Aufstellungstipps fürs nächste Spiel: Startsieben nach Positionen (daten/profile.js) aus dem Kader des
  // Optimierers, dazu Wechsel, Halbzeit- und Disziplin-Hinweise und die Phasen des Gegners. Nur fürs eigene Team,
  // weil nur dort Positionen gepflegt sind.
  function aufstellungsTipps(g, mp) {
    const t = Bmp.teams[fokus]; if (!t || fokus !== UNSER || !t.spiele.length) return '';
    const kd = kaderVon(fokus);
    const o = optimiereAufstellung(modell, g, fokus, B, kd.verf, kd.pins, labor.eigene);
    const kader = o.auswahl.map(x => x.s).filter(x => !istRaus(x));
    const pos = x => (PROFIL[x.id] && PROFIL[x.id].position) || [];
    const kn = n => { const x = n.split(' '); return x.length > 1 ? `${x[0]} ${x[x.length - 1].slice(0, 1)}.` : n; };
    const LANG = { TW: 'Tor', LA: 'Linksaußen', RL: 'Rückraum links', RM: 'Rückraum Mitte', RR: 'Rückraum rechts', RA: 'Rechtsaußen', KM: 'Kreis' };
    // Tor: Empfehlung TW1, sonst die Torhüterin mit den meisten Spielen
    const tw1 = mp.empfehlungen.find(e => e.id === 'TW1');
    const keeper = kader.filter(x => x.torwart || pos(x).includes('TW'));
    const tor = (tw1 && kader.includes(tw1.person) && tw1.person) || keeper.slice().sort((a, b) => (kd.pins[b.id] ? 1 : 0) - (kd.pins[a.id] ? 1 : 0) || b.anz - a.anz)[0];
    const feld = kader.filter(x => !keeper.includes(x));
    const start = {}, vergeben = new Set();
    const stellen = ['KM', 'RM', 'RL', 'RR', 'LA', 'RA'];
    // Erst wer die Position spielt (Lieblingsposition mit kleinem Vorsprung), dann wer übrig ist; knappe Positionen zuerst
    const punkte = (x, p) => x.einfluss + (pos(x)[0] === p ? 0.2 : 0);
    [x => pos(x), () => stellen].forEach(passt => {
      let offen = stellen.filter(p => !start[p]);
      while (offen.length) {
        const kand = p => feld.filter(x => !vergeben.has(x) && passt(x).includes(p)).sort((a, b) => punkte(b, p) - punkte(a, p) || b.toreProSpiel - a.toreProSpiel);
        offen.sort((a, b) => kand(a).length - kand(b).length);
        const p = offen.find(q => kand(q).length);
        if (!p) break;
        const x = kand(p)[0]; start[p] = x; vergeben.add(x);
        offen = offen.filter(q => q !== p);
      }
    });
    const bank = feld.filter(x => !vergeben.has(x)).sort((a, b) => b.einfluss - a.einfluss);
    const weitereTw = keeper.filter(x => x !== tor);
    const zeile = (p, x, info) => `<div class="satz" style="display:grid;grid-template-columns:36px 40px minmax(0,1fr);gap:10px;align-items:center"><span class="micro">${p}</span>${ava(x, 40)}<span><b style="font-weight:600">${esc(x.name)}</b> <span class="cap t2">#${x.nummer}</span><span class="cap t2" style="display:block">${info}</span></span></div>`;
    const infoVon = (x, p) => x.torwart ? (x.tw && x.tw.onTarget ? `${x.tw.saves} von ${x.tw.onTarget} gehalten` : 'Torhüterin') : `${LANG[p] || ''}${pos(x)[0] === p ? ' (Lieblingsposition)' : pos(x).includes(p) ? '' : ' (aushelfen)'} · ${x.tore ? `${dez(x.toreProSpiel)} Tore pro Spiel` : 'noch ohne Tor'}`;
    const sieben = (tor ? zeile('TW', tor, infoVon(tor, 'TW')) : '') + ['LA', 'RL', 'RM', 'RR', 'RA', 'KM'].filter(p => start[p]).map(p => zeile(p, start[p], infoVon(start[p], p))).join('');
    // Tipps
    const tipps = [];
    if (bank.length) tipps.push(['Von der Bank', bank.map(x => `${esc(kn(x.name))} (${pos(x).length ? pos(x).join('/') : 'Feld'})`).join(' · ') + ' – früh mitwechseln, damit die Startsieben in der zweiten Hälfte frisch ist.']);
    if (weitereTw.length && tor) tipps.push(['Zweite Torhüterin', `${esc(kn(weitereTw[0].name))} warm halten, Wechsel spätestens bei drei Gegentoren in Folge oder vor 7 m, wenn sie dort besser hält.`]);
    const top = feld.slice().sort((a, b) => b.toreProSpiel - a.toreProSpiel)[0];
    if (top) {
      const pT = Object.keys(start).find(p => start[p] === top);
      const ers = bank.find(x => pos(x).includes(pT));
      tipps.push(['Wenn die Torjägerin Pause braucht', `${esc(kn(top.name))} macht ${dez(top.toreProSpiel)} Tore pro Spiel. ${ers ? `Auf ${LANG[pT]} übernimmt dann ${esc(kn(ers.name)).replace(/\.$/, '')}.` : 'Für ihre Position steht niemand Gelerntes auf der Bank, Pausen eher kurz halten.'}`]);
    }
    mp.empfehlungen.filter(e => e.id === 'AU7' && e.person && kader.includes(e.person)).forEach(e => {
      const zweite = /zweiten/.test(e.titel);
      tipps.push(['Halbzeit', `${esc(kn(e.person.name))} trifft vor allem in der ${zweite ? 'zweiten' : 'ersten'} Hälfte – ${zweite ? 'nach der Pause auf jeden Fall bringen' : 'von Anfang an spielen lassen'}.`]);
    });
    mp.empfehlungen.filter(e => e.id === 'DI1' && e.person && kader.includes(e.person)).forEach(e => {
      const pT = Object.keys(start).find(p => start[p] === e.person) || pos(e.person)[0];
      const ers = bank.find(x => x !== e.person && pos(x).includes(pT));
      tipps.push(['Zeitstrafen', `${esc(kn(e.person.name))} hat schon ${e.text.match(/hat (\d+)/) ? e.text.match(/hat (\d+)/)[1] : 'mehrere'} Zeitstrafen. Nach der ersten ${ers ? `${esc(kn(ers.name))} bringen` : 'kurz rausnehmen'}, damit keine Disqualifikation droht.`]);
    });
    const kG = K[mp.gegner];
    if (kG && kG.spiele && Array.isArray(kG.tore)) {
      const fenster = [0, 1, 2, 3, 4].map(i => ({ i, d: (kG.tore[i] + kG.tore[i + 1] - kG.gegen[i] - kG.gegen[i + 1]) / kG.spiele }));
      const best = fenster.slice().sort((a, b) => b.d - a.d)[0];
      if (best && best.d > 0.4) tipps.push(['Wechsel timen', `${esc(kurz(mp.gegner))} ist zwischen Minute ${best.i * 10} und ${best.i * 10 + 20} am stärksten. Davor durchwechseln, damit dann die erste Sieben steht.`]);
    }
    const zs = zusagenFuer(g);
    const fuss = `${zs ? `Kader aus den Zusagen (Stand ${esc(zs.stand)})` : 'Noch keine Zusagen eingetragen, gerechnet mit der üblichen Besetzung'}, Positionen aus den Profilen, Reihenfolge nach Torwirkung. Abwehrarbeit erfassen die Spielberichte nicht, deshalb ist das ein Vorschlag, keine Ansage. Ändern unten unter „Aufstellung durchrechnen“.`;
    return modul('Aufstellungstipps', `<div class="mkopf"><div><span class="micro">Startsieben</span></div></div>${sieben}${tipps.length ? `<div class="mkopf" style="margin-top:12px"><div><span class="micro">Tipps fürs Spiel</span></div></div>${tipps.map(([k, v]) => `<div class="satz"><span class="micro">${k}</span><div class="t2" style="margin-top:2px">${v}</div></div>`).join('')}` : ''}`,
      { eyebrow: `Für das Spiel ${g.heim === fokus ? 'gegen' : 'bei'} ${esc(kurz(mp.gegner))}`, id: 'tipps', fuss });
  }

  function optimiererModul(g) {
    const t = B.teams[fokus]; if (!t) return '';
    const kd = kaderVon(fokus);
    const o = optimiereAufstellung(modell, g, fokus, B, kd.verf, kd.pins, labor.eigene);
    const verf = t.liste.filter(s => kd.verf[s.id] !== false).length;
    const rO = drei(o.chance.s, o.chance.u, o.chance.n);
    const wertVon = s => { const a = o.auswahl.find(x => x.s === s); if (a) return a.wert; const gst = o.gestrichen.find(x => x.s === s); return gst ? gst.wert : null; };
    const sortiert = t.liste.slice().sort((a, b) => (kd.verf[a.id] === false) - (kd.verf[b.id] === false) || (wertVon(b) || 0) - (wertVon(a) || 0));
    const zeile = s => {
      const an = kd.verf[s.id] !== false, w = wertVon(s), pin = !!kd.pins[s.id], im = o.auswahl.some(x => x.s === s);
      const info = [`${s.anz}/${t.spiele.length} Sp.`];
      if (s.torwart) info.push(s.tw && s.tw.onTarget ? `${s.tw.saves} von ${s.tw.onTarget} gehalten (${pct(s.tw.rate)})` : 'noch keine Paraden erfasst');
      else info.push(`${dez(s.toreProSpiel)} Tore/Sp.`);
      if (s.smVers) info.push(`7m ${s.sm}/${s.smVers}`);
      if (s.zwei) info.push(`${s.zwei}× Zeitstrafe`);
      const tag = s.torwart ? 'Torhüterin' : !ueblichDabei(s) ? (belegt(s, labor.eigene) ? 'selten dabei' : 'noch keine Tore erfasst') : '';
      const wert = !an ? '<small>nicht dabei</small>' : w == null || w < 1 ? `<small>${s.torwart && !(s.tw && s.tw.reliable) ? 'ohne Erfassung' : 'keine Daten'}</small>` : `${Math.round(w)}<small>%</small>`;
      // Torhüterinnen aus der festen Liste stehen immer im Kader, die Stecknadel entfällt für sie.
      const nadel = s.torwart ? `<span class="pin an" title="Torhüterin, steht immer im Kader" aria-label="Torhüterin, immer dabei">${ico('pin')}</span>`
        : `<button type="button" class="pin${pin ? ' an' : ''}" data-pin="${esc(s.id)}" aria-pressed="${pin}" aria-label="${esc(s.name)} immer dabei" title="Immer dabei, etwa Torhüterin">${ico('pin')}</button>`;
      return `<label class="sz label mitbild${an && im ? '' : ' aus'}">
        <input type="checkbox" role="switch" class="schalter" data-verf="${esc(s.id)}" ${an ? 'checked' : ''} aria-label="${esc(s.name)} dabei">
        <span class="nr">#${s.nummer}</span>${ava(s, 28)}
        <span class="wer"><b><span>${esc(s.name)}</span>${tag ? etikett(tag, tag !== 'Torhüterin') : ''}</b><span class="cap zwei"><span class="nur-mobil">#${s.nummer} · ${tag && tag !== 'Torhüterin' ? tag + ' · ' : ''}</span>${mitPos(s)}${info.join(' · ')}</span></span>
        <span style="display:flex;align-items:center;gap:4px">${nadel}<span class="wirk">${wert}</span></span></label>`;
    };
    const nameListe = l => l.length > 3 ? `${l.slice(0, 2).map(s => esc(s.name)).join(', ')} und ${l.length - 2} weitere` : l.map(s => esc(s.name)).join(', ');
    const nichtDabei = t.liste.filter(s => kd.verf[s.id] === false);
    const vergleich = nichtDabei.length ? `Nicht dabei: ${nameListe(nichtDabei)}.` : 'Alle sind dabei.';
    const ergebnis = `<div class="kacheln" style="margin-bottom:12px;grid-template-columns:1fr">${kachel('Siegchance mit diesem Kader', `${rO[0]}<span class="pz">%</span>`, `${o.auswahl.length} im Spielbericht (höchstens ${MATCHPLAN.K})`)}</div><p class="meta" style="margin:0 0 8px">${vergleich}</p>`;
    const warn = [];
    if (o.ohnePins && !TW.teams[fokus]) warn.push('Torhüterinnen erfassen die Spielberichte nicht. Markiere sie mit der Stecknadel, dann stehen sie immer im Kader.');
    if (o.gestrichen.length) warn.push(`Nicht im Spielbericht (Grenze ${MATCHPLAN.K}): ${o.gestrichen.map(x => esc(x.s.name)).join(', ')}.`);
    return modul('Aufstellung durchrechnen', `${ergebnis}
      ${zusagenFuer(g) ? `<div class="hinweis" style="margin-bottom:8px">${ico('haken', 1)}<span>Zu- und Absagen aus SpielerPlus übernommen, Stand ${datumKurz(zusagenFuer(g).stand)}. Umschalten geht weiter von Hand.</span></div>` : ''}
      <div class="listenkopf"><span class="meta">${verf} von ${t.liste.length} verfügbar</span><button class="textaktion" data-aktion="alleVerf">Alle verfügbar</button></div>
      <div class="zeilen">${sortiert.map(zeile).join('')}</div>`,
      { eyebrow: 'Aufstellung', id: 'optimierer', fuss: `Zeile antippen schaltet: an heißt dabei. Die Zahl rechts sagt, wie viele Prozentpunkte Siegchance ungefähr an ihr hängen. Mehr Spielerinnen bringen nur begrenzt mehr, weil sieben auf dem Feld stehen. Torhüterinnen zählen über ihre Paradenquote aus der eigenen Erfassung (ab ${GOALKEEPER.MIN_SHOTS} Würfen aufs Tor), vorher neutral. Abwehrarbeit erfassen die Spielberichte nicht, eine niedrige Zahl heißt nicht, dass jemand wenig bringt. ${warn.join(' ')}` });
  }

  // ================= Spiele =================
  function seiteSpiele() {
    let liste = ui.spieleTeam === 'fokus' ? spiele.filter(g => g.heim === fokus || g.gast === fokus) : spiele;
    if (ui.spieleStatus === 'offen') liste = liste.filter(g => g.offen);
    if (ui.spieleStatus === 'gespielt') liste = liste.filter(g => !g.offen);
    const segT = `<div class="seg">${[['fokus', kurz(fokus)], ['alle', 'Alle Teams']].map(([k, l]) => `<button data-ui="spieleTeam" data-wert="${k}" class="${ui.spieleTeam === k ? 'an' : ''}">${esc(l)}</button>`).join('')}</div>`;
    const segS = `<div class="seg">${[['alle', 'Alle'], ['offen', 'Offen'], ['gespielt', 'Gespielt']].map(([k, l]) => `<button data-ui="spieleStatus" data-wert="${k}" class="${ui.spieleStatus === k ? 'an' : ''}">${l}</button>`).join('')}</div>`;
    let html;
    if (ui.spieleTeam === 'fokus') {
      // chronologisch, Spieltag als Etikett
      const nxt = liste.find(g => g.offen);
      html = `<div class="zeilen">${liste.map(g => `${g === nxt ? '<div class="spieltag micro" data-naechste>Als Nächstes</div>' : ''}${spielZeile(g, { ohneMarke: true })}`).join('')}</div>`;
    } else if (ui.spieleStatus === 'offen') {
      // offene Spiele aller Teams: nach Datum, Monat als Etikett, Spiele ohne Termin am Ende
      const MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
      const gruppe = g => g.terminOffen ? 'Termin noch offen' : `${MONAT[g.datum.getUTCMonth()]} ${g.datum.getUTCFullYear()}`;
      const sortiert = liste.filter(g => !g.terminOffen).sort((a, b) => a.datum - b.datum || a.runde - b.runde)
        .concat(liste.filter(g => g.terminOffen).sort((a, b) => a.runde - b.runde || a.datum - b.datum));
      const gruppen = [...new Set(sortiert.map(gruppe))];
      html = gruppen.map((k, i) => `<div class="spieltag micro"${i === 0 ? ' data-naechste' : ''}>${k}</div><div class="zeilen">${sortiert.filter(g => gruppe(g) === k).map(g => spielZeile(g)).join('')}</div>`).join('');
    } else {
      const runden = [...new Set(liste.map(g => g.runde))].sort((a, b) => a - b);
      const naechsteRunde = (offen[0] || {}).runde;
      html = runden.map(r => `<div class="spieltag micro"${r === naechsteRunde ? ' data-naechste' : ''}>Spieltag ${r}</div><div class="zeilen">${liste.filter(g => g.runde === r).map(g => spielZeile(g)).join('')}</div>`).join('');
    }
    return `${seitenkopf('Spiele', `${esc(ligaName)} · ${gewertet.length} gespielt, ${offen.length} offen`)}${hinweisFokus()}${segT}${segS}
      ${modul('', html || `<div class="leer">${ico('kalender')}<b>Keine Spiele</b></div>`, { fuss: 'Prozent: Siegchance des eigenen Teams, bei fremden Spielen die Chance des Heimteams. Spiel antippen für Details, Halle und Route.' })}`;
  }

  // ================= Tabelle =================
  function seiteTabelle() {
    const seg = `<div class="seg">${[['tabelle', 'Tabelle'], ['verlauf', 'Verlauf'], ['saison', 'Saisonende']].map(([k, l]) => `<button data-ui="tabelleAnsicht" data-wert="${k}" class="${ui.tabelleAnsicht === k ? 'an' : ''}">${l}</button>`).join('')}</div>`;
    let inhalt = '';
    const tabHinweis = AEND && fokus === UNSER && AEND.platzJetzt !== AEND.platzVorher ? `<div class="hinweis aend-hinweis">${aendIco()}<span>${esc(AEND.neu.map(ergebnisSatz).join('; '))}. ${esc(platzSatz(AEND))}<span class="cap" style="display:block">Aktualisiert am ${aendSeit()}</span></span></div>` : '';
    if (ui.tabelleAnsicht === 'tabelle') inhalt = tabHinweis + modul('', tabelleHtml(tabelle), { fuss: `${offAktuell ? 'Tabelle laut handball.net.' : 'Aus den Ergebnissen berechnet, weil die Tabelle bei handball.net noch nicht alle Spiele enthält.'}${Object.keys(URTEIL_HAND).length ? ' Wertung am grünen Tisch von Hand ergänzt (daten/urteile.js).' : ''} Team antippen für Details.${urteile.length ? ` ${urteile.length} Spiel${urteile.length > 1 ? 'e' : ''} am grünen Tisch gewertet.` : ''}` });
    if (ui.tabelleAnsicht === 'verlauf') inhalt = modul('Platz je Spieltag', tabellenVerlauf(), { fuss: 'Linie antippen für Details zum Team.' });
    if (ui.tabelleAnsicht === 'saison') {
      const nFest = Object.keys(fest).length;
      const sim = nFest ? simuliereSaison(modell, gewertet, offen, teamIds, 5000, fest, bonus) : simBasis;
      const top3 = (s, id) => s.plaetze[id][0] + s.plaetze[id][1] + s.plaetze[id][2];
      const dl = (a, b) => { const d = Math.round((a - b) * 100); return nFest && d ? ` <span class="delta ${d > 0 ? 'plus' : 'minus'}">${d > 0 ? '+' : MINUS}${Math.abs(d)}</span>` : ''; };
      const stufe = v => v < .01 ? null : v < .05 ? 1 : v < .15 ? 2 : v < .30 ? 3 : v < .50 ? 4 : v < .75 ? 5 : 6;
      const zelle = v => { const s = stufe(v); return s ? `<td class="z" style="background:var(--seq-${s});color:${s >= 5 ? `var(--seq-${s}-text)` : 'var(--text-1)'}">${Math.round(v * 100)}</td>` : '<td class="z"></td>'; };
      const reihe = teamIds.slice().sort((a, b) => sim.punkte[b] - sim.punkte[a]);
      const heat = `<div class="scroll-hinweis"><div class="scrollx"><table class="tab heat"><thead><tr><th class="l">Team</th><th>Punkte</th>${teamIds.map((_, i) => `<th style="text-align:center;padding:0">${i + 1}.</th>`).join('')}</tr></thead><tbody>
        ${reihe.map(id => `<tr class="klick${id === fokus ? ' f' : ''}" data-team="${id}"><td class="l tw"><span class="team">${logo(id)}<span>${esc(kurz(id))}</span></span></td><td>${dez(sim.punkte[id])}</td>${sim.plaetze[id].map(zelle).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      const runden = [...new Set(offen.map(g => g.runde))].sort((a, b) => a - b);
      const wi = runden.map(r => `<div class="spieltag micro">Spieltag ${r}</div>` + offen.filter(g => g.runde === r).map(g => {
        const p = prognose(modell, g.heim, g.gast), rr = drei(p.pHeim, p.pRemis, p.pGast), sv = sicht(g);
        return `<div class="sz" style="grid-template-columns:minmax(0,1fr) auto;${sv.dabei ? 'box-shadow:inset 3px 0 0 var(--accent)' : ''}"><span class="wer"><b><span>${esc(kurz(g.heim))} gegen ${esc(kurz(g.gast))}</span></b><span class="cap">${g.terminOffen ? 'Termin offen' : tagKurz(g.datum)} · Heim ${rr[0]} % · Remis ${rr[1]} % · Gast ${rr[2]} %</span></span>
          <span class="mini-seg">${['H', 'U', 'G'].map(k => `<button data-fest="${g.id}" data-wert="${k}" class="${fest[g.id] === k ? 'an' : ''}" aria-label="${k === 'H' ? 'Heimsieg' : k === 'U' ? 'Unentschieden' : 'Gastsieg'} festlegen">${k}</button>`).join('')}</span></div>`;
      }).join('')).join('');
      inhalt = `<div class="kacheln">${kachel(`Platz 1 · ${esc(kurz(fokus))}`, `${Math.round(sim.plaetze[fokus][0] * 100)}<span class="pz">%</span>`, `erwartet ${dez(sim.punkte[fokus])} Punkte`, dl(sim.plaetze[fokus][0], simBasis.plaetze[fokus][0]))}${kachel('Unter die ersten 3', `${Math.round(top3(sim, fokus) * 100)}<span class="pz">%</span>`, nFest ? `${nFest} Ergebnis${nFest > 1 ? 'se' : ''} festgelegt` : 'ohne Festlegungen', dl(top3(sim, fokus), top3(simBasis, fokus)))}</div>
        ${modul('Wo landet wer am Ende?', heat, { eyebrow: '5.000 durchgespielte Saisons', fuss: 'Prozent je Endplatz. Je dunkler, desto wahrscheinlicher. Zur Seite wischen für alle Plätze.' })}
        ${modul('Was wäre wenn?', `<div class="listenkopf" style="padding:0"><span class="meta">${nFest ? `${nFest} Ergebnis${nFest > 1 ? 'se' : ''} festgelegt` : 'Lege Ergebnisse fest (H Heimsieg, U Remis, G Gastsieg), die Saison rechnet sofort neu.'}</span>${nFest ? '<button class="textaktion" data-aktion="festWeg">Zurücksetzen</button>' : `<button class="textaktion" data-aktion="fokusSiegt">${esc(kurz(fokus))} gewinnt alles</button>`}</div><div class="zeilen">${wi}</div>`, { id: 'wasWaere' })}`;
    }
    return `${seitenkopf('Tabelle', `${esc(ligaName)} · nach ${maxRunde} Spieltagen`)}${hinweisFokus()}${seg}${inhalt}`;
  }

  // ================= Durchspielen (Labor) =================
  function laborStandard(g) {
    labor.dabei = ueblicheBesetzung(B, [g.heim, g.gast]); labor.form = { f: 0, g: 0 }; labor.neutral = false;
    // Eigenes Team: Zu- und Absagen aus SpielerPlus (daten/zusagen.js) und „immer raus“ übernehmen
    if ((g.heim === UNSER || g.gast === UNSER) && B.teams[UNSER]) {
      const z = zusagenFuer(g);
      B.teams[UNSER].liste.forEach(s => { if (z) labor.dabei[s.id] = z.dabei.includes(s.id); if (immerRaus.includes(s.id)) labor.dabei[s.id] = false; });
    }
  }
  function laborRechne(g, ohne) {
    const s = sicht(g), fHeim = s.dabei ? s.heim : true;
    const dab = ohne ? Object.assign({}, labor.dabei, { [ohne]: false }) : labor.dabei;
    let eh = besetzungsEffekt(B.teams[g.heim], dab, labor.eigene) + (fHeim ? labor.form.f : labor.form.g);
    const eg = besetzungsEffekt(B.teams[g.gast], dab, labor.eigene) + (fHeim ? labor.form.g : labor.form.f);
    if (labor.neutral) eh -= modell.heim;
    return prognoseMitBesetzung(modell, g.heim, g.gast, eh, eg);
  }
  function seiteLabor() {
    if (!offen.length) return seitenkopf('Durchspielen') + modul('', `<div class="leer">${ico('labor')}<b>Keine offenen Spiele</b></div>`);
    if (!labor.spiel || !spielNach[labor.spiel] || !spielNach[labor.spiel].offen) { const n = naechstes(fokus) || offen[0]; labor.spiel = n.id; laborStandard(n); }
    const g = spielNach[labor.spiel], s = sicht(g);
    const reihen = offen.filter(o => o.heim === fokus || o.gast === fokus).concat(offen.filter(o => o.heim !== fokus && o.gast !== fokus)).slice(0, 24);
    const chips = `<div class="chipreihe">${reihen.map(o => `<button class="chip${o.id === g.id ? ' an' : ''}" data-labor="${o.id}">${esc(kurz(o.heim))} · ${esc(kurz(o.gast))} · ${o.terminOffen ? 'offen' : tagKurz(o.datum)}</button>`).join('')}</div>`;
    const seiten = [g.heim, g.gast];
    const h2h = gewertet.filter(x => (x.heim === g.heim && x.gast === g.gast) || (x.heim === g.gast && x.gast === g.heim));
    return `${seitenkopf('Durchspielen', 'Wer spielt, wer nicht, wie ist die Tagesform')}${hinweisFokus()}${chips}
      <div class="modul labor-leiste" id="laborErgebnis"></div>
      <div class="zwei-sp">${seiten.map(tid => kaderModul(g, tid)).join('')}</div>
      ${modul('Tagesform und Halle', `${regler('formF', s.dabei ? kurz(fokus) : kurz(g.heim), labor.form.f)}${regler('formG', s.dabei ? kurz(s.gegner) : kurz(g.gast), labor.form.g)}
        <label class="sz label" style="padding:6px 0;grid-template-columns:44px minmax(0,1fr)"><input type="checkbox" role="switch" class="schalter" id="neutral" ${labor.neutral ? 'checked' : ''}><span class="meta" style="color:var(--text-1)">Neutrale Halle, ohne Heimvorteil von ${dez(modell.heim)} Toren</span></label>`, { fuss: 'Tagesform: besser oder schlechter als sonst, in Toren.' })}
      ${modul('So könnte es ausgehen', '<div id="laborVerteilung"></div>', { fuss: 'Wahrscheinlichkeit je Tordifferenz. Balken: mit deinen Einstellungen. Gestrichelt: ohne Kaderinfo.' })}
      ${TRAINERIN ? modul('An wem hängt am meisten?', '<div id="laborWichtig"></div>', { eyebrow: 'Einfluss', fuss: 'Um so viele Prozentpunkte sinkt die Siegchance, wenn nur diese eine Spielerin zusätzlich nicht dabei ist.' }) : ''}
      ${modul('Direktvergleich', h2h.length ? `<div class="zeilen">${h2h.map(x => spielZeile(x)).join('')}</div>` : '<p class="meta" style="margin:0">Die beiden Teams haben in dieser Saison noch nicht gegeneinander gespielt.</p>')}`;
  }
  function regler(id, name, wert) {
    const pos = (wert + 4) / 8 * 100;
    return `<div class="regler"><label for="${id}">${esc(name)}</label><input type="range" id="${id}" min="-4" max="4" step="0.5" value="${wert}" style="--f0:${Math.min(50, pos)}%;--f1:${Math.max(50, pos)}%" aria-valuetext="${vz(wert)} Tore"><output id="${id}W" class="${wert ? '' : 'null'}">${wert ? vz(wert) : '0'}</output></div>`;
  }
  function kaderModul(g, tid) {
    const t = B.teams[tid];
    if (!t) return modul(esc(kurz(tid)), '<p class="meta" style="margin:0">Für dieses Team liegen noch keine Spielberichte vor.</p>');
    const an = t.liste.filter(s => labor.dabei[s.id]).length;
    return modul(`${logo(tid, 24)} ${esc(kurz(tid))}`, `<div class="listenkopf" style="padding:0 0 4px"><span class="meta">${an} von ${t.liste.length} dabei${tid === UNSER && zusagenFuer(g) ? ` · Zusagen aus SpielerPlus, Stand ${datumKurz(zusagenFuer(g).stand)}` : ''}</span></div>
      <div class="zeilen">${t.liste.slice().sort((a, b) => a.nummer - b.nummer).map(s => {
        const dab = !!labor.dabei[s.id], eig = labor.eigene[s.id], w = eig != null ? eig : s.einfluss;
        const tagText = s.torwart ? 'Torhüterin' : !ueblichDabei(s) ? (belegt(s, labor.eigene) ? 'selten dabei' : 'noch keine Tore erfasst') : '';
        const rechts = TRAINERIN ? `<button type="button" class="wirk" data-einfluss="${esc(s.id)}" title="Eigene Einschätzung">${vz(w)}<small>Tore</small></button>` : `<span class="wirk"><small>${s.torwart ? (s.tw && s.tw.onTarget ? `${pct(s.tw.rate)} gehalten` : 'Torhüterin') : `${dez(s.toreProSpiel)} Tore/Sp.`}</small></span>`;
        return `<label class="sz label mitbild${dab ? '' : ' aus'}" data-zeile="${esc(s.id)}"><input type="checkbox" role="switch" class="schalter" data-dabei="${esc(s.id)}" ${dab ? 'checked' : ''} aria-label="${esc(s.name)} spielt mit">
          <span class="nr">#${s.nummer}</span>${ava(s, 28)}<span class="wer"><b><span>${esc(s.name)}</span>${tagText ? etikett(tagText, tagText !== 'Torhüterin') : ''}</b><span class="cap"><span class="nur-mobil">#${s.nummer} · ${tagText && tagText !== 'Torhüterin' ? tagText + ' · ' : ''}</span>${mitPos(s)}${s.anz} von ${t.spiele.length} Spielen${s.smVers ? ` · 7m ${s.sm}/${s.smVers}` : ''}</span></span>
          ${rechts}
          ${TRAINERIN && labor.offen === s.id ? `<div class="regelzeile">${reglerEigen(s.id, w)}</div>` : ''}</label>`;
      }).join('')}</div>`, { fuss: TRAINERIN ? 'Zahl rechts: Torwirkung, also so viele Tore Unterschied macht sie im Schnitt. Antippen, um sie selbst einzuschätzen. Torhüterinnen bekommen sie aus der Paradenquote der eigenen Erfassung, vorher 0.' : 'Zeile antippen: dabei oder nicht dabei. Die Chancen oben rechnen sofort neu.' });
  }
  function reglerEigen(pid, w) {
    const pos = (w + 2) / 10 * 100;
    return `<div class="regler"><label class="t2">Eigene Einschätzung</label><input type="range" data-eigen="${esc(pid)}" min="-2" max="8" step="0.5" value="${w}" style="--f0:${Math.min(20, pos)}%;--f1:${Math.max(20, pos)}%"><output>${vz(w)}</output></div>`;
  }
  function laborErgebnis() {
    const g = spielNach[labor.spiel]; if (!g || !$('#laborErgebnis')) return;
    const basis = prognose(modell, g.heim, g.gast), p = laborRechne(g);
    const rb = drei(basis.pHeim, basis.pRemis, basis.pGast), rp = drei(p.pHeim, p.pRemis, p.pGast);
    const s = sicht(g);
    const d = i => { const x = rp[i] - rb[i]; if (!x) return ''; const gut = !s.dabei || i === 1 ? null : ((i === 0) === s.heim) === (x > 0); return `<span class="d ${gut == null ? 't2' : gut ? 'plus' : 'minus'}">${x > 0 ? '+' : MINUS}${Math.abs(x)}</span>`; };
    const lab = [`Sieg ${esc(kurz(g.heim))}`, 'Remis', `Sieg ${esc(kurz(g.gast))}`];
    const farbe = i => !s.dabei || i === 1 ? '' : ((i === 0) === s.heim ? 'plus' : 'minus');
    $('#laborErgebnis').innerHTML = `<div class="ergebnis3">${rp.map((v, i) => `<div><div class="w ${farbe(i)}">${v}<span class="pz">%</span>${d(i)}</div><div class="lab">${lab[i]}</div></div>`).join('')}</div>
      ${streifenHG(p, g, true)}<div class="cap t2" style="text-align:center;margin-top:8px">Ohne Kaderinfo ${rb.join(' / ')} % · ${erwartet(p, g)}</div>`;
    $('#laborVerteilung').innerHTML = verteilungSvg(p, basis, g);
    if (!TRAINERIN || !$('#laborWichtig')) return;
    $('#laborWichtig').innerHTML = `<div class="zwei-sp" style="margin:0">${[g.heim, g.gast].map(tid => {
      const t = B.teams[tid]; if (!t) return '<div></div>';
      const sv = q => (g.heim === tid ? q.pHeim : q.pGast), b0 = sv(p);
      const l = t.liste.filter(x => labor.dabei[x.id]).map(x => ({ x, d: sv(laborRechne(g, x.id)) - b0 })).sort((a, b) => a.d - b.d).slice(0, 5);
      const mx = Math.max(.01, ...l.map(z => -z.d));
      return `<div><div class="cap" style="font-weight:600;margin-bottom:6px;display:flex;gap:8px;align-items:center">${logo(tid)} ${esc(kurz(tid))}</div>${l.map(z => `<div class="bl"><span class="nm"><span>${esc(z.x.name)}</span></span><span class="spur"><i class="${tid === fokus ? 'f' : ''}" style="left:0;width:${Math.max(0, -z.d) / mx * 100}%"></i></span><span class="w">${vzGanz(z.d * 100)}${NB}%</span></div>`).join('')}</div>`;
    }).join('')}</div>`;
  }

  // ================= Spielerinnen =================
  const SORT = { tore: ['Tore', s => s.tore], tps: ['pro Spiel', s => s.toreProSpiel], sm: ['7-Meter', s => s.smVers ? s.sm / s.smVers + s.smVers / 1000 : -1], tw: ['Paraden', s => s.tw && s.tw.onTarget ? s.tw.rate + s.tw.onTarget / 10000 : -1] };
  if (TRAINERIN) SORT.einfluss = ['Torwirkung', s => s.einfluss];
  // Trainerinnen des eigenen Teams aus den Spielberichten (staff mit Rolle TRAINER/TRAINERASSITENT), ohne
  // Spielerinnen, die nur mal als Offizielle eingetragen waren.
  const TRAINERINNEN = (() => {
    const m = {}, spielt = new Set((B.teams[UNSER] ? B.teams[UNSER].liste : []).map(s => s.id));
    Object.values(DETAILS).forEach(d => {
      const L = d && d.l && d.l.data; if (!L) return;
      ['local', 'visitor'].forEach(k => {
        const t = L[k]; if (!t || !t.team || Number(t.team.id) !== Number(UNSER)) return;
        (t.staff || []).forEach(p => {
          if (!p.player || spielt.has(p.player.id)) return;
          const e = m[p.player.id] = m[p.player.id] || { id: p.player.id, name: `${p.player.first_name} ${p.player.last_name}`.trim(), team: UNSER, spiele: 0, rollen: {} };
          e.spiele += 1; const r0 = (p.role && p.role.name) || ''; e.rollen[r0] = (e.rollen[r0] || 0) + 1;
        });
      });
    });
    return Object.values(m).map(e => {
      const r0 = Object.entries(e.rollen).sort((a, b) => b[1] - a[1])[0][0];
      return Object.assign(e, { rolle: /ASSI/i.test(r0) ? 'Co-Trainerin' : 'Trainerin' });
    }).sort((a, b) => (a.rolle === 'Trainerin' ? 0 : 1) - (b.rolle === 'Trainerin' ? 0 : 1) || b.spiele - a.spiele);
  })();
  function trainerinnenModul() {
    if (!TRAINERINNEN.length || String(ui.spTeam) !== String(UNSER)) return '';
    return modul('Trainerinnen', `<div class="zeilen">${TRAINERINNEN.map(e => `<div class="spiel" style="grid-template-columns:40px minmax(0,1fr) auto;min-height:56px;cursor:default">${avatar(e.id, e.name, e.team, 40)}<span class="paar"><div style="height:auto"><span style="font-weight:500">${esc(e.name)}</span></div><div style="height:auto"><span class="cap t2">${e.rolle} · auf dem Spielberichtsbogen in ${e.spiele} Spiel${e.spiele === 1 ? '' : 'en'}</span></div></span><span></span></div>`).join('')}</div>`,
      { eyebrow: kurz(UNSER), fuss: 'Aus den Spielberichten von handball.net (Offizielle des Teams).' });
  }
  function seiteSpielerinnen() {
    if (!SORT[ui.spSort]) ui.spSort = 'tore';
    // Eigenes Team zuerst und als eigener Knopf, alle anderen Teams im Auswahlfeld daneben
    const eigen = String(ui.spTeam) === String(UNSER);
    const chips = `<div class="team-filter"><button class="chip${eigen ? ' an' : ''}" data-ui="spTeam" data-wert="${UNSER}">${logo(UNSER, 16)}${esc(kurz(UNSER))}</button>
      <select class="gk-select${eigen ? '' : ' an'}" id="spTeamWahl" aria-label="Anderes Team wählen">
        <option value="" ${eigen ? 'selected' : ''} disabled>Andere Teams …</option>
        <option value="alle" ${ui.spTeam === 'alle' ? 'selected' : ''}>Alle Teams</option>
        ${tabelle.filter(z => z.id !== UNSER).map(z => `<option value="${z.id}" ${String(ui.spTeam) === String(z.id) ? 'selected' : ''}>${esc(kurz(z.id))}</option>`).join('')}
      </select></div>`;
    const seg = `<div class="seg">${Object.entries(SORT).map(([k, [l]]) => `<button data-ui="spSort" data-wert="${k}" class="${ui.spSort === k ? 'an' : ''}">${l}</button>`).join('')}</div>`;
    const abh = teamIds.filter(id => B.teams[id]).sort((a, b) => B.teams[b].top1 - B.teams[a].top1);
    return `${seitenkopf('Spielerinnen', `${alleSp.length} Spielerinnen aus ${Object.keys(B.teams).length} Teams`)}
      <input class="chip" style="width:100%;height:44px;border-radius:var(--r-m);padding:0 14px;margin-bottom:12px;font-size:16px" id="spSuche" type="search" placeholder="Name suchen" value="${esc(ui.spSuche)}" autocomplete="off">
      ${chips}${seg}<div id="spListe"></div>${trainerinnenModul()}
      ${modul('Wie sehr hängt jedes Team an seiner besten Werferin?', abh.map(id => { const t = B.teams[id];
        return `<button class="bl" data-team="${id}"><span class="nm">${logo(id)}<span>${esc(kurz(id))}</span></span><span class="spur"><i class="${id === fokus ? 'f' : ''}" style="left:0;width:${Math.min(100, t.top1 * 100 / .5)}%"></i></span><span class="w">${pct(t.top1)}</span></button>`; }).join(''),
        { fuss: 'Anteil der besten Werferin an allen Toren des Teams.' })}`;
  }
  function spListe() {
    const q = ui.spSuche.trim().toLowerCase(), f = SORT[ui.spSort][1];
    const liste = alleSp.filter(s => (ui.spTeam === 'alle' || String(s.team) === String(ui.spTeam)) && (!q || s.name.toLowerCase().includes(q))).sort((a, b) => f(b) - f(a));
    const wert = s => ui.spSort === 'einfluss' ? vz(s.einfluss) : ui.spSort === 'tore' ? s.tore : ui.spSort === 'tps' ? dez(s.toreProSpiel) : ui.spSort === 'tw' ? (s.tw && s.tw.onTarget ? pct(s.tw.rate) : '') : (s.smVers ? `${s.sm}/${s.smVers}` : '');
    const zeile2 = s => s.tw ? `Torhüterin · ${s.tw.saves} von ${s.tw.onTarget} gehalten` : s.torwart ? `Torhüterin · ${s.anz} Spiel${s.anz > 1 ? 'e' : ''}` : `${s.tore} Tore in ${s.anz} Spiel${s.anz > 1 ? 'en' : ''}`;
    const el = $('#spListe'); if (!el) return;
    el.innerHTML = liste.length ? modul('', `<div class="zeilen">${liste.slice(0, 120).map((s, i) => `<button class="spiel${s.team === fokus ? ' fokus' : ''}${istRaus(s) ? ' raus' : ''}" style="grid-template-columns:24px 40px minmax(0,1fr) auto;min-height:56px" data-spielerin="${esc(s.id)}">
        <span class="cap t3" style="text-align:right">${i + 1}</span>${ava(s, 40)}<span class="paar"><div style="height:auto"><span style="font-weight:500">${esc(s.name)}</span></div><div style="height:auto;gap:6px">${logo(s.team, 16)}<span class="cap t2">#${s.nummer} · ${istRaus(s) ? `${esc(rausGrund(s))} · ` : ''}${mitPos(s)}${esc(kurz(s.team))} · ${zeile2(s)}</span></div></span>
        <span style="font-weight:600;font-size:17px">${wert(s)}</span></button>`).join('')}</div>`) :
      modul('', `<div class="leer">${ico('trikot')}<b>Keine Spielerin gefunden</b><p>Keine Treffer für „${esc(ui.spSuche)}“.</p><button class="textaktion" data-aktion="filterWeg" style="margin:0">Filter zurücksetzen</button></div>`);
  }

  // ================= Torhüterin erfassen (Preact, app/tracker.js) =================
  // Läuft gerade eine Erfassung? Der Tracker speichert den Entwurf unter hbprog.erfassung (tracker.js).
  function erfassungLaeuft() {
    try { const d = JSON.parse(localStorage.getItem('hbprog.erfassung')); return d && d.matchId ? d : null; } catch (e) { return null; }
  }
  const tageBisSpiel = g => g && !g.terminOffen ? tageBis(g.datum) : null;
  // Auffällige Karte zum Erfassen am Spieltag, für Start und Matchplan. Nur fürs eigene Team, denn erfasst wird von der eigenen Bank.
  function erfassungKarte(g) {
    if (fokus !== UNSER) return '';
    const lauf = erfassungLaeuft();
    const tw = TW.teams[fokus], n = tw ? tw.matches : 0;
    const t = tageBisSpiel(g);
    const wann = lauf ? 'Erfassung läuft' : t === 0 ? 'Heute ist Spieltag' : t === 1 ? 'Morgen ist Spieltag' : g ? `Am Spieltag${g.terminOffen ? '' : ` · ${tagLang(g.datum)}`}` : 'Am Spieltag';
    const geg = g ? `${g.heim === fokus ? 'gegen' : 'bei'} ${esc(kurz(g.heim === fokus ? g.gast : g.heim))}` : '';
    const titel = lauf ? 'Weiter erfassen, wo du aufgehört hast' : `Torhüterin erfassen${geg ? ` ${geg}` : ''}`;
    const text = lauf ? 'Die angefangene Erfassung ist auf diesem Gerät gespeichert. Am Ende als Datei teilen, damit sie in die App einfließt.'
      : 'Auf der Bank jeden Wurf aufs eigene Tor antippen: Zone, gehalten oder Tor. Daraus entstehen Paradenquote, 7-Meter-Werte und die Torhüterinnen-Empfehlung im Matchplan.';
    return `<section class="erfassen-karte nicht-druck${lauf || t === 0 ? ' heute' : ''}">
      <span class="erfassen-ico" aria-hidden="true">${ico('tor')}</span>
      <div class="erfassen-txt"><span class="micro">${wann}${lauf ? '<span class="punkt" aria-hidden="true"></span>' : ''}</span><h2 class="titel">${titel}</h2><p>${text}</p>
        <p class="cap">${n ? `Bisher ${n} Spiel${n === 1 ? '' : 'e'} erfasst.` : 'Noch kein Spiel erfasst. Jede Erfassung macht die Torhüterinnen-Werte genauer.'}</p></div>
      <button class="btn prim" data-bereich="erfassung">${ico('tor', 1)} ${lauf ? 'Fortsetzen' : 'Erfassung starten'}</button>
    </section>`;
  }
  // Kontext für den Tracker: nur das, was er braucht; englische Schlüssel, weil tracker.js auf Englisch ist.
  function erfassungKontext() {
    const kd = kaderVon(fokus), t = B.teams[fokus];
    const label = g => `${g.terminOffen ? 'Termin offen' : tagLang(g.datum)} · ${g.heim === fokus ? 'gegen' : 'bei'} ${kurz(g.heim === fokus ? g.gast : g.heim)}${g.gewertet ? ` (${g.heim === fokus ? stand(g.toreHeim, g.toreGast) : stand(g.toreGast, g.toreHeim)})` : ''}`;
    const eintrag = g => ({ id: g.id, label: label(g), opponentId: g.heim === fokus ? g.gast : g.heim, isHome: g.heim === fokus, date: g.datum.toISOString().slice(0, 10) });
    const meine = spiele.filter(g => g.heim === fokus || g.gast === fokus);
    return {
      teamId: fokus, shortName: kurz, longName: lang,
      matches: meine.filter(g => g.offen).map(eintrag).concat(meine.filter(g => g.gewertet).slice(-2).reverse().map(eintrag)),
      roster: t ? t.liste.map(s => ({ id: s.id, name: s.name, number: s.nummer, pinned: !!kd.pins[s.id] || !!s.torwart })) : [],
    };
  }
  function seiteErfassung() {
    return `${seitenkopf('Torhüterin erfassen', `${esc(kurz(fokus))} · Würfe aufs eigene Tor live von der Bank`)}${hinweisFokus()}<div id="erfassung-wurzel"></div>`;
  }

  // ================= Teams =================
  const TM = [
    ['name', 'Team', id => kurz(id)], ['staerke', 'Teamstärke', id => staerke(modell, id)], ['att', 'Tore mehr', id => modell.att[id] || 0], ['def', 'Gegentore weniger', id => modell.def[id] || 0],
    ['hz1', '1. Hälfte', id => muster[id].n ? muster[id].hz1 / muster[id].n : 0], ['hz2', '2. Hälfte', id => muster[id].n ? muster[id].hz2 / muster[id].n : 0],
    ['schluss', 'Letzte 10 Min.', id => muster[id].n ? muster[id].schluss / muster[id].n : 0],
    ['smq', '7m-Quote', id => K[id].smQuote == null ? -1 : K[id].smQuote], ['zwei', 'Zeitstr./Sp.', id => K[id].zweiProSpiel], ['top1', 'Beste Werferin', id => B.teams[id] ? B.teams[id].top1 : 0],
  ];
  function seiteTeams() {
    const sp = TM.find(c => c[0] === ui.tmSort);
    const liste = teamIds.slice().sort((a, b) => { const x = sp[2](a), y = sp[2](b); const c = typeof x === 'string' ? x.localeCompare(y, 'de') : x - y; return ui.tmAb ? -c : c; });
    const mx = Math.max(1, ...teamIds.map(id => Math.abs(staerke(modell, id))));
    const balken = rang.map(id => { const s = staerke(modell, id), w = Math.abs(s) / mx * 50;
      return `<button class="bl" data-team="${id}"><span class="nm">${logo(id)}<span style="${id === fokus ? 'font-weight:600' : ''}">${esc(kurz(id))}</span></span><span class="spur"><span class="null"></span><i class="${id === fokus ? 'f' : ''}" style="left:${s >= 0 ? 50 : 50 - w}%;width:${w}%"></i></span><span class="w">${vz(s)}</span></button>`; }).join('');
    const tab = `<div class="scroll-hinweis"><div class="scrollx"><table class="tab"><thead><tr>${TM.map(c => `<th class="sort${c[0] === 'name' ? ' l' : ''}${ui.tmSort === c[0] ? ' an' : ''}" data-tmsort="${c[0]}">${c[1]}${ui.tmSort === c[0] ? (ui.tmAb ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead><tbody>
      ${liste.map(id => { const m = muster[id], k = K[id], t = B.teams[id];
        return `<tr class="klick${id === fokus ? ' f' : ''}" data-team="${id}"><td class="l tw"><span class="team">${logo(id)}<span>${esc(kurz(id))}</span></span></td><td style="font-weight:700">${vz(staerke(modell, id))}</td><td>${vz(modell.att[id] || 0)}</td><td>${vz(modell.def[id] || 0)}</td>
        <td>${m.n ? vz(m.hz1 / m.n) : ''}</td><td>${m.n ? vz(m.hz2 / m.n) : ''}</td><td>${m.n ? vz(m.schluss / m.n) : ''}</td><td>${k.smQuote == null ? '' : pct(k.smQuote)}</td><td>${k.spiele ? dez(k.zweiProSpiel) : ''}</td><td>${t ? pct(t.top1) : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
    return `${seitenkopf('Teams', 'Stärke und Profile im Vergleich')}
      ${modul('Teamstärke in Toren', balken, { fuss: '+0,3 heißt: im Schnitt 0,3 Tore besser als ein Durchschnittsteam auf neutralem Platz.' })}
      ${modul('Vergleich', tab, { fuss: 'Tore mehr geworfen und Gegentore weniger kassiert als der Ligaschnitt. Hälften und letzte 10 Minuten: durchschnittliche Tordifferenz in diesem Abschnitt. Spaltenkopf sortiert, zur Seite wischen für alle Spalten.' })}`;
  }

  // ================= Methodik =================
  function seiteMethodik() {
    let treffer = 0, summe = 0, brier = 0;
    gewertet.forEach(g => {
      const p = vorher[g.id], real = g.toreHeim > g.toreGast ? 0 : g.toreHeim === g.toreGast ? 1 : 2, arr = [p.pHeim, p.pRemis, p.pGast];
      if (arr.indexOf(Math.max(...arr)) === real) treffer++;
      summe += arr[real]; brier += arr.reduce((s, q, i) => s + (q - (i === real ? 1 : 0)) ** 2, 0);
    });
    const n = gewertet.length || 1;
    const GLOSSAR = [
      ['Siegchance', 'Wie wahrscheinlich ein Sieg laut den bisherigen Ergebnissen ist. Remis und Niederlage ergänzen sie auf 100 %.'],
      ['Prozentpunkte', 'Unterschied zwischen zwei Prozentwerten. Von 42 % auf 27 % sind 15 Prozentpunkte.'],
      ['Teamstärke', 'So viele Tore ist ein Team im Schnitt besser oder schlechter als ein Durchschnittsteam der Liga, auf neutralem Platz.'],
      ['Spielbericht', 'Spiel mit Aufstellung, Torschützinnen und Liveticker auf handball.net.'],
      ['Torwirkung', 'So viele Tore Unterschied macht eine Spielerin im Schnitt, wenn sie spielt. Torhüterinnen und Abwehrarbeit fehlen darin.'],
      ['Am grünen Tisch', 'Spiel, das per Urteil gewertet wurde.'],
      ['Paradenquote', 'Anteil der Würfe aufs Tor, die die Torhüterin hält. Kommt aus der eigenen Erfassung von der Bank, nicht von handball.net.'],
    ];
    return `${seitenkopf(wortmarke(32), 'So rechnet die App und wie gut sie bisher lag')}
      ${bildDa.keyvisual ? `<div style="border-radius:var(--r-xl);overflow:hidden;margin-bottom:var(--gap);background:var(--tafel)"><img src="assets/keyvisual-1600x900.png" alt="" style="display:block;width:100%;height:auto"></div>` : ''}
      <div class="kacheln vier">${kachel('Favorit gewann', `${treffer} von ${gewertet.length}`, 'gemessen vor dem Anpfiff')}${kachel('Chance fürs echte Ergebnis', `${Math.round(summe / n * 100)}<span class="pz">%</span>`, 'im Schnitt')}${kachel('Treffsicherheit', dez(brier / n, 2), '0 wäre perfekt, 0,67 wäre Raten')}${kachel('Heimvorteil', `${vz(modell.heim)}`, 'Tore in dieser Liga')}</div>
      ${modul('Teamstärke und Siegchance', `<div class="fliess"><p>Aus allen Ergebnissen schätzt ${APP} für jedes Team, wie viele Tore es mehr wirft und weniger kassiert als der Schnitt, dazu den Heimvorteil. Am Saisonanfang zieht die Rechnung alle Teams Richtung Durchschnitt und wird mit jedem Ergebnis mutiger.</p><p>Daraus ergibt sich für jedes Spiel eine erwartete Tordifferenz. Weil Handball streut, wird sie als Glockenkurve behandelt: Die Flächen links, in der Mitte und rechts sind Niederlage, Remis und Sieg. Die Zahlen oben sind ehrlich gemessen, jedes Spiel nur mit dem, was vor dem Anpfiff bekannt war.</p></div>`)}
      ${modul('Matchplan', `<div class="fliess"><p>Der Matchplan zeigt nur, was die Spielberichte belegen: wer unverzichtbar ist, wen es lohnt anzufragen, die 7-Meter-Reihenfolge nach Quote, in welcher Hälfte wer trifft, Zeitstrafen, Spielphasen und die wichtigsten Gegnerinnen. Die Aufstellungstipps verteilen den Kader nach den von Hand gepflegten Positionen und der Torwirkung; Einsatzzeiten und Abwehrarbeit kennen die Spielberichte nicht, deshalb sind es Vorschläge. Torhüterinnen erkennt die App nur, wenn sie von Hand eingetragen sind. Jede Karte sagt, aus wie vielen Spielen sie stammt.</p></div>`)}
      ${modul('Begriffe', GLOSSAR.map(([k, v]) => `<div class="satz"><b>${k}</b><div class="t2">${v}</div></div>`).join(''))}
      ${modul('Grenzen', `<div class="fliess"><p><b>Torhüterinnen müssen von Hand eingetragen werden.</b> In den Spielberichten von handball.net sind sie nicht gekennzeichnet, Paraden gibt es dort gar nicht. Wer im Tor steht, ist deshalb von Hand hinterlegt (Torhüterinnen-Liste und Positionen im Profil, im Matchplan zusätzlich per Stecknadel). Paraden kommen nur aus der eigenen Erfassung von der Bank (Bereich „Torhüterin erfassen“)${TW.records ? `, bisher ${TW.records} Spiel${TW.records === 1 ? '' : 'e'}` : ', bisher kein Spiel'}. Ab ${GOALKEEPER.MIN_SHOTS} erfassten Würfen aufs Tor ersetzt die Paradenquote die generische Torwirkung einer Torhüterin. Verletzungen, Trainingsstand und die Vorsaison kennt die Rechnung nicht. Bei drei bis vier Spielen je Team sind alle Werte Richtwerte.</p></div>`)}
      ${modul('Absender', `<div class="meta">${esc(ABSENDER)}<br>${esc(datenstand)}. ${gewertet.length} gewertete Spiele, ${Object.keys(DETAILS).length} Spielberichte, ${TW.records} Torhüterinnen-Erfassung${TW.records === 1 ? '' : 'en'}, ${offen.length} offene Spiele.</div>`)}`;
  }

  // ================= Detail-Sheets =================
  function spielDetail(id) {
    const g = spielNach[id]; if (!g) return;
    const v = B.verlaeufe[id], d = DETAILS[id];
    const W = Math.min(448, window.innerWidth) - 2 * 16 - 2;
    let html = `<div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;text-align:center;align-items:center;margin:4px 0 16px">
      <button data-team="${g.heim}" style="border:0;background:none;color:inherit">${logo(g.heim, 48)}<div style="font-weight:600;margin-top:8px">${esc(kurz(g.heim))}</div><div class="cap t2">Heim</div></button>
      <div>${g.gewertet ? `<div style="font:700 40px/40px var(--font-display);letter-spacing:-.03em">${stand(g.toreHeim, g.toreGast)}</div>${v ? `<div class="meta">Halbzeit ${stand(v.halbzeit.heim, v.halbzeit.gast)}</div>` : ''}` : `<div class="meta">${g.terminOffen ? 'Termin offen' : `${tagLang(g.datum)}<br>${zeit(g.datum)} Uhr`}</div>`}</div>
      <button data-team="${g.gast}" style="border:0;background:none;color:inherit">${logo(g.gast, 48)}<div style="font-weight:600;margin-top:8px">${esc(kurz(g.gast))}</div><div class="cap t2">Gast</div></button></div>`;
    if (g.halle) html += `<div class="hinweis" style="margin-bottom:16px">${ico('ort')}<span>${esc(normalisiere(g.halle))}${g.adresse ? `<br><span class="t2">${esc(adresseSchoen(g.adresse))}</span>` : ''}</span>${routeLink(g) ? `<span style="margin-left:auto">${routeLink(g)}</span>` : ''}</div>`;
    if ((g.gewertet || g.offen) && (g.heim === UNSER || g.gast === UNSER)) html += `<div class="micro" style="margin-bottom:8px">${g.gewertet ? 'Ergebnis-Bild' : 'Matchday-Bild'}</div>${ergebnisBildHtml(g)}${g.gewertet ? `<div style="margin:-8px 0 20px">${berichtHtml(g)}</div>` : ''}`;
    if (g.gewertet) {
      html += `<div class="micro">Chance vor dem Spiel</div>${dreiHG(vorher[g.id], g)}${streifenHG(vorher[g.id], g, true)}`;
      if (v && v.tore.length) html += `<div class="micro" style="margin:20px 0 4px">Spielverlauf</div>${spielverlaufSvg(g, v, W)}`;
      if (d && d.l && d.l.data) {
        const spalte = (seite, tid) => {
          const ps = (d.l.data[seite].players || []).filter(p => !p.is_staff).sort((a, b) => b.goals - a.goals || a.number - b.number);
          return `<div class="micro" style="margin:20px 0 4px;display:flex;gap:8px;align-items:center">${logo(tid, 16)} ${esc(kurz(tid))}</div><table class="tab"><thead><tr><th>#</th><th class="l">Spielerin</th><th>Tore</th><th>7m</th><th>Zeitstr.</th></tr></thead><tbody>
            ${ps.map(p => `<tr class="klick" data-spielerin="${esc(p.player.id)}"><td class="t3">${p.number}</td><td class="l" style="max-width:190px"><span style="display:flex;gap:8px;align-items:center;min-width:0">${avatar(p.player.id, p.player.first_name + ' ' + p.player.last_name, tid, 24)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.player.first_name + ' ' + p.player.last_name)}</span></span></td><td style="font-weight:600">${p.goals || ''}</td><td class="t2">${p.seven_meter_attempts ? p.seven_meter_goals + '/' + p.seven_meter_attempts : ''}</td><td class="t2">${p.two_minutes || ''}</td></tr>`).join('')}</tbody></table>`;
        };
        html += spalte('local', g.heim) + spalte('visitor', g.gast);
      } else html += `<div class="leer">${ico('info')}<b>Kein Spielbericht</b><p>Für dieses Spiel gibt es keinen Spielbericht. Ergebnis und Chance stehen oben.</p></div>`;
    } else if (g.urteil) {
      if (URTEIL_HAND[g.id] && vorher[g.id]) html += `<div class="micro">Chance vor dem Spiel</div>${dreiHG(vorher[g.id], g)}${streifenHG(vorher[g.id], g, true)}`;
      html += abg(g) ? `<p class="meta">${esc(URTEIL_HAND[g.id].notiz || 'Spiel abgesagt')}. Bei handball.net steht es als beendet, aber ohne Ergebnis und ohne Punkte. Sobald der Verband es wertet, übernimmt Anwurf die Wertung.</p>` : `<p class="meta">${URTEIL_HAND[g.id] ? `${esc(URTEIL_HAND[g.id].notiz)}. ${offAktuell ? 'Gewertet laut handball.net.' : `Die Wertung (${URTEIL_HAND[g.id].heim}:${URTEIL_HAND[g.id].gast} Punkte) ist von Hand eingetragen, bis handball.net sie in der Tabelle führt.`}` : 'Dieses Spiel wurde am grünen Tisch gewertet. handball.net zeigt dazu kein Ergebnis.'}</p>`;
    } else {
      const p = prognose(modell, g.heim, g.gast), s = sicht(g);
      html += `${dreiHG(p, g)}${streifenHG(p, g, true)}<div class="cap t2" style="text-align:center;margin-top:8px">${erwartet(p, g)}</div>
        <div class="kacheln" style="margin-top:20px">${[g.heim, g.gast].map(tid => kachel(esc(kurz(tid)), `${platz(tid)}.`, `Teamstärke ${vz(staerke(modell, tid))} Tore · zuletzt ${spieleVon(tid).slice(-3).reverse().map(x => ergebnisAus(x, tid)).join(' ') || 'noch nichts'}`)).join('')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${s.dabei ? '<button class="btn prim" data-bereich="matchplan">Matchplan</button>' : ''}<button class="btn${s.dabei ? '' : ' prim'}" data-labor="${g.id}" style="${s.dabei ? '' : 'grid-column:1/-1'}">Durchspielen</button></div>`;
    }
    oeffneSheet(`${g.gewertet ? 'Ergebnis' : abg(g) ? 'Abgesagt' : g.urteil ? 'Wertung' : 'Vorschau'} · Spieltag ${g.runde}`, html);
    ergebnisBildZeigen();
  }

  function teamDetail(id) {
    const z = tabelle.find(x => x.id === id) || { pkt: 0, tp: 0, tm: 0, sp: 0 };
    const nx = naechstes(id), letzte = spieleVon(id).slice(-5).reverse();
    oeffneSheet(`${esc(kurz(id))}`, `<div style="display:flex;gap:12px;align-items:center;margin-bottom:16px">${logo(id, 48)}<div><div style="font-weight:600">${esc(lang(id))}</div><div class="meta">Platz ${platz(id)} · ${z.pkt} Punkte · ${stand(z.tp, z.tm)} Tore</div></div></div>
      <div class="kacheln">${kachel('Teamstärke', vz(staerke(modell, id)), 'Tore gegenüber dem Schnitt')}${kachel('Platz 1 am Ende', `${Math.round(simBasis.plaetze[id][0] * 100)}<span class="pz">%</span>`, `unter die ersten 3: ${pct(simBasis.plaetze[id][0] + simBasis.plaetze[id][1] + simBasis.plaetze[id][2])}`)}</div>
      ${letzte.length ? `<div class="micro" style="margin:4px 0 8px">Zuletzt, neuestes zuerst</div><div class="formreihe" style="margin-bottom:16px">${letzte.map(g => `<button data-spiel="${g.id}">${formSun(g, id, true)}<span>${esc(kurz(g.heim === id ? g.gast : g.heim).split(' ')[0])}</span><span class="t3">${g.heim === id ? stand(g.toreHeim, g.toreGast) : stand(g.toreGast, g.toreHeim)}</span></button>`).join('')}</div>` : ''}
      ${nx ? `<div class="micro" style="margin-bottom:4px">Nächstes Spiel</div><div class="zeilen" style="margin:0 -16px 16px">${spielZeile(nx, { ohneMarke: true })}</div>` : ''}
      <div style="display:grid;gap:8px">${id !== fokus ? `<button class="btn" data-fokus="${id}">Aus Sicht von ${esc(kurz(id))} ansehen</button>` : ''}<button class="btn" data-kader="${id}">Kader ansehen</button></div>`);
  }

  function spielerinDetail(pid) {
    const s = spNach[pid]; if (!s) return;
    const t = B.teams[s.team];
    const zeilen = t.spiele.map(mid => spielNach[mid]).sort((a, b) => b.datum - a.datum).map(g => {
      const dabei = s.spiele.includes(g.id);
      let tore = '';
      if (dabei && DETAILS[g.id]) { const seite = g.heim === s.team ? 'local' : 'visitor'; const p = DETAILS[g.id].l.data[seite].players.find(x => x.player.id === pid); tore = p ? p.goals : ''; }
      const geg = g.heim === s.team ? g.gast : g.heim;
      return `<tr class="klick" data-spiel="${g.id}" style="${dabei ? '' : 'opacity:.5'}"><td class="l t2">${tagKurz(g.datum)}</td><td class="l" style="max-width:150px;overflow:hidden;text-overflow:ellipsis">${g.heim === s.team ? 'gegen' : 'bei'} ${esc(kurz(geg))}</td><td>${formSun(g, s.team)}</td><td style="font-weight:600">${dabei ? `${tore} Tore` : '<span class="cap t3">nicht dabei</span>'}</td></tr>`;
    }).join('');
    const hz = (K[s.team].torHz[s.name] || [0, 0]);
    oeffneSheet(`#${s.nummer} ${esc(s.name)}`, `<div class="meta" style="display:flex;gap:16px;align-items:center;margin-bottom:16px">${ava(s, 72)}<span style="display:grid;gap:8px"><span style="display:flex;gap:8px;align-items:center">${logo(s.team)} ${esc(lang(s.team))}</span>${positionen(s).length ? `<span class="profiltags">${positionen(s).map((x, i) => i === 0 ? `<span class="etikett lieb" title="Lieblingsposition">${ico('stern', 1)}${POS[x]}</span>` : etikett(POS[x], true)).join('')}</span>` : ''}</span></div>
      ${istRaus(s) ? `<div class="hinweis">${ico('info')}<span>${esc(rausGrund(s))}. Im Matchplan und auf dem Kabinenblatt taucht sie nicht auf.</span></div>` : ''}
      ${profil(s) && profil(s).satz ? `<p class="profilsatz">${esc(profil(s).satz)}</p>` : ''}
      ${aemter(s).length ? `<div class="aemter"><span class="micro">Ämter im Team</span><div class="profiltags">${aemter(s).map(a => etikett(esc(a))).join('')}</div></div>` : ''}
      ${s.tw ? `<div class="kacheln">${kachel('Paradenquote', s.tw.rate == null ? '–' : `${Math.round(s.tw.rate * 100)}<span class="pz">%</span>`, `${s.tw.saves} von ${s.tw.onTarget} Würfen aufs Tor`)}${kachel('7-Meter gehalten', s.tw.sevenMeter.onTarget ? `${s.tw.sevenMeter.saves} von ${s.tw.sevenMeter.onTarget}` : 'keine', s.tw.sevenMeter.onTarget ? pct(s.tw.sevenMeter.rate) + ' Quote' : 'noch kein Siebenmeter erfasst')}${kachel('Erfasste Spiele', `${s.tw.matches}`, `${s.tw.minutes} Minuten im Tor`)}${TRAINERIN ? kachel('Torwirkung', vz(s.einfluss), s.tw.reliable ? 'aus der Paradenquote' : `Paradenquote zählt ab ${GOALKEEPER.MIN_SHOTS} Würfen`) : kachel('Vorbei', `${s.tw.misses}`, 'Würfe neben das Tor')}</div>
      ${modul('Gehalten je Zone', goalZoneSvg(s.tw.zones, 320), { eyebrow: 'Aus Sicht der Werferin', fuss: 'Gehalten von Würfen aufs Tor je Zone, dunkler heißt mehr Gegentore. Aus der eigenen Erfassung von der Bank.' })}` : `${s.torwart ? `<div class="hinweis">${ico('tor')}<span>Torhüterin. Paraden gibt es erst, wenn ein Spiel von der Bank erfasst wurde.</span></div>` : ''}
      <div class="kacheln">${kachel('Tore pro Spiel', dez(s.toreProSpiel), `${s.tore} Tore in ${s.anz} von ${t.spiele.length} Spielen`)}${kachel('Anteil an den Teamtoren', `${Math.round(s.anteil * 100)}<span class="pz">%</span>`, `erste Hälfte ${hz[0]}, zweite ${hz[1]}`)}${kachel('7-Meter', s.smVers ? `${s.sm} von ${s.smVers}` : 'keine', s.smVers ? pct(s.sm / s.smVers) + ' Quote' : 'noch keine Würfe')}${TRAINERIN ? kachel('Torwirkung', vz(s.einfluss), 'Tore Unterschied, wenn sie spielt') : kachel('Zeitstrafen', `${s.zwei}`, `in ${s.anz} Spiel${s.anz > 1 ? 'en' : ''}`)}</div>
      ${TRAINERIN ? `<div class="fussnote" style="margin-top:0">Tore mehr als eine Ersatzspielerin: ${vz(s.torbeitrag)}. ${s.mitOhne == null ? 'Noch kein Spiel ohne sie.' : !s.gewichtMitOhne ? `So lief es mit und ohne sie: ${vz(s.mitOhne)} Tore, zählt erst ab zwei Spielen mit und zwei ohne sie.` : `So lief es mit und ohne sie: ${vz(s.mitOhne)} Tore.`}</div>` : ''}
`}
      <div class="micro" style="margin:20px 0 4px">Spiele, neuestes zuerst</div><table class="tab"><tbody>${zeilen}</tbody></table>`);
  }

  function teamWechsler() {
    oeffneSheet('Team wählen', tabelle.map(z => `<button class="listezeile" data-fokus="${z.id}"><span class="platz">${platz(z.id)}</span>${logo(z.id, 28)}<span class="nm">${esc(kurz(z.id))} ${z.id === UNSER ? etikett('eigenes Team') : ''}</span>${z.id === fokus ? ico('haken', 1) : ''}</button>`).join('') + `<p class="cap t2" style="margin:12px 0 0">Beim nächsten Öffnen zeigt ${APP} wieder ${esc(kurz(UNSER))}.</p>`);
  }
  function mehrSheet() {
    oeffneSheet('Mehr', `<button class="btn prim erfassen-knopf" data-bereich="erfassung" style="width:100%;margin-bottom:12px">${ico('tor', 1)}<span>${erfassungLaeuft() ? 'Erfassung läuft · fortsetzen' : 'Torhüterin erfassen'}</span></button>` + BEREICHE.slice(4).filter(b => b.id !== 'erfassung').map(b => `<button class="listezeile" data-bereich="${b.id}">${ico(b.ico)}<span class="nm">${b.name}</span>${bereich === b.id ? ico('haken', 1) : ico('chevr', 1).replace('class="ico k"', 'class="ico k t3"')}</button>`).join(''));
  }

  // ================= Bilder vorhanden? =================
  const bildDa = { keyvisual: false };
  (function () { const i = new Image(); i.onload = () => { bildDa.keyvisual = true; if (bereich === 'heute' || bereich === 'methodik') zeichne(); }; i.src = 'assets/keyvisual-1600x900.png'; })();

  // ================= Zeichnen =================
  let letzteBreite = 0;
  function zeichne(scrollOben) {
    const seiten = { heute: seiteHeute, matchplan: seiteMatchplan, spiele: seiteSpiele, tabelle: seiteTabelle, labor: seiteLabor, spielerinnen: seiteSpielerinnen, teams: seiteTeams, methodik: seiteMethodik, erfassung: seiteErfassung, social: seiteSocial, podcast: seitePodcast, training: seiteTraining };
    if (!seiten[bereich]) bereich = 'heute';
    if (window.trackerUnmount) trackerUnmount(); // Preact-Baum sauber abbauen, bevor der Inhalt ersetzt wird
    gerüst();
    $('#inhalt').innerHTML = seiten[bereich]();
    if (bereich === 'erfassung' && window.trackerMount) trackerMount($('#erfassung-wurzel'), erfassungKontext());
    document.title = `${(BEREICHE.find(b => b.id === bereich) || {}).name} · ${APP}`;
    if (bereich === 'labor') laborErgebnis();
    if (bereich === 'spielerinnen') spListe();
    if (bereich === 'social') ergebnisBildZeigen();
    if (bereich === 'heute') karussellStart(); else { clearInterval(karussellUhr); karussellUhr = null; }
    letzteBreite = window.innerWidth;
    if (scrollOben) {
      window.scrollTo(0, 0);
      if (bereich === 'spiele') { const el = document.querySelector('[data-naechste]'); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); } }
    }
  }
  function wechsle(b) { bereich = b; merk.set('bereich', b); if (bereichAusHash() && bereichAusHash() !== b) history.replaceState(null, '', location.pathname + location.search); schliesseSheet(); zeichne(true); }
  function setzeFokus(id) { fokus = id; labor.spiel = null; schliesseSheet(); zeichne(true); }

  // Aufgeklappte Bild-Karte: jetzt erst das Bild erzeugen
  // Am Computer bleiben die Karten offen
  document.addEventListener('click', e => { const sm = e.target.closest && e.target.closest('details.ebild-karte > summary'); if (sm && window.innerWidth >= 600) e.preventDefault(); }, true);
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.ebild-karte') && e.target.open) ergebnisBildZeigen(); }, true);

  // ================= Ereignisse =================
  document.addEventListener('click', e => {
    if (e.target.matches('input')) return;
    const el = e.target.closest('[data-aktion],[data-bereich],[data-fokus],[data-team],[data-kader],[data-spiel],[data-spielerin],[data-labor],[data-ui],[data-fest],[data-tmsort],[data-einfluss],[data-pin],[data-wert],[data-karussell]');
    if (!el) return;
    const ds = el.dataset;
    if (ds.wert && !el.closest('.pkt') && !ds.ui && !ds.fest && el.tagName !== 'BUTTON') {
      const z = el.closest('.modul, .sinhalt'); const wz = z && z.querySelector('[data-wertzeile]'); if (wz) wz.textContent = ds.wert; return;
    }
    if (ds.pin) { e.preventDefault(); const kd = kaderVon(UNSER === fokus ? fokus : fokus); kd.pins[ds.pin] = !kd.pins[ds.pin]; merk.set('kader', kader); const y = window.scrollY; zeichne(); window.scrollTo(0, y); return; }
    if (ds.karussell) { karussellPause = Date.now() + 8000; return karussellSchritt(Number(ds.karussell)); }
    if (ds.einfluss) { e.preventDefault(); labor.offen = labor.offen === ds.einfluss ? null : ds.einfluss; const y = window.scrollY; zeichne(); window.scrollTo(0, y); return; }
    if (ds.aktion) {
      const a = ds.aktion;
      if (a === 'zu') return schliesseSheet();
      if (a === 'team') return teamWechsler();
      if (a === 'mehr') return mehrSheet();
      if (a === 'vibe') return vibeUmschalten();
      if (a === 'bildFormat') { bildFormat = el.dataset.format; $$('[data-aktion="bildFormat"]').forEach(b => b.classList.toggle('an', b.dataset.format === bildFormat)); $$('.ebild-vorschau').forEach(v => { v.className = `ebild-vorschau f-${bildFormat}`; v.innerHTML = '<span class="cap t2">Bild wird erstellt …</span>'; }); return ergebnisBildZeigen(); }
      if (a === 'songTeilen') return songTeilen(SONGS[Number(el.dataset.song) || 0]);
      if (a === 'berichtKopieren') { const t = spielberichtText(spielNach[el.dataset.spielId]); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { el.textContent = 'Kopiert ✓'; setTimeout(() => { el.textContent = 'Text kopieren'; }, 2000); }, () => {}); return; }
      if (a === 'bildTeilen') return bildTeilen(bildObj(el.dataset.spielId), el);
      if (a === 'bildSpeichern') return bildSpeichern(bildObj(el.dataset.spielId), el);
      if (a === 'folgeTeilen' || a === 'folgeLink') return folgeAktion(a, el);
      if (a === 'sponsorKopieren') { if (navigator.clipboard) navigator.clipboard.writeText(sponsorText()).then(() => { el.textContent = 'Kopiert ✓'; setTimeout(() => { el.textContent = 'Text kopieren'; }, 2000); }, () => {}); return; }
      if (a === 'whatsapp') return whatsappSheet();
      if (a === 'waKopieren') { const t = whatsappText(); const ok = () => { el.textContent = 'Kopiert'; }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, () => {}); return; }
      if (a === 'kabine') { document.body.classList.add('druck-kabine'); window.print(); return; }
      if (a === 'teilen') { navigator.share({ title: `${APP}: Matchplan`, url: location.href.split('#')[0] }).catch(() => {}); return; }
      if (a === 'introWeg') { merk.set('intro', true); return zeichne(); }
      if (a === 'alleInsights') return oeffneSheet('Auffälligkeiten', auffaelligkeiten(fokus).map(x => `<div class="satz">${x}</div>`).join(''));
      if (a === 'alleSpiele') { ui.spieleTeam = 'alle'; return wechsle('spiele'); }
      if (a === 'filterWeg') { ui.spSuche = ''; ui.spTeam = UNSER; return zeichne(); }
      if (a === 'festWeg') { fest = {}; merk.set('fest', fest); return zeichne(); }
      if (a === 'fokusSiegt') { offen.forEach(o => { if (o.heim === fokus) fest[o.id] = 'H'; if (o.gast === fokus) fest[o.id] = 'G'; }); merk.set('fest', fest); return zeichne(); }
      if (a === 'alleVerf') { kaderVon(fokus).verf = {}; merk.set('kader', kader); return zeichne(); }
      if (a === 'laborUeblich') { laborStandard(spielNach[labor.spiel]); return zeichne(); }
      return;
    }
    if (ds.bereich) return wechsle(ds.bereich);
    if (ds.fokus) return setzeFokus(Number(ds.fokus));
    if (ds.team) return teamDetail(Number(ds.team));
    if (ds.kader) { ui.spTeam = ds.kader; ui.spSuche = ''; return wechsle('spielerinnen'); }
    if (ds.labor) { const g = spielNach[ds.labor]; labor.spiel = g.id; laborStandard(g); labor.offen = null; if (bereich !== 'labor') return wechsle('labor'); return zeichne(); }
    if (el.closest('.pkt')) { const p = el.closest('.pkt'); const z = p.closest('.modul'); const wz = z && z.querySelector('[data-wertzeile]'); if (wz && wz.textContent !== p.dataset.wert) { wz.textContent = p.dataset.wert; return; } return spielDetail(Number(p.dataset.spiel)); }
    if (ds.spiel) return spielDetail(Number(ds.spiel));
    if (ds.spielerin) return spielerinDetail(ds.spielerin);
    if (ds.ui) {
      const k = ds.ui; ui[k] = ds.wert;
      if (k === 'spTeam') { const y = window.scrollY; zeichne(); window.scrollTo(0, y); return; }
      if (k === 'spSort') { $$(`[data-ui="${k}"]`).forEach(b => b.classList.toggle('an', b.dataset.wert === ds.wert)); return spListe(); }
      return zeichne(k === 'spieleTeam');
    }
    if (ds.fest) { if (fest[ds.fest] === ds.wert) delete fest[ds.fest]; else fest[ds.fest] = ds.wert; merk.set('fest', fest); const y = window.scrollY; zeichne(); window.scrollTo(0, y); return; }
    if (ds.tmsort) { if (ui.tmSort === ds.tmsort) ui.tmAb = !ui.tmAb; else { ui.tmSort = ds.tmsort; ui.tmAb = ds.tmsort !== 'name'; } return zeichne(); }
  });
  document.addEventListener('change', e => {
    const t = e.target, y = window.scrollY;
    if (t.dataset.verf) { const kd = kaderVon(fokus); if (t.checked) delete kd.verf[t.dataset.verf]; else kd.verf[t.dataset.verf] = false; merk.set('kader', kader); zeichne(); window.scrollTo(0, y); return; }
    if (t.dataset.dabei) { labor.dabei[t.dataset.dabei] = t.checked; t.closest('.sz').classList.toggle('aus', !t.checked); const m = t.closest('.modul'); const kopf = m.querySelector('.listenkopf .meta'); if (kopf) { const alle = m.querySelectorAll('[data-dabei]'); kopf.textContent = `${[...alle].filter(x => x.checked).length} von ${alle.length} dabei`; } return laborErgebnis(); }
    if (t.id === 'neutral') { labor.neutral = t.checked; return laborErgebnis(); }
    if (t.id === 'spTeamWahl') { ui.spTeam = t.value === 'alle' ? 'alle' : Number(t.value); return zeichne(); }
    if (t.dataset.eigen) { merk.set('eigene', labor.eigene); return; }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'formF' || t.id === 'formG') {
      const v = Number(t.value); labor.form[t.id === 'formF' ? 'f' : 'g'] = v;
      const pos = (v + 4) / 8 * 100; t.style.setProperty('--f0', Math.min(50, pos) + '%'); t.style.setProperty('--f1', Math.max(50, pos) + '%');
      const o = $('#' + t.id + 'W'); o.textContent = v ? vz(v) : '0'; o.classList.toggle('null', !v);
      return laborErgebnis();
    }
    if (t.dataset.eigen) {
      const v = Number(t.value); labor.eigene[t.dataset.eigen] = v;
      const pos = (v + 2) / 10 * 100; t.style.setProperty('--f0', Math.min(20, pos) + '%'); t.style.setProperty('--f1', Math.max(20, pos) + '%');
      t.parentNode.querySelector('output').textContent = vz(v);
      const btn = t.closest('.sz').querySelector('.wirk'); if (btn) btn.innerHTML = `${vz(v)}<small>Tore</small>`;
      return laborErgebnis();
    }
    if (t.id === 'spSuche') { ui.spSuche = t.value; return spListe(); }
    if (t.id === 'vibeLeiste') { const a = song(); a.currentTime = Number(t.value); const j = $('#vibeJetzt'); if (j) j.textContent = mmss(t.value); return; }
  });
  window.addEventListener('hashchange', () => { if (bereichAusHash()) { bereich = bereichAusHash(); merk.set('bereich', bereich); } schliesseSheet(); zeichne(); });
  if (/^#whatsapp$/i.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search); if (fokus !== UNSER) { fokus = UNSER; } wechsle('matchplan'); whatsappSheet(); }
  window.addEventListener('afterprint', () => document.body.classList.remove('druck-kabine'));
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key >= '1' && e.key <= '9' && !e.metaKey && !e.ctrlKey && BEREICHE[Number(e.key) - 1]) wechsle(BEREICHE[Number(e.key) - 1].id);
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(window.innerWidth - letzteBreite) > 40) { const y = window.scrollY; zeichne(); window.scrollTo(0, y); } }, 180); });

  // Service Worker für die Halle ohne Empfang. Liegt im Wurzelverzeichnis, weil der Geltungsbereich auf das Verzeichnis
  // der Datei begrenzt ist und app/ die Daten aus ../daten/ lädt. Scheitert die Registrierung, läuft die App wie bisher.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try { navigator.serviceWorker.register('../sw.js').catch(() => {}); } catch (e) {}
  }

  zeichne(true);
})();
