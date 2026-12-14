// Training planner without AI: builds a session from a small exercise library.
// Used by the "Training" area in app.js (window.trainingPlan). UI copy is German, code is English.
// Each exercise: kind (warmup|strength|coordination|throwing|tactics|game|cooldown), goals it serves,
// minimum players, minutes, and German text the team can read out directly.
(function () {
  const EX = [
    // warmup
    { id: 'jog', kind: 'warmup', goals: [], min: 2, mins: 5, title: 'Einlaufen', text: 'Locker in der Halle laufen, dazu Armkreisen, Hopserlauf, Seitgalopp, Anfersen, Kniehebelauf. Zum Schluss zwei kurze Steigerungen.', cue: ['Lockeres Tempo, man kann sich noch unterhalten'] },
    { id: 'tag', kind: 'warmup', goals: ['spass', 'rueckzug'], min: 6, mins: 10, title: 'Ball-Fangen', text: 'Zwei Fängerinnen mit Leibchen. Wer den Ball in der Hand hat, darf nicht gefangen werden. Der Ball muss ständig gepasst werden. Wer gefangen ist, wird Fängerin.', cue: ['Schnell passen, Blick hoch', 'Nach 2 Minuten neue Fängerinnen'] },
    { id: 'tenball', kind: 'warmup', goals: ['spass', 'tempo'], min: 8, mins: 10, title: 'Zehnerball', text: 'Zwei gemischte Teams. Zehn Pässe in Folge ohne Ballverlust geben einen Punkt. Kein Prellen, maximal drei Schritte.', cue: ['Freilaufen, Anbieten', 'Herren und Damen gemischt'] },
    { id: 'basket', kind: 'warmup', goals: ['spass', 'tempo', 'rueckzug'], min: 6, mins: 15, title: 'Handball-Basketball', text: 'Zwei gemischte Teams spielen auf die Basketballkörbe, Ball wird mit der Hand gepasst, Korb zählt zwei, Brett einen Punkt.', cue: ['Nach Ballverlust sofort zurück', 'Alle müssen einmal den Ball gehabt haben'], need: 'Basketballkörbe' },
    // strength (body weight)
    { id: 'circle', kind: 'strength', goals: ['kraft', 'ausdauer'], min: 2, mins: 10, title: 'Hybrid-Kreis', text: 'Matten im Kreis, an jeder eine Übung: Burpees, Ausfallschritte, Wall-Ball ohne Ball (Kniebeuge mit Strecksprung), Plank, Bärengang, Mountain Climber. 40 Sekunden Übung, 20 Sekunden Wechsel.', cue: ['Sauber vor schnell', 'Ansage zwischendurch: alle mit A im Nachnamen eine Runde um die Matten'], need: 'Matten' },
    { id: 'tabata', kind: 'strength', goals: ['kraft', 'ausdauer'], min: 2, mins: 8, title: 'Tabata', text: 'Vier Übungen je zweimal: 20 Sekunden Vollgas, 10 Sekunden Pause. Kniebeuge-Sprünge, Liegestütze, Skater-Sprünge, Russian Twist.', cue: ['Durchziehen, auch wenn es brennt'] },
    // coordination
    { id: 'backrun', kind: 'coordination', goals: ['rueckzug', 'koordination'], min: 2, mins: 10, title: 'Rückwärts-Umschalten', text: 'Alle an der Grundlinie. Auf Signal vorwärts bis zur Mittellinie sprinten, umdrehen, rückwärts zurück in die eigene Hälfte, dabei Blick zur Mitte. Varianten: auf Zuruf seitlich, auf Klatschen umdrehen.', cue: ['Brust zum Gegner, nie mit dem Rücken', 'Kurze schnelle Schritte'] },
    { id: 'ladder', kind: 'coordination', goals: ['koordination'], min: 2, mins: 10, title: 'Koordinationsleiter', text: 'Zwei Leitern parallel: Skipping, Ein-zwei-Kontakte, seitlich, Hopserlauf. Am Ende jeweils einen Pass auf die Torhüterin.', cue: ['Füße schnell, Oberkörper ruhig'], need: 'Koordinationsleiter' },
    // throwing / technique
    { id: 'shoot', kind: 'throwing', goals: ['torwurf', 'torhueterin'], min: 3, mins: 10, title: 'Einwerfen', text: 'Torhüterinnen einwerfen: erst halbhoch, dann flach, dann hoch, jeweils rechts und links. Danach Würfe aus dem Rückraum mit Anlauf.', cue: ['Erst die Torhüterin warm werfen, dann scharf'] },
    { id: 'seven', kind: 'throwing', goals: ['siebenmeter', 'torhueterin'], min: 3, mins: 10, title: 'Siebenmeter unter Druck', text: 'Jede wirft drei Siebenmeter. Vorher 10 Sekunden Sprint oder Burpees, damit der Puls hoch ist wie im Spiel. Wer trifft, sucht sich die nächste Schützin aus.', cue: ['Ecke vorher festlegen, nicht umentscheiden', 'Torhüterinnen notieren, wohin geworfen wird'] },
    { id: 'wing', kind: 'throwing', goals: ['aussen', 'torwurf'], min: 4, mins: 10, title: 'Außenwürfe', text: 'Pass von der Rückraum-Mitte nach außen, Außenspielerin springt ein und wirft. Beide Seiten im Wechsel.', cue: ['Winkel öffnen, weit ins Feld springen'] },
    { id: 'pivot', kind: 'throwing', goals: ['kreis'], min: 4, mins: 10, title: 'Kreisanspiel', text: 'Rückraum spielt gegen eine passive Abwehrspielerin an den Kreis. Kreisläuferin sperrt, löst sich und schließt ab.', cue: ['Sperre mit dem Rücken zum Tor', 'Anspiel in den Lauf'] },
    // tactics
    { id: 'retreat', kind: 'tactics', goals: ['rueckzug', 'tempo'], min: 8, mins: 15, title: 'Rückzug nach Gegentor', text: 'Angriff 4 gegen 4 auf ein Tor. Nach Torwurf oder Ballverlust startet das andere Team sofort den Gegenstoß, die Angreiferinnen laufen zurück und stoßen in die Abwehr. Punkt für die Abwehr, wenn sie vor der Gegnerin an der Neun-Meter-Linie ist.', cue: ['Erst sprinten, dann umdrehen', 'Nächste Gegnerin ansagen'] },
    { id: 'fastbreak', kind: 'tactics', goals: ['tempo'], min: 6, mins: 15, title: 'Erste und zweite Welle', text: 'Torhüterin hält oder fängt, langer Pass auf die startende Außenspielerin (erste Welle). Die Rückraumspielerinnen kommen nach (zweite Welle) und schließen 3 gegen 2 ab.', cue: ['Außen sofort los, nicht warten', 'Torhüterin: Blick nach vorne'] },
    { id: 'd60', kind: 'tactics', goals: ['abwehr60'], min: 8, mins: 15, title: 'Abwehr 6:0', text: 'Sechs Abwehrspielerinnen auf der Linie gegen fünf oder sechs Angreiferinnen. Heraustreten auf die Ballführende, die Nachbarinnen sichern ab. Erst langsam mit Ansage, dann frei.', cue: ['Heraus, zurück, immer kommunizieren', 'Arme oben'] },
    { id: 'd51', kind: 'tactics', goals: ['abwehr51'], min: 8, mins: 15, title: 'Abwehr 5:1', text: 'Vorgezogene Spielerin stört die Rückraum-Mitte, fünf sichern auf der Linie. Angriff spielt über die Halben.', cue: ['Vorne aggressiv, hinten kompakt'] },
    { id: 'd321', kind: 'tactics', goals: ['abwehr321'], min: 8, mins: 15, title: 'Abwehr 3:2:1', text: 'Drei auf der Linie, zwei Halbe, eine Spitze. Ziel: Pässe abfangen, Gegenstoß einleiten.', cue: ['Antizipieren, Passwege zu'] },
    { id: 'shorthand', kind: 'tactics', goals: ['unterzahl'], min: 9, mins: 15, title: 'Unterzahl gegen Überzahl', text: 'Fünf in der Abwehr gegen sechs im Angriff, zwei Minuten am Stück, dann Wechsel. Abwehr verschiebt eng, Angriff sucht die freie Spielerin.', cue: ['In Unterzahl Zeit gewinnen, nicht hektisch'] },
    // games
    { id: 'game', kind: 'game', goals: ['spass', 'rueckzug', 'tempo', 'abwehr60', 'abwehr51', 'abwehr321', 'unterzahl', 'kreis', 'aussen', 'torwurf'], min: 8, mins: 15, title: 'Spiel', text: 'Gemischte Teams, freies Spiel. Sonderregel passend zum Ziel: Tor nach Gegenstoß zählt doppelt, Gegentor ohne Rückzug kostet einen Punkt.', cue: ['Damen und Herren gemischt', 'Spaß haben'] },
    { id: 'game3', kind: 'game', goals: ['spass'], min: 12, mins: 15, title: 'Drei Teams', text: 'Drei Teams mit je fünf, ein Team pausiert. Wer ein Tor kassiert, geht raus, das wartende Team kommt rein.', cue: ['Schnell wechseln, keine Pausen'] },
    // cool down
    { id: 'stretch', kind: 'cooldown', goals: [], min: 1, mins: 5, title: 'Auslaufen und Dehnen', text: 'Zwei Runden locker laufen, dann Waden, Oberschenkel, Hüfte und Schultern dehnen. Kurze Runde: Was nehmen wir mit?', cue: ['Jede sagt einen Satz'] },
  ];

  const GOALS = [
    ['rueckzug', 'Rückzugsverhalten'], ['tempo', 'Tempogegenstoß'], ['abwehr60', 'Abwehr 6:0'], ['abwehr51', 'Abwehr 5:1'],
    ['abwehr321', 'Abwehr 3:2:1'], ['unterzahl', 'Unterzahl'], ['siebenmeter', 'Siebenmeter'], ['torwurf', 'Torwurf'],
    ['kreis', 'Kreisspiel'], ['aussen', 'Außenspiel'], ['torhueterin', 'Torhüterinnen'], ['kraft', 'Kraft'],
    ['ausdauer', 'Ausdauer'], ['koordination', 'Koordination'], ['spass', 'Spielfreude'],
  ];

  // Pick the best exercise of a kind: most goal matches, then fits the group, then not used yet.
  function pick(kind, goals, n, used, gear) {
    const list = EX.filter(e => e.kind === kind && e.min <= n && !used.has(e.id) && (!e.need || gear.includes(e.need)));
    list.sort((a, b) => b.goals.filter(g => goals.includes(g)).length - a.goals.filter(g => goals.includes(g)).length);
    return list[0] || null;
  }

  // Team's usual structure: 10 minutes running, then a game until half past, then exercises.
  // opts: { goals: [ids], players: number, minutes: number, start: 'HH:MM', gear: [names] }
  function trainingPlan(opts) {
    const goals = opts.goals || [], n = Math.max(1, opts.players || 1), total = opts.minutes || 90, gear = opts.gear || [];
    const [h, m] = String(opts.start || '19:00').split(':').map(Number);
    const used = new Set(), out = [];
    const push = (e, mins) => { if (e && mins > 0) { used.add(e.id); out.push(Object.assign({}, e, { mins })); } };
    push(EX.find(x => x.id === 'jog'), 10);
    // Game until the next half past (at least 10, at most 30 minutes)
    let toHalf = ((30 - ((m + 10) % 60)) + 60) % 60;
    if (toHalf < 10) toHalf += 30;
    toHalf = Math.min(toHalf, 30, total - 10 - 20);
    const warm = EX.filter(e => (e.kind === 'warmup' || e.kind === 'game') && e.id !== 'jog' && e.min <= n && (!e.need || gear.includes(e.need)))
      .map(e => ({ e, score: e.goals.filter(g => goals.includes(g)).length + (e.kind === 'game' || e.mins >= 15 ? 1 : 0) }))
      .sort((a, b) => b.score - a.score)[0];
    const warmEx = warm && warm.e;
    push(warmEx, toHalf);
    // Exercises for the rest: goal-driven blocks of 10 to 15 minutes
    let rest = total - out.reduce((a, e) => a + e.mins, 0);
    const order = [];
    if (goals.some(g => ['kraft', 'ausdauer'].includes(g))) order.push('strength');
    if (goals.some(g => ['koordination', 'rueckzug'].includes(g))) order.push('coordination');
    order.push('throwing', 'tactics', 'tactics', 'throwing', 'coordination', 'strength');
    for (const kind of order) {
      if (rest < 10) break;
      const e = kind === 'throwing' && goals.includes('siebenmeter') && !used.has('seven') ? EX.find(x => x.id === 'seven') : pick(kind, goals, n, used, gear);
      if (!e) continue;
      const mins = Math.min(rest, e.mins, rest - e.mins < 10 ? rest : e.mins);
      push(e, mins); rest -= mins;
    }
    if (rest > 0 && out.length) out[out.length - 1].mins += rest;
    return out;
  }

  window.trainingPlan = trainingPlan;
  window.TRAINING_GOALS = GOALS;
})();
