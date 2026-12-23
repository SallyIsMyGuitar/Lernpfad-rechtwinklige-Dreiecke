'use strict';
/*
 * Regressionstests für index.html (Playwright, Chromium).
 * Start:  node tests/regression.test.js
 * Voraussetzung: `require('playwright')` ist verfügbar (nur Test-Werkzeug, nicht Teil der App).
 * Jeder Test läuft in einem eigenen Browser-Kontext (isoliertes localStorage).
 * Math.random ist kontrollierbar (window.__q = Warteschlange, danach deterministischer Generator).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const KEY = 'lernpfad-rechtwinklige-dreiecke-v1';
const INIT = `(()=>{let s=12345;const seeded=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296;};
window.__q=[];Math.random=()=>window.__q.length?window.__q.shift():seeded();})();`;

let browser;
async function newCtx() {
  const ctx = await browser.newContext();
  await ctx.addInitScript(INIT);
  await ctx.route(/youtube/, r => r.abort());
  return ctx;
}
async function open(ctx, state) {
  const page = await ctx.newPage();
  page.on('pageerror', e => { throw e; });
  await page.goto(URL);
  if (state) { await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, state]); await page.reload(); }
  return page;
}
const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);

// Hilfsfunktion im Browser: klickt in root die richtige bzw. eine falsche Antwort einer MC-Aufgabe
const CLICK_OPT = `window.__plain=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent;};
window.__clickOpt=(root,task,right)=>{const want=__plain(task.options[task.correct]);
 const b=[...root.querySelectorAll('button.opt')].find(x=>(x.textContent===want)===right&&!x.disabled);b.click();};`;

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---------- Befund 1: Einheiten ---------- */
test('1a Einheiten: numQ akzeptiert Zahl und passende Einheit, lehnt falsche ab', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const res = await page.evaluate(() => {
    const out = {};
    const run = (label, o, input) => {
      const div = document.createElement('div'); document.body.append(div);
      let ok = 0, bad = 0;
      numQ(div, o, () => ok++, () => bad++);
      const inp = div.querySelector('input'); inp.value = input; div.querySelector('button').click();
      out[label] = { ok, bad };
    };
    const m = { q: 'Vereinheitliche die Einheiten: 50 cm = ? m', unit: 'm', answer: 0.5, tol: .001 };
    for (const v of ['0,5', '0.5', '0,5 m', '0,5m', ',5 M', '0,5 cm', '0,5 dm', '0,5 m²']) run('m:' + v, m, v);
    const area = { q: 'Berechne die Fläche.', unit: 'cm²', answer: 25, tol: .001 };
    for (const v of ['25', '25 cm²', '25 cm2', '25 cm', '25 m²']) run('cm²:' + v, area, v);
    const lenQ = { q: 'Berechne die Länge.', unit: 'cm', answer: 25, tol: .001 };
    for (const v of ['25', '25 cm', '25 cm²', '25 m']) run('cm:' + v, lenQ, v);
    // Einheit steht nur im Aufgabentext (unit leer)
    const txt = { q: 'Eine Leiter ist <b>3 m</b> lang. Berechne die Höhe in m.', unit: '', answer: 2.5, tol: .001 };
    for (const v of ['2,5', '2,5 m', '2,5 cm']) run('text:' + v, txt, v);
    const none = { q: 'Berechne y.', unit: '', answer: 4, tol: .001 };
    for (const v of ['4', '4 cm']) run('none:' + v, none, v);
    return out;
  });
  const good = ['m:0,5', 'm:0.5', 'm:0,5 m', 'm:0,5m', 'm:,5 M', 'cm²:25', 'cm²:25 cm²', 'cm²:25 cm2', 'cm:25', 'cm:25 cm', 'text:2,5', 'text:2,5 m', 'none:4'];
  const wrong = ['m:0,5 cm', 'm:0,5 dm', 'm:0,5 m²', 'cm²:25 cm', 'cm²:25 m²', 'cm:25 cm²', 'cm:25 m', 'text:2,5 cm', 'none:4 cm'];
  for (const k of good) assert.deepEqual(res[k], { ok: 1, bad: 0 }, k);
  for (const k of wrong) assert.deepEqual(res[k], { ok: 0, bad: 1 }, k);
  await ctx.close();
});

test('1b Einheiten: Übung zählt bei falscher Einheit nicht (Station 2, geführter Schritt)', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const r = await page.evaluate(() => {
    const div = document.createElement('div'); document.body.append(div);
    let ok = 0; guided(div, [{ type: 'num', q: '50 cm = ? m', unit: 'm', answer: .5, tol: .001 }], () => {});
    // guided ruft nach Erfolg nach 250 ms den nächsten Schritt; hier zählen wir über den Feedback-Text
    const inp = div.querySelector('input'), btn = div.querySelector('button.btn');
    inp.value = '0,5 cm'; btn.click();
    const afterWrong = { disabled: inp.disabled, fb: div.querySelector('.fb').className };
    inp.value = '0,5'; btn.click();
    return { afterWrong, afterRight: { disabled: inp.disabled, fb: div.querySelector('.fb').className } };
  });
  assert.equal(r.afterWrong.disabled, false);
  assert.match(r.afterWrong.fb, /bad/);
  assert.equal(r.afterRight.disabled, true);
  assert.match(r.afterRight.fb, /ok/);
  await ctx.close();
});

test('1c Einheiten: Abschluss-Check bewertet numerisch, falsche Einheit gibt keine Punkte', async () => {
  for (const mode of ['right', 'wrongUnit', 'bare']) {
    const ctx = await newCtx(); const page = await open(ctx);
    await page.evaluate(CLICK_OPT);
    await page.evaluate(() => {
      window.__tasks = [];
      A9.forEach(a => { const g = a.gen; a.gen = () => { const t = g(); __tasks.push(t); return t; }; });
      const div = document.createElement('div'); div.id = 'a9'; document.body.append(div); abschluss(div, () => {});
    });
    const n = await page.evaluate(() => A9.length);
    for (let i = 0; i < n; i++) {
      await page.evaluate(([mode, i]) => {
        const root = document.getElementById('a9'), t = __tasks[i];
        if (t.kind === 'mc') { __clickOpt(root, t, true); }
        else {
          const unit = mode === 'wrongUnit' ? ' ' + (t.unit === 'cm' ? 'm' : t.unit === 'cm²' ? 'cm' : 'cm') : mode === 'right' && t.unit ? ' ' + t.unit : '';
          root.querySelector('input').value = String(t.answer).replace('.', ',') + unit;
          [...root.querySelectorAll('button.btn')].find(b => b.textContent === 'Antwort abgeben').click();
        }
        [...root.querySelectorAll('button.btn')].find(b => /Weiter|Auswerten/.test(b.textContent)).click();
      }, [mode, i]);
    }
    const info = await page.evaluate(() => ({ h3: document.querySelector('#a9 h3').textContent, st: JSON.parse(localStorage.getItem('lernpfad-rechtwinklige-dreiecke-v1') || '{}')[9], max: A9MAX, mcPts: __tasks.reduce((s, t, i) => s + (t.kind === 'mc' ? A9[i].pts : 0), 0) }));
    if (mode === 'right') { assert.equal(info.h3, `Ergebnis: ${info.max} von ${info.max} Punkten`); assert.ok(info.st); }
    else if (mode === 'wrongUnit') { assert.equal(info.h3, `Ergebnis: ${info.mcPts} von ${info.max} Punkten`, 'nur MC-Punkte'); }
    else { assert.equal(info.h3, `Ergebnis: ${info.max} von ${info.max} Punkten`, 'reine Zahlen bleiben gültig (unit-Aufgaben ohne Einheit)'); }
    await ctx.close();
  }
});

/* ---------- Befund 2: t8iso ---------- */
function parseLine(g) { // „0,5x + 1“, „−x“, „x − 1“, „2x“
  const s = g.replace(/−/g, '-').replace(/\s/g, '').replace(/,/g, '.');
  const m = s.match(/^(-?[\d.]*)x([+-][\d.]+)?$/); assert.ok(m, g);
  return [m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], m[2] ? +m[2] : 0];
}
const pt = (q, n) => { const m = q.match(new RegExp(n + '\\((−?[\\d,]+) \\| (−?[\\d,]+)\\)')); return [+m[1].replace('−', '-').replace(',', '.'), +m[2].replace('−', '-').replace(',', '.')]; };
const checkIso = t => {
  const A = pt(t.question, 'A'), B = pt(t.question, 'B'), [m, tt] = parseLine(t.question.match(/y = ([^<]*?) liegen|Geraden g mit y = (.*?)\./).slice(1).find(Boolean));
  const x = t.answer, C = [x, m * x + tt];
  const area = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / 2;
  assert.ok(area > 0.01, 'positive Dreiecksfläche, A,B,C=' + JSON.stringify([A, B, C]));
  assert.ok(Math.abs(Math.hypot(C[0] - A[0], C[1] - A[1]) - Math.hypot(C[0] - B[0], C[1] - B[1])) < .02, 'gleiche Schenkel');
  return { A, B, C };
};
test('2 t8iso: kollinearer Parametersatz wird verworfen, gültiger bleibt', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  // verworfener Fall: A(0|0), B(2|0), g: y = x − 1 -> C(1|0)
  const bad = await page.evaluate(() => { __q.push(.5, 0, .7, .7, 0, .55); const t = t8iso(); return { t, left: __q.length }; });
  assert.equal(bad.left, 0, 'alle Vorgabewerte verbraucht (Generator hat verworfen und neu gezogen)');
  assert.ok(!(/A\(0 \| 0\)/.test(bad.t.question) && /B\(2 \| 0\)/.test(bad.t.question) && /y = x − 1/.test(bad.t.question)), 'degenerierter Satz darf nicht ausgegeben werden');
  checkIso(bad.t);
  // gültiger Fall: A(−1|−1), B(4|0), g: y = x + 1 -> C(1|2)
  const good = await page.evaluate(() => { __q.push(.5, .5, .5, .5, .5, .5); const t = t8iso(); return { t, left: __q.length }; });
  assert.equal(good.left, 0, 'gültiger Satz wird sofort verwendet');
  const c = checkIso(good.t);
  assert.deepEqual(c.A, [-1, -1]); assert.deepEqual(c.B, [4, 0]); assert.deepEqual(c.C.map(Math.round), [1, 2]);
  // Stichprobe
  const many = await page.evaluate(() => Array.from({ length: 400 }, () => t8iso()));
  many.forEach(checkIso);
  await ctx.close();
});

/* ---------- Befund 3: Mehrfachklick im Einstieg ---------- */
test('3 Station 1 Einstieg: Mehrfachklicks zählen pro Grafik nur einmal', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  await page.clock.install();
  await page.evaluate(() => station(1));
  const clickSide = (side, times) => page.evaluate(([side, times]) => {
    const el = document.querySelector(`[data-side="${side}"]`); for (let i = 0; i < times; i++) el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }, [side, times]);
  const title = () => page.evaluate(() => document.querySelector('.qt')?.textContent);
  const stepTitles = () => page.evaluate(() => [...document.querySelectorAll('section.step h3')].map(x => x.textContent));
  assert.match(await title(), /Aufgabe 1 von 3/);
  await clickSide(0, 1); // falsch (Kathete statt Hypotenuse), darf korrigiert werden
  assert.match(await page.evaluate(() => document.querySelector('.fb.bad')?.textContent || ''), /Nicht ganz/);
  await clickSide(2, 3); // dreimal schnell auf die Hypotenuse
  await page.clock.runFor(700);
  assert.match(await title(), /Aufgabe 2 von 3/, 'Runde 2 erscheint, nicht Runde 3');
  await clickSide(0, 3);
  await page.clock.runFor(700);
  assert.match(await title(), /Aufgabe 3 von 3/);
  assert.equal((await stepTitles()).length, 1, 'Einstieg noch nicht abgeschlossen');
  await clickSide(2, 4);
  await page.clock.runFor(1000);
  assert.equal(await page.locator('.merk.heft').count(), 1, 'nach der dritten Grafik erscheint das Beispiel fürs Heft');
  await page.getByRole('button', { name: /Steht im Heft/ }).click();
  const titles = await stepTitles();
  assert.equal(titles.length, 2, 'danach geht es weiter');
  assert.match(titles[1], /Experiment/);
  assert.equal(JSON.parse(await stored(page)).prog['1'], 1);
  await ctx.close();
});

/* ---------- Befund 4: zwei Tabs ---------- */
test('4 Zwei Tabs: veralteter Tab stellt zurückgesetzten Fortschritt nicht wieder her', async () => {
  const ctx = await newCtx();
  const seed = { 1: { score: 3, date: '01.01.2026', code: '1234', niv: '' }, 2: { score: 2, date: '01.01.2026', code: '4321', niv: '' }, prog: {}, niv: { 1: { leicht: 3, standard: 0, plus: 0 } } };
  const A = await open(ctx, seed), B = await ctx.newPage();
  B.on('pageerror', e => { throw e; }); await B.goto(URL);
  assert.ok(JSON.parse(await stored(B))[1], 'B sieht Fortschritt');
  await B.evaluate(() => station(2)); // alte Ansicht in B: Station 2, Einstieg mit „Weiter →“
  A.on('dialog', d => d.accept());
  await A.evaluate(() => document.querySelector('.card button.btn.sec').click());
  assert.equal(await stored(A), null, 'Reset in A löscht Daten');
  // neuer Fortschritt in A
  await A.evaluate(() => station(2));
  await A.evaluate(() => [...document.querySelectorAll('button.btn')].find(b => b.textContent === 'Weiter →').click());
  const afterA = await stored(A);
  assert.deepEqual(Object.keys(JSON.parse(afterA)).sort(), ['last', 'prog']); // nur neuer Fortschritt (zuletzt geöffnete Station, Schritt)
  // verzögerter Schrittabschluss in B aus alter Ansicht
  await Promise.all([B.waitForEvent('load'), B.evaluate(() => [...document.querySelectorAll('button.btn')].find(b => b.textContent === 'Weiter →').click())]);
  assert.equal(await stored(B), afterA, 'B überschreibt den Speicher nicht mit altem Zustand');
  assert.equal(await B.evaluate(() => Object.keys(state).filter(k => /^\d+$/.test(k)).length), 0, 'B zeigt nach Neuladen keine alten Abschlüsse');
  // B (jetzt aktuell) kann normal weiterarbeiten
  await B.evaluate(() => { state.x = 1; save(); });
  assert.equal(JSON.parse(await stored(B)).x, 1);
  await ctx.close();
});

/* ---------- Befund 5: Übungszähler ---------- */
test('5 Übung: Zähler wird beim Fortsetzen übernommen, Exit-Ticket genau einmal', async () => {
  const ctx = await newCtx(); const page = await open(ctx, { prog: { 1: 5 } });
  await page.evaluate(CLICK_OPT);
  await page.evaluate(() => { window.__last = null; for (const n of ['s1leicht', 's1standard', 's1plus']) { const g = window[n]; window[n] = () => (__last = g()); } });
  await page.evaluate(() => station(1));
  const cnt = () => page.evaluate(() => [...document.querySelectorAll('.muted')].map(x => x.textContent).find(t => /gezählten Aufgaben/.test(t)));
  const exitCount = () => page.evaluate(() => [...document.querySelectorAll('section.step h3')].filter(x => /Exit-Ticket/.test(x.textContent)).length);
  const act = (js, arg) => page.evaluate(js, arg);
  const area = () => document.querySelector('section.step:last-of-type') || document;
  const rightFirst = () => act(() => { __clickOpt(document, __last, true); });
  const next = () => act(() => [...document.querySelectorAll('button.btn')].find(b => b.textContent === 'Nächste Aufgabe →' && b.style.display !== 'none').click());
  assert.match(await cnt(), /0 von 3/);
  // 1) erst falsch, dann richtig: zählt nicht
  await act(() => __clickOpt(document, __last, false)); await rightFirst();
  assert.match(await cnt(), /0 von 3/); assert.match(await page.content(), /zählt aber nicht/); await next();
  // 2) richtig im 1. Versuch: zählt
  await rightFirst(); assert.match(await cnt(), /1 von 3/); await next();
  // 3) Lösungsweg angezeigt: zählt nicht
  await act(() => __clickOpt(document, __last, false));
  await act(() => [...document.querySelectorAll('button.btn')].find(b => b.textContent === 'Lösungsweg anzeigen').click());
  assert.match(await cnt(), /1 von 3/); await next();
  // 4) zählt
  await rightFirst(); assert.match(await cnt(), /2 von 3/);
  assert.equal(await exitCount(), 0);
  const s = JSON.parse(await stored(page)); assert.equal(Object.values(s.niv[1]).reduce((a, b) => a + b, 0), 2);
  // Neuladen und fortsetzen
  await page.reload(); await page.evaluate(CLICK_OPT);
  await page.evaluate(() => { window.__last = null; for (const n of ['s1leicht', 's1standard', 's1plus']) { const g = window[n]; window[n] = () => (__last = g()); } station(1); });
  assert.match(await cnt(), /2 von 3/, 'Zähler nach Neuladen');
  assert.equal(await exitCount(), 0);
  await rightFirst(); assert.match(await cnt(), /3 von 3/);
  await page.waitForTimeout(400);
  assert.equal(await exitCount(), 1, 'Exit-Ticket freigeschaltet');
  // optionales Weiterüben: kein zweites Exit-Ticket
  await next(); await rightFirst(); await page.waitForTimeout(400);
  assert.match(await cnt(), /4 von 3/);
  assert.equal(await exitCount(), 1, 'genau einmal');
  // Exit-Ticket vollständig richtig beantworten -> Check-in-Karte, Station als geschafft gespeichert
  await page.evaluate(() => {
    window.__ex = null; const orig = window.exitTicket; window.exitTicket = (b, n, p, d) => { __ex = p; return orig(b, n, p, d); };
  });
  await page.evaluate(() => { const st = STATIONS[1].steps[6]; const body = document.querySelector('section.step:last-of-type > div'); body.innerHTML = ''; st.render(body, () => {}); });
  for (let i = 0; i < 3; i++) await page.evaluate(() => {
    const root = document.querySelector('section.step:last-of-type'), q = root.querySelector('.qt').textContent;
    const v = __ex.flat().find(x => __plain(x.q) === q), want = __plain(v.options[0]);
    [...root.querySelectorAll('button.opt')].find(b => b.textContent === want).click();
    [...root.querySelectorAll('button.btn')].find(b => /Weiter|Auswerten/.test(b.textContent)).click();
  });
  assert.ok(await page.evaluate(() => !!document.querySelector('.checkin .code')), 'Check-in-Karte');
  const fin = JSON.parse(await stored(page));
  assert.equal(fin[1].score, 3); assert.match(fin[1].code, /^\d{4}$/);
  await ctx.close();
});

/* ---------- Befund 6: Exit-Ticket-Wiederholung ---------- */
test('6 Exit-Ticket: Wiederholung enthält mindestens eine andere Frage', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const run = async (pools, queues) => page.evaluate(async ([pools, queues]) => {
    const mk = (g, v) => ({ q: `G${g}V${v}`, options: ['richtig', 'falsch1', 'falsch2'], explain: 'e' });
    const P = pools.map((len, g) => Array.from({ length: len }, (_, v) => mk(g, v)));
    const div = document.createElement('div'); document.body.append(div);
    exitTicket(div, 1, P, () => {});
    const seen = [];
    const attempt = () => {
      const set = [];
      for (let i = 0; i < 3; i++) {
        set.push(div.querySelector('.qt').textContent);
        [...div.querySelectorAll('button.opt')].find(b => b.textContent !== 'richtig').click(); // bewusst falsch -> Fehlversuch
        [...div.querySelectorAll('button.btn')].find(b => /Weiter|Auswerten/.test(b.textContent)).click();
      }
      seen.push(set);
    };
    attempt();
    for (const q of queues) { __q.push(...q); [...div.querySelectorAll('button.btn')].find(b => b.textContent === 'Exit-Ticket wiederholen').click(); attempt(); }
    return seen;
  }, [pools, queues]);
  // erzwungen: gleiche Ziehungen (alle 0) auch in anderer Reihenfolge -> trotzdem anderes Set
  const r = await run([2, 2, 2], [[0, 0, 0, 0.9, 0.1], [0, 0, 0, 0.1, 0.9]]);
  const sig = s => [...s].sort().join();
  for (let i = 1; i < r.length; i++) {
    assert.notEqual(sig(r[i]), sig(r[i - 1]), 'Wiederholung ist anders');
    assert.equal(new Set(r[i].map(q => q.slice(0, 2))).size, 3, 'genau eine Frage je Gruppe');
  }
  // Pools mit nur einer Alternative in einer Gruppe: terminiert, Gruppe ohne Alternativen bleibt
  const r2 = await run([1, 1, 2], [[0, 0, 0, .5, .5]]);
  assert.notEqual(sig(r2[1]), sig(r2[0]));
  // Pools ohne Alternativen: keine Endlosschleife, gleiche Fragen erlaubt
  const r3 = await run([1, 1, 1], [[0, 0, 0, .5, .5]]);
  assert.equal(sig(r3[1]), sig(r3[0]));
  // Zufalls-Stichprobe
  for (let k = 0; k < 40; k++) { const r4 = await run([2, 3, 2], [[], []]); for (let i = 1; i < r4.length; i++) assert.notEqual(sig(r4[i]), sig(r4[i - 1])); }
  await ctx.close();
});

/* ---------- Prüfliste A1/A2: Mit den angegebenen Werten gerechnet muss die Lösung als richtig gelten ---------- */
const zahl = (t, re) => { const m = t.match(re); assert.ok(m, re + ' in: ' + t); return +m[1].replace(',', '.'); };
const eingabe = x => Math.round(x * 100) / 100; // auf zwei Nachkommastellen gerundete Eingabe
const passt = (t, x) => assert.ok(Math.abs(eingabe(x) - t.answer) <= t.tol, `${t.text}: gerechnet ${eingabe(x)}, erwartet ${t.answer}`);
const stichprobe = (page, name) => page.evaluate(name => Array.from({ length: 1500 }, () => {
  const t = window[name](), d = document.createElement('div'); d.innerHTML = t.question;
  return { text: d.textContent, answer: t.answer, tol: t.tol };
}), name);

test('7 Station 4 Drachenviereck: Rechnung mit den angegebenen Werten wird akzeptiert', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  let flaeche = 0, umfang = 0;
  for (const t of await stichprobe(page, 's4kite')) {
    const ae = zahl(t.text, /\|AE\| = ([\d,]+)/), ec = zahl(t.text, /\|EC\| = ([\d,]+)/);
    if (/Flächeninhalt/.test(t.text)) { flaeche++; const ab = zahl(t.text, /\|AB\| [=≈] ([\d,]+)/); passt(t, (ae + ec) * Math.sqrt(ab * ab - ae * ae)); }
    else { umfang++; const be = zahl(t.text, /\|BE\| = ([\d,]+)/); passt(t, 2 * (Math.hypot(ae, be) + Math.hypot(ec, be))); }
  }
  assert.ok(flaeche > 100 && umfang > 100, 'beide Aufgabentypen kommen vor');
  await ctx.close();
});

test('8 Zusatzstation: Rechnung mit den angegebenen Werten wird akzeptiert', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const seen = new Set();
  for (const name of ['s10leicht', 's10standard', 's10plus']) for (const t of await stichprobe(page, name)) {
    const g = n => { const m = t.text.match(new RegExp('(?:^|[^A-Za-zγ])' + n + ' = ([\\d,]+) cm')); return m ? +m[1].replace(',', '.') : null; };
    const a = g('a'), c = g('c'), p = g('p'), q = g('q'), hh = g('h');
    const ziel = t.text.match(/Berechne (?:die Höhe|die Kathete|den Hypotenusenabschnitt|die Hypotenuse|den) (\S+?)(?: |\.|$)/)[1];
    let x;
    if (ziel === 'h') x = Math.sqrt(p * q);
    else if (ziel === 'a') x = Math.sqrt(c * p);
    else if (ziel === 'b') x = Math.sqrt(c * q);
    else if (ziel === 'p') x = a * a / c;
    else if (ziel === 'c') x = p + hh * hh / p;
    else { assert.equal(ziel, 'Flächeninhalt'); const cc = a * a / p; x = a * Math.sqrt(cc * cc - a * a) / 2; }
    seen.add(ziel); passt(t, x);
  }
  assert.deepEqual([...seen].sort(), ['Flächeninhalt', 'a', 'b', 'c', 'h', 'p']);
  await ctx.close();
});

/* ---------- Prüfliste A3: Videos erst nach Klick ---------- */
test('9 Erklärvideos: ohne Klick keine Verbindung zu YouTube/Google, nach Klick wird das Video geladen', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const extern = []; page.on('request', r => { if (/^https?:/.test(r.url())) extern.push(r.url()); });
  const keys = await page.evaluate(() => { const ks = Object.keys(VIDEOS); ks.forEach(k => { const d = document.createElement('div'); d.id = 'v-' + k; document.body.prepend(d); videoBlock(d, k, 'Text'); }); return ks; });
  await page.waitForTimeout(200);
  assert.equal(await page.locator('iframe').count(), 0);
  assert.deepEqual(extern, [], 'keine externe Anfrage vor dem Klick');
  for (const k of keys) {
    const box = page.locator('#v-' + k);
    assert.match(await box.textContent(), /IP-Adresse an Google/);
    await box.getByRole('button', { name: 'Erklärvideo laden' }).click();
    assert.equal(await box.locator('iframe').getAttribute('src'), await page.evaluate(k => 'https://www.youtube-nocookie.com/embed/' + VIDEOS[k].videoId, k));
  }
  assert.ok(extern.length > 0 && extern.every(u => u.startsWith('https://www.youtube-nocookie.com/embed/')));
  await ctx.close();
});

test('9b Eigene Erklärvideos: je Schritt jeder Station eines, Dateien vorhanden, laden erst beim Abspielen', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const benutzt = new Set();
  {
    const { clips, schritte } = await page.evaluate(() => ({ clips: CLIPS, schritte: Object.fromEntries(Object.keys(STATIONS).map(k => [k, STATIONS[k].steps.length])) }));
    assert.deepEqual(Object.keys(clips), Object.keys(schritte));
    for (const n of Object.keys(schritte)) {
      assert.equal(clips[n].length, schritte[n], 'Station ' + n);
      for (let i = 0; i < schritte[n]; i++) {
        const c = clips[n][i]; benutzt.add(c.datei);
        for (const e of ['.mp4', '.jpg']) assert.ok(fs.existsSync(path.resolve(__dirname, '..', 'videos', c.datei + e)), c.datei + e);
        const v = await page.evaluate(([n, k]) => { state.prog = { [n]: k }; station(n); return [...document.querySelectorAll('section.step:not(.done) video')].map(x => [x.getAttribute('src'), x.getAttribute('preload')]); }, [+n, i]);
        assert.deepEqual(v, [['videos/' + c.datei + '.mp4', 'none']]);
      }
    }
  }
  // keine verwaisten Dateien im Ordner videos/
  const da = fs.readdirSync(path.resolve(__dirname, '..', 'videos')).filter(f => f.endsWith('.mp4')).map(f => f.slice(0, -4));
  assert.deepEqual(da.sort(), [...benutzt].sort());
  await page.evaluate(() => { state.prog = { 1: 2 }; station(1); });
  await page.locator('section.step.done').first().getByRole('button', { name: 'Noch einmal ansehen' }).click();
  assert.equal(await page.locator('section.step.done video').count(), 1);
  await ctx.close();
});

/* ---------- Prüfliste A4–A6: Angaben und Schreibweise ---------- */
test('9c WPFG II/III: kein einziges Video, Hinweis „Im Aufbau“ auf jeder Seite', async () => {
  const ctx = await newCtx(); const page = await openUrl(ctx, '?lehrer=1&wpfg=2');
  const r = await page.evaluate(() => {
    const out = [], hinweis = () => getComputedStyle(document.getElementById('imAufbau')).display !== 'none';
    const pruefe = wo => { if (app.querySelector('video,iframe,.vlink') || /Erklärvideo|YouTube|beim Video/i.test(app.textContent)) out.push('Video: ' + wo); if (!hinweis()) out.push('Hinweis fehlt: ' + wo); };
    for (const n of Object.keys(STATIONS)) for (let k = 0; k < STATIONS[n].steps.length; k++) { state.prog = { [n]: k }; station(+n); document.querySelectorAll('section.step.done button').forEach(b => b.click()); pruefe(n + '/' + k); }
    home(); pruefe('Übersicht'); merkheft(); pruefe('Merkheft'); extraPage(); pruefe('Zusatz');
    return out;
  });
  assert.deepEqual(r, []);
  await page.goto(URL + '?wpfg=1'); assert.equal(await page.locator('#imAufbau').isVisible(), false);
  await ctx.close();
});

test('9d Hefteinträge: Teile a), b) … mit Skizzen, Beispiele „Ins Heft“ nach dem Schritt und in der Übersicht', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const r = await page.evaluate(() => {
    const alle = Object.keys(MERK).map(n => MERK[n].html).concat(Object.keys(HEFT).map(heftAlle));
    return { ohne: Object.keys(MERK).filter(n => !/class="mth">a\) /.test(MERK[n].html) || !/<svg/.test(MERK[n].html)), kaputt: alle.filter(t => /undefined|NaN|\[object/.test(t)).length,
      heft: Object.fromEntries(Object.entries(HEFT).map(([n, v]) => [n, Object.keys(v).join('')])), titel: Object.entries(HEFT).every(([n, v]) => Object.keys(v).every(k => STATIONS[n].steps[k])) };
  });
  assert.deepEqual(r, { ohne: [], kaputt: 0, heft: { 1: '03', 2: '123', 4: '123', 5: '12', 6: '1234', 7: '123', 8: '12' }, titel: true });
  // Station 1, Schritt 1 lösen: Beispiel erscheint, der nächste Schritt erst nach „Steht im Heft“; der Schritt ist schon gespeichert
  await page.evaluate(() => { STATIONS[1].steps[0].render = (b, done) => { const x = document.createElement('button'); x.id = 'loesen'; x.onclick = done; b.append(x); }; station(1); document.getElementById('loesen').click(); });
  await page.locator('.merk.heft').waitFor();
  assert.equal(await page.locator('section.step').count(), 1);
  assert.equal(JSON.parse(await stored(page)).prog['1'], 1);
  await page.getByRole('button', { name: /Steht im Heft/ }).click();
  assert.equal(await page.locator('section.step').count(), 2);
  await page.evaluate(() => { state[1] = { score: 3, date: 'x', code: '1' }; merkheft(); });
  await page.locator('.hbsp summary').click();
  assert.match(await page.locator('.hbsp').textContent(), /Begründung mit Termen/);
  await ctx.close();
});

test('10 Station 6 nennt h = 4 cm; kein Skalarprodukt; Wurzeln mit Wurzelstrich', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const r = await page.evaluate(() => {
    const st = STATIONS[6].steps.find(s => s.title === 'Die gerade quadratische Pyramide'), d = document.createElement('div'); st.render(d, () => {});
    return { info: d.querySelector('.info').textContent, skizze: d.querySelector('svg').parentElement.textContent, extra: JSON.stringify(EXTRA), quelle: [...document.scripts].map(s => s.textContent).join('') };
  });
  assert.match(r.info, /h = 4 cm/); assert.match(r.skizze, /h = 4 cm/);
  assert.doesNotMatch(r.extra, /Skalarprodukt/);
  assert.doesNotMatch(r.quelle, /√\(/);
  await ctx.close();
});

test('11 Station 4 gleichseitiges Dreieck: Flächenaufgabe verlangt ungerundetes Zwischenergebnis', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const flaeche = (await stichprobe(page, 's4eq')).filter(t => /Flächeninhalt/.test(t.text));
  assert.ok(flaeche.length > 100);
  for (const t of flaeche) {
    assert.match(t.text, /ungerundeten Zwischenergebnis/);
    const a = zahl(t.text, /a = ([\d,]+) cm/); passt(t, a * a / 4 * Math.sqrt(3));
  }
  await ctx.close();
});

test('12 Lösungswege: Einheiten stehen in jeder Rechenzeile (Stationen 2, 4, 6 und Abschluss-Check)', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const zeilen = await page.evaluate(() => {
    const gens = { s2leicht, s2standard, s2plus, s4leicht, s4standard, s4plus, s6leicht, s6standard, s6plus };
    A9.forEach((a, i) => { if ([2, 4, 6].includes(a.st)) gens['A9-' + i] = () => a.gen(); });
    const out = [];
    for (const [name, g] of Object.entries(gens)) for (let k = 0; k < 300; k++) {
      const d = document.createElement('div'); d.innerHTML = g().solution;
      [...d.children].forEach(z => out.push(name + ': ' + z.textContent));
    }
    return out;
  });
  for (const z of zeilen) {
    assert.doesNotMatch(z, /(^|[\s(])\d[\d,]*²/, 'Zahl ohne Einheit quadriert');
    // √2 und √3 als Faktor sind erlaubt, sonst folgt auf den Radikanden eine Einheit
    assert.doesNotMatch(z, /(?<!· )√\d[\d,]*(?![\d,]| (?:mm|cm|dm|m)\b)/, 'Wurzel ohne Einheit');
    assert.doesNotMatch(z, /undefined|NaN/);
  }
  await ctx.close();
});

test('13 Zusatzaufgaben: Voraussetzungen aus anderen Lernbereichen sind angegeben', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  const r = await page.evaluate(() => [3, 6, 8].map(n => extraList(n).textContent.match(/Voraussetzung: [^A-Z]*[A-ZÄÖÜ][^A-ZÄÖÜ]*/g)));
  assert.deepEqual(r.map(x => x.length), [1, 1, 1]);
  assert.match(r[0][0], /quadratische Gleichungen/); assert.match(r[1][0], /Oberflächeninhalt/); assert.match(r[2][0], /quadratische Gleichungen/);
  await ctx.close();
});

/* ---------- Wahlpflichtfächergruppen ---------- */
const openUrl = async (ctx, query) => { const page = await ctx.newPage(); page.on('pageerror', e => { throw e; }); await page.goto(URL + query); return page; };
// Gesamter Text aller Schritte einer Station, der Merkkästen und der Zusatzaufgaben
const inhalt = page => page.evaluate(() => {
  // geführte Aufgaben erscheinen sonst nacheinander; hier alle Fragen auf einmal ausgeben
  window.guided = (b, items) => items.forEach(t => b.insertAdjacentHTML('beforeend', [t.html, t.q, ...(t.options || []), t.explain, t.hint].filter(Boolean).join(' ')));
  const d = document.createElement('div');
  [7, 9].forEach(n => { d.append(STATIONS[n].title, STATIONS[n].komp); STATIONS[n].steps.slice(0, -1).forEach(s => { const b = document.createElement('div'); d.append(b); s.render(b, () => {}); }); });
  d.insertAdjacentHTML('beforeend', MERK[7].html); d.append(extraList(7));
  return d.textContent;
});

test('14 WPFG I bleibt Standard, Umschalter auch für die Klasse', async () => {
  const ctx = await newCtx(); const page = await open(ctx);
  assert.equal(await page.locator('.wsw button[aria-pressed="true"]').textContent(), 'WPFG I');
  assert.match(await page.title(), /WPFG I\)/);
  assert.equal(await page.locator('#wpfgTag').textContent(), 'I');
  assert.deepEqual(await page.evaluate(() => [KEY, A9.length, A9MAX, A9PASS, EXTRA[7].length, A9.some(a => a.st === 8)]), [KEY, 12, 18, 9, 6, true]);
  assert.match(await inhalt(page), /Betrag/);
  // Betrag wie im Schulbuch: Maßzahl ohne Einheit, Vektorkoordinaten x_v und y_v
  const b = await page.evaluate(() => { const t = t7betrag(); return [t.unit, t.solution, EXTRA[7][0].sol, MERK[7].html]; });
  assert.equal(b[0], ''); assert.doesNotMatch(b[1] + b[2], /LE/); assert.match(b[3], /x<sub>v<\/sub>/); assert.doesNotMatch(b[3], /v<sub>x<\/sub>/);
  await ctx.close();
});

test('15 WPFG II/III: kein Betrag, Station 8 verpflichtend und im Abschluss-Check', async () => {
  const ctx = await newCtx(); const page = await openUrl(ctx, '?wpfg=2');
  assert.equal(await page.locator('.wsw button[aria-pressed="true"]').textContent(), 'II/III');
  assert.match(await page.title(), /WPFG II\/III\)/);
  assert.equal(await page.locator('#wpfgTag').textContent(), 'II/III');
  assert.doesNotMatch(await inhalt(page), /Betrag/);
  const r = await page.evaluate(() => {
    const pfeil = /\|<span class="vec">/, gens = [s7leicht, s7standard, s7plus, ...A9.map(a => () => a.gen())];
    const roh = gens.flatMap(g => Array.from({ length: 200 }, () => JSON.stringify(g()))).filter(t => /Betrag/.test(t) || pfeil.test(t.replace(/\\"/g, '"')));
    return { roh: roh.length, a9: [A9.length, A9MAX, A9PASS], st8: A9.some(a => a.st === 8), short: Object.keys(ST_SHORT).join(''), vor: Object.values(EXTRA).flat().some(a => a.vor), extra: [3, 6, 7, 8].map(k => EXTRA[k].length), merk: pfeil.test(MERK[7].html) };
  });
  assert.deepEqual(r, { roh: 0, a9: [12, 18, 9], st8: true, short: '12345678', vor: false, extra: [4, 5, 5, 4], merk: false });
  // Freischaltung: nach Station 7 ist 8 offen, 9 erst nach Station 8
  const frei = await page.evaluate(() => { const v = [unlocked(8), unlocked(9)]; for (let n = 1; n <= 7; n++) state[n] = { score: 3, date: 'x', code: '1', niv: '' }; home(); const t = [unlocked(8), unlocked(9), document.querySelector('.stations').textContent, app.textContent]; state[8] = state[7]; return [...v, ...t, unlocked(9)]; });
  assert.deepEqual(frei.slice(0, 4), [false, false, true, false]);
  assert.equal(frei[6], true);
  assert.doesNotMatch(frei[4], /Freiwillig: /); assert.match(frei[5], /7 von 9 Stationen geschafft/);
  await ctx.close();
});

test('16 Lehrkraft-Ansicht: Umschalter wechselt Gruppe, behält Ansicht, merkt Auswahl, trennt Fortschritt', async () => {
  const ctx = await newCtx(); const page = await openUrl(ctx, '?lehrer=1');
  const gewaehlt = () => page.locator('.wsw button[aria-pressed="true"]').textContent();
  assert.equal(await gewaehlt(), 'WPFG I');
  await page.evaluate(() => { state.prog = { 2: 1 }; save(); station(7); });
  await Promise.all([page.waitForEvent('load'), page.locator('.wsw button', { hasText: 'II/III' }).click()]);
  assert.equal(await gewaehlt(), 'II/III');
  assert.match(await page.locator('h2').textContent(), /^Station 7: Koordinatensystem: Strecken, Rechtwinkligkeit$/);
  assert.equal(await page.evaluate(() => (state.prog || {})[2]), undefined, 'eigener Fortschritt');
  await page.evaluate(() => home());
  assert.equal(await page.locator('.klink').count(), 0, 'kein eigener Link für II/III');
  assert.equal(await page.evaluate(() => location.search), '?lehrer=1');
  assert.match(await page.locator('.card.teacher').textContent(), /18 von 18/);
  // Auswahl bleibt ohne Parameter erhalten, auch ohne Lehrkraft-Ansicht
  await page.goto(URL + '?lehrer=1'); assert.equal(await gewaehlt(), 'II/III');
  await page.goto(URL); assert.equal(await page.locator('#wpfgTag').textContent(), 'II/III');
  // Zurücksetzen in II/III lässt den Fortschritt von I stehen
  await page.goto(URL + '?wpfg=2'); await page.evaluate(() => resetAll());
  assert.equal(JSON.parse(await stored(page)).prog['2'], 1);
  await page.goto(URL + '?lehrer=1');
  await Promise.all([page.waitForEvent('load'), page.locator('.wsw button', { hasText: 'WPFG I' }).first().click()]);
  assert.equal(await gewaehlt(), 'WPFG I');
  await ctx.close();
});

test('17 Schüleransicht: Wechsel aus einer Station, die in der anderen Gruppe noch gesperrt ist, führt zur Übersicht', async () => {
  const ctx = await newCtx(); const page = await open(ctx, { 1: { score: 3, date: 'x', code: '1' } });
  await page.evaluate(() => station(2));
  const wechsel = async g => Promise.all([page.waitForEvent('load'), page.locator('.wsw button', { hasText: g }).first().click()]);
  await wechsel('II/III');
  assert.equal(await page.evaluate(() => location.search), '');
  assert.match(await page.locator('h2').textContent(), /^Rechtwinklige Dreiecke$/);
  assert.match(await page.locator('#app').textContent(), /0 von 9 Stationen geschafft/);
  await wechsel('WPFG I');
  assert.match(await page.locator('#app').textContent(), /1 von 9 Stationen geschafft/);
  // alter Klassenlink öffnet weiter II/III, der Umschalter kommt trotzdem davon weg
  await page.goto(URL + '?wpfg=2'); assert.equal(await page.locator('#wpfgTag').textContent(), 'II/III');
  await wechsel('WPFG I'); assert.equal(await page.locator('#wpfgTag').textContent(), 'I');
  await ctx.close();
});

(async () => {
  browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('✓', name); }
    catch (e) { failed++; console.log('✗', name, '\n', e.message.split('\n').slice(0, 8).join('\n  ')); }
  }
  await browser.close();
  console.log(failed ? `\n${failed} Test(s) fehlgeschlagen` : '\nAlle Tests bestanden');
  process.exit(failed ? 1 : 0);
})();
