{
const $ = s => document.querySelector(s), app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ALL = SETS.flatMap(s => s.words), WORD = Object.fromEntries(ALL.map(x => [x.w, x]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// A day is a whole number: the learner's local calendar date counted from 1970.
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const dayText = (n, o) => new Date(n * 864e5).toLocaleDateString("en-US", { timeZone: "UTC", ...o });

/* ---------- Saved progress ----------
 learner: {i:id, n:name, g:[edit no, removed?], s:{setId:day finished}, d:{day:[first minute, last minute, right, wrong, reviewed]},
           w:{word:[day opened, day heard, day chosen, day spelled, mistakes, own note, day the app heard it spoken, day marked as spoken without a check, then the same two for the sentence]}}
 Everything only grows, so two copies always merge without losing work. */
const KEY = "ten-words-v1";
let people = {}, saves = true, cloud = null;
const first = (a, b) => a && b ? Math.min(a, b) : a || b || 0;
function merge(a, b) {
  if (!a) return b;
  const r = { i: a.i, n: a.n || b.n, g: (b.g?.[0] || 0) > (a.g?.[0] || 0) ? b.g : a.g || [0, 0], s: { ...a.s }, d: { ...a.d }, w: { ...a.w } };
  for (const k in b.s) r.s[k] = first(r.s[k], b.s[k]);
  for (const k in b.d) { const x = r.d[k], y = b.d[k]; r.d[k] = x ? [Math.min(x[0], y[0]), ...[1, 2, 3, 4].map(i => Math.max(x[i], y[i]))] : y; }
  for (const k in b.w) { const x = r.w[k], y = b.w[k]; r.w[k] = x ? [0, 1, 2, 3].map(i => first(x[i], y[i])).concat(Math.max(x[4], y[4]), x[5] || y[5], ...[6, 7, 8, 9].map(i => first(x[i], y[i]))) : y; }
  // A removed learner keeps only a marker, so an old copy on another device cannot bring the progress back.
  if (r.g[1]) { r.n = ""; r.s = {}; r.d = {}; r.w = {}; }
  return r;
}
// Accepts only the shape above, from storage, another device or a pasted code.
function clean(p) {
  if (!p || !/^[a-z0-9]{6,20}$/.test(p.i) || typeof p.n !== "string") return null;
  const num = x => Number.isFinite(+x) ? Math.max(0, Math.floor(+x)) : 0, r = { i: p.i, n: p.n.slice(0, 24), g: [num(p.g?.[0]), num(p.g?.[1])], s: {}, d: {}, w: {} };
  for (const s of SETS) if (num(p.s?.[s.id])) r.s[s.id] = num(p.s[s.id]);
  for (const k in p.d || {}) if (/^\d{5}$/.test(k) && Array.isArray(p.d[k])) r.d[k] = [0, 1, 2, 3, 4].map(i => num(p.d[k][i]));
  for (const x of ALL) { const v = p.w?.[x.w]; if (Array.isArray(v)) r.w[x.w] = [0, 1, 2, 3, 4].map(i => num(v[i])).concat(String(v[5] || "").slice(0, 80), num(v[6]), num(v[7]), num(v[8]), num(v[9])); }
  return r;
}
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
function readLocal() { try { for (const p of Object.values(JSON.parse(localStorage.getItem(KEY) || "{}"))) { const c = clean(p); if (c) people[c.i] = merge(people[c.i], c); } } catch { saves = false; } }
function save(p) {
  readLocal(); people[p.i] = merge(p, people[p.i] || p);
  try { localStorage.setItem(KEY, JSON.stringify(people)); saves = true; } catch { saves = false; }
  push(p.i);
}
// Copies each learner to the family's own database, once this device is linked or the parent has signed in. See sync.js.
const remote = {}, busy = {}, again = {};
let late = false;
async function push(id) {
  if (!cloud?.linked) return;
  if (busy[id]) { again[id] = 1; return; }
  const v = canon(people[id]); if (remote[id] === v) return;
  busy[id] = 1;
  try { await cloud.write(id, v); remote[id] = v; late = false; }
  catch { late = true; }
  busy[id] = 0;
  if (again[id]) { again[id] = 0; push(id); }
}
const pushAll = () => Object.keys(people).forEach(push);
let settled = !window.Sync, problem = "";
const settle = () => { settled = true; if (ui.view === "family") draw(null, true); };
// The parent's screen: collect what every linked device has sent.
async function pull() {
  if (!cloud?.owner) return settle();
  try {
    for (const t of await cloud.readAll()) { let c = null; try { c = clean(JSON.parse(t)); } catch {} if (c) people[c.i] = merge(people[c.i], c); }
    problem = ""; try { localStorage.setItem(KEY, JSON.stringify(people)); } catch {}
  } catch (e) { problem = e?.code === "permission-denied" ? "This Google account is not the parent account for this app. Sign out and use the parent account." : "Could not load the latest progress. Check the internet connection."; }
  settle();
}
async function connect() {
  if (!window.Sync) return;
  await Sync.start(async c => { cloud = c; if (c.owner) await pull(); else settled = true; pushAll(); if (["family", "progress"].includes(ui.view) && !document.activeElement?.matches("input,textarea")) draw(null, true); });
  const wake = () => { if (document.hidden) return; pushAll(); if (ui.view === "family") pull(); };
  document.addEventListener("visibilitychange", wake); addEventListener("online", wake); setInterval(wake, 60000);
}

/* ---------- What has been done ---------- */
const active = () => Object.values(people).filter(p => !p.g[1]).sort((a, b) => a.i < b.i ? -1 : 1);
const me = () => people[ui.who];
const mark = (p, w) => p.w[w] || (p.w[w] = [0, 0, 0, 0, 0, "", 0, 0, 0, 0]);
const nextSet = p => SETS.find(s => !p.s[s.id]);
const doneToday = p => SETS.find(s => p.s[s.id] === today());
const currentSet = p => doneToday(p) || nextSet(p);
const canHear = () => "speechSynthesis" in window;
const said = m => first(m?.[6], m?.[7]), read = m => first(m?.[8], m?.[9]);
const tally = (p, s) => [m => m[0], m => m[1], said, m => m[2] && m[3], read].map(f => s.words.filter(x => p.w[x.w] && f(p.w[x.w])).length);
const passed = (p, day) => Object.values(p.w).filter(m => m[2] && m[3] && Math.max(m[2], m[3]) === day).length;
function streak(p) { const days = new Set(Object.values(p.s)); let d = today(), n = 0; if (!days.has(d)) d--; while (days.has(d)) { n++; d--; } return n; }
function touch(p, right, wrong, rev) {
  const t = new Date(), m = t.getHours() * 60 + t.getMinutes(), x = p.d[today()] || (p.d[today()] = [m, m, 0, 0, 0]);
  x[0] = Math.min(x[0], m); x[1] = Math.max(x[1], m); x[2] += right || 0; x[3] += wrong || 0; x[4] += rev || 0;
}
function finish(p) {
  const s = nextSet(p); if (!s || doneToday(p)) return;
  if (s.words.every(x => { const m = p.w[x.w]; return m && m[0] && said(m) && read(m) && m[2] && m[3]; })) p.s[s.id] = today();
}

/* ---------- Sound ---------- */
// American English only: an en-US voice by name, never another English accent.
const accent = v => v.lang.replace("_", "-").toLowerCase();
const voices = () => { try { return speechSynthesis.getVoices(); } catch { return []; } };
const american = () => { const us = voices().filter(v => accent(v) === "en-us"); return us.find(v => /natural|google us|samantha|ava|allison/i.test(v.name)) || us.find(v => v.default) || us[0]; };
// Many browsers load their voices late, so ask at the start and wait briefly on the first press.
const voicesReady = "speechSynthesis" in window ? new Promise(r => { if (voices().length) return r(); speechSynthesis.addEventListener?.("voiceschanged", r, { once: true }); setTimeout(r, 1500); }) : Promise.resolve();
const PACES = [["Very slow", .45], ["Slow", .65], ["Normal", .9]];
let pace = .65, last = "", turn = 0;
try { const v = +localStorage.getItem(KEY + "-pace"); if (PACES.some(x => x[1] === v)) pace = v; } catch {}
const speed = () => canHear() ? `<div class="pace" role="group" aria-label="Voice speed"><span>Speed <span lang="zh-Hant">速度</span></span>${PACES.map(([t, v]) => `<button data-do="pace" data-v="${v}" aria-pressed="${v === pace}">${t}</button>`).join("")}</div>` : "";
async function speak(text) {
  last = text; const mine = ++turn;
  await voicesReady; if (mine !== turn) return;
  const v = american();
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = pace; if (v) u.voice = v;
    let ok = false; u.onstart = () => { ok = true; };
    setTimeout(() => { if (!ok && mine === turn) say2("No sound? Check the volume, or open this page in Chrome or Safari."); }, 2500);
    speechSynthesis.speak(u);
    if (!v && voices().length) say2("This device has no American voice. Add English (United States) in its text-to-speech settings.");
  } catch { say2("No sound just now. Check the volume and try again."); }
}

/* ---------- Reading aloud ----------
 One button opens the microphone and the browser turns the speech into text. It works in Chrome, Edge and Safari.
 Where there is no microphone, or after three tries that were not understood, the learner reads against a short timer instead. */
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
const SAME = { hair: ["hare"], eye: ["i", "aye"], nose: ["knows"], toe: ["tow"], heel: ["heal", "he'll"], waist: ["waste"], bread: ["bred"], rain: ["reign", "rein"], sunny: ["sonny"], neck: ["nec"], knee: ["nee"], key: ["quay"], ear: ["here"], airplane: ["aeroplane"] };
let micOff = !Ear, rec = null, miss = { word: 0, line: 0 }, got = new Set();
const NUM = { 2: "two", 5: "five", 6: "six", 8: "eight" };
const bare = t => t.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean).map(x => NUM[x] || x);
const byTimer = kind => micOff || miss[kind] >= 3;
// The sentence to read, one span for each word, so words can be ticked off while the learner reads.
const lineWords = x => x.eg.split(" ").map(t => `<span data-t="${esc(bare(t.replace(/\*/g, "")).join(" "))}" class="${t.includes("*") ? "key" : ""}">${esc(t.replace(/\*/g, ""))}</span>`).join(" ");
const tick = heard => document.querySelectorAll("#line [data-t]").forEach(e => { const t = e.dataset.t.split(" "); e.classList.toggle("got", t.every(x => heard.has(x)) || (e.className.includes("key") && matches([...heard], ui.card))); });
const showLine = on => { $("#line")?.classList.toggle("now", on); if (on) $("#line")?.scrollIntoView({ block: "center", behavior: "smooth" }); };
const readIt = kind => rec ? stopEar() : byTimer(kind) ? readAloud(kind) : listen(kind);
// Reading aloud without a microphone: the button counts the readings out, so it cannot be skipped with a quick tap.
let reading = 0, heard2 = false;
const pause = ms => new Promise(r => setTimeout(r, ms));
async function readAloud(kind) {
  const w = ui.card, mine = ++reading, word = kind === "word", times = word ? 3 : 1, ms = word ? 2000 : 1500 + WORD[w].eg.split(" ").length * 500;
  const box = word ? "#heard" : "#readmsg", btn = word ? "#saidit" : "#readit";
  turn++; try { speechSynthesis.cancel(); } catch {}
  $("#saidit").disabled = $("#readit").disabled = true; $("#after").disabled = true;
  for (let i = 1; i <= times; i++) {
    $(box).textContent = word ? `Read it aloud now: ${i} of 3. 大聲唸第 ${i} 次` : "Read the sentence below aloud now. 請大聲唸下面的句子。"; if (!word) showLine(true);
    $(btn).textContent = "Reading…"; await pause(ms);
    if (mine !== reading || ui.view !== "card" || ui.card !== w || !$(btn)) return;
  }
  const p = me(), m = mark(p, w), k = word ? 7 : 9; m[k] = m[k] || today(); touch(p); finish(p); save(p);
  showLine(false); $(box).textContent = "Well done. 唸得很好！"; cardButtons();
}
const cardText = () => { showLine(false); const m = mark(me(), ui.card); $("#heard").textContent = sayText(m); $("#readmsg").textContent = readText(m); cardButtons(); };
// Listening comes first, then reading, then the next word.
function cardButtons() {
  const m = mark(me(), ui.card), a = $("#saidit"), b = $("#readit"), name = (k, ok) => `${byTimer(k) ? "" : "🎤 "}${ok ? "Read it again" : "Read it aloud"}`;
  a.textContent = name("word", said(m)); b.textContent = name("line", read(m));
  a.disabled = canHear() && !m[1]; b.disabled = canHear() && !heard2 && !read(m); $("#after").disabled = !canGo(m);
}
const canGo = m => (!canHear() || m[1]) && said(m) && read(m);
const readText = m => m[8] ? "The app heard you read it. Well done." : m[9] ? "You read it aloud. The app did not check it. 你已經唸過了。" : micOff ? "Listen, then read the sentence aloud. 先聽，再大聲唸句子。" : "Listen, then tap the microphone and read the sentence. 先聽，再按麥克風唸句子。";
const sayText = m => m[6] ? "The app heard you read it. Well done." : m[7] ? "You read it aloud. The app did not check it. 你已經唸過了。" : micOff ? "Listen, then read the word aloud three times. 先聽，再大聲唸三次。" : "Listen, then tap the microphone and say the word. 先聽，再按麥克風唸單字。";
function matches(texts, w) {
  const plain = t => t.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/), ok = [w, w + "s", w.replace(/s$/, ""), ...(SAME[w] || [])];
  return texts.some(t => plain(t).some(x => x && ok.includes(x)) || t.toLowerCase().replace(/[^a-z]/g, "") === w);
}
function hush() { const r = rec; rec = null; try { r?.abort(); } catch {} }
const stopEar = () => { try { rec?.stop(); } catch { hush(); cardText(); } };
function listen(kind) {
  const w = ui.card, word = kind === "word", r = new Ear(), box = word ? "#heard" : "#readmsg", btn = word ? "#saidit" : "#readit";
  const want = bare(WORD[w].eg.replace(/\*/g, "")); let texts = [], err = "";
  reading++; turn++; try { speechSynthesis.cancel(); } catch {}
  r.lang = "en-US"; r.maxAlternatives = 5; r.interimResults = !word; r.continuous = false;
  const here = () => rec === r && ui.view === "card" && ui.card === w;
  const heardAll = () => { const all = [...got], ok = x => got.has(x) || (x === w && matches(all, w)); return want.filter(x => !ok(x)); };
  r.onresult = e => { if (here()) { texts = [...e.results].flatMap(x => [...x].map(y => y.transcript)); if (!word) tick(new Set([...got, ...texts.flatMap(bare)])); } };
  r.onerror = e => { err = e.error; };
  r.onend = () => {
    if (!here()) return; rec = null; showLine(false);
    if (["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"].includes(err)) {
      micOff = true; cardText(); $(box).textContent = err === "not-allowed" ? "The microphone is blocked. Ask a parent to allow it in the browser's site settings, then reload. You can read with the timer for now." : "The microphone does not work here. Read with the timer instead."; return;
    }
    const p = me(), m = mark(p, w), k = word ? 6 : 8, say = t => { cardButtons(); $(box).textContent = t; };
    let good = false, missed = [];
    if (word) good = matches(texts, w);
    // What was heard adds up over the tries, so a slow reader can finish the sentence in pieces.
    else { texts.forEach(t => bare(t).forEach(x => got.add(x))); tick(got); missed = [...new Set(heardAll())]; good = texts.length > 0 && !missed.includes(w) && heardAll().length <= want.length * .25; }
    if (good) { m[k] = m[k] || today(); miss[kind] = 0; got = new Set(); touch(p); finish(p); save(p); return say(missed.length ? `Well done. Practice this once more: ${missed.join(", ")}. 唸得很好！` : `The app heard ${word ? `“${w}”` : "every word"}. Well done. 唸得很好！`); }
    if (err === "network") return say("Listening did not work. Check the internet connection and try again.");
    miss[kind]++;
    if (byTimer(kind)) return say("Good try. Now read it with the timer instead. 改用計時器唸。");
    say(!texts.length ? "The app did not hear anything. Speak a little louder. 大聲一點，再試一次。" : word ? `The app heard “${texts[0]}”. Listen again and try once more. 再試一次。` : `Not heard yet: ${missed.join(", ")}. Try once more. 再試一次。`);
  };
  rec = r;
  try { r.start(); $("#saidit").disabled = $("#readit").disabled = true; $(btn).disabled = false; $(btn).textContent = "Listening, tap to stop"; $(box).textContent = word ? `Say “${w}” now. 請唸單字。` : "Listening. Read the sentence below. 請唸下面的句子。"; if (!word) { tick(got); showLine(true); } } catch { rec = null; micOff = true; cardText(); }
}
let toastT; function say2(t) { $("#toast").textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { $("#toast").textContent = ""; }, 5000); }

/* ---------- Pictures ---------- */
const SK = "#c98d63", SH = "#ad7049", HAIR = "#2b1c1a", INK = "#17181f";
const FACE = `<path d="M92 440Q96 372 152 356L152 300H208L208 356Q264 372 268 440Z" fill="#2447e0"/><path d="M150 290V350Q180 384 210 350V290Z" fill="${SH}"/>
<path d="M104 210Q92 90 180 84T256 210L250 250H110Z" fill="${HAIR}"/><ellipse cx="111" cy="214" rx="13" ry="21" fill="${SK}"/><ellipse cx="249" cy="214" rx="13" ry="21" fill="${SH}"/>
<path d="M114 180Q114 116 180 116T246 180Q250 250 222 284Q200 306 180 306T138 284Q110 250 114 180Z" fill="${SK}"/><path d="M246 180Q250 250 222 284Q200 306 180 306Q222 270 224 124Q246 146 246 180Z" fill="${SH}" opacity=".45"/>
<path d="M112 186Q108 104 180 98T248 186Q236 132 196 130Q150 142 112 186Z" fill="${HAIR}"/>
<path d="M136 180Q152 168 168 178M192 178Q208 168 224 180" stroke="${HAIR}" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M138 200Q153 186 168 200Q153 210 138 200ZM192 200Q207 186 222 200Q207 210 192 200Z" fill="#fff"/><circle cx="153" cy="199" r="6.5" fill="${INK}"/><circle cx="207" cy="199" r="6.5" fill="${INK}"/>
<path d="M181 200Q176 226 168 234Q180 244 192 234" stroke="${SH}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M156 260Q180 254 204 260Q180 284 156 260Z" fill="#fff" stroke="#93394a" stroke-width="5" stroke-linejoin="round"/>`;
const limb = `<path d="M50 140L34 208L27 262" stroke="${SK}" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 270L43 288" stroke="${SK}" stroke-width="7" stroke-linecap="round"/><ellipse cx="25" cy="274" rx="11" ry="14" fill="${SK}"/><path d="M17 280L15 298M22 284L21 303M27.500 284L28 302M32.500 280L34 296" stroke="${SK}" stroke-width="5" stroke-linecap="round"/>
<path d="M58 310L62 400Q58 450 66 508H84Q92 450 88 400L96 310Z" fill="${SK}"/><path d="M66 398Q75 408 85 398" stroke="${SH}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M65 498H85L88 526Q88 537 76 537H42Q33 536 36 527Q56 520 65 498Z" fill="${SK}"/><path d="M44 536V529M51 536V528M58 536V528" stroke="${SH}" stroke-width="2"/>`;
const BODY = `${limb}<g transform="matrix(-1 0 0 1 200 0)">${limb}</g><path d="M88 76V104Q100 114 112 104V76Z" fill="${SH}"/>
<path d="M68 52Q62 4 100 4T132 52L128 66H72Z" fill="${HAIR}"/><path d="M72 42Q72 18 100 18T128 42Q130 88 100 90T72 42Z" fill="${SK}"/><path d="M71 46Q68 12 100 12T129 46Q122 26 104 26Q86 30 71 46Z" fill="${HAIR}"/><path d="M84 50h6M110 50h6" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M91 71Q100 78 109 71" stroke="#93394a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M64 222H136L146 322H105L100 262L95 322H54Z" fill="${INK}"/><path d="M86 98L60 106Q48 112 43 130L36 166L59 172L63 152L63 230H137L137 152L141 172L164 166L157 130Q152 112 140 106L114 98Q100 116 86 98Z" fill="#2447e0"/><path d="M137 152L137 230H118Q128 180 122 112L140 106Q152 112 157 130L164 166L141 172Z" fill="#17309e" opacity=".55"/>`;
const SCENE = {
  face: { art: FACE, k: 1, x: 0, y: 0, at: { hair: [150, 104], eyebrow: [150, 174], ear: [110, 216], cheek: [138, 240], neck: [166, 330], forehead: [204, 150], eye: [212, 199], nose: [184, 226], mouth: [194, 264], chin: [184, 293] } },
  upper: { art: BODY, k: 1.1, x: 70, y: 5, at: { shoulder: [54, 112], arm: [41, 180], elbow: [34, 208], wrist: [27, 255], finger: [21, 299], chest: [112, 134], stomach: [108, 190], waist: [135, 222], hand: [175, 275], thumb: [158, 285] } },
  lower: { art: BODY, k: 1.3, x: 50, y: -270, at: { hip: [64, 238], thigh: [72, 345], knee: [74, 402], ankle: [74, 500], toe: [41, 532], skin: [124, 345], leg: [126, 385], shin: [126, 455], foot: [142, 524], heel: [117, 531] } } };
const spot = (sc, w) => [sc.at[w][0] * sc.k + sc.x, sc.at[w][1] * sc.k + sc.y];
const art = sc => `<g transform="translate(${sc.x} ${sc.y}) scale(${sc.k})">${sc.art}</g>`;
const dot = (x, y, on, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${on ? INK : "#e0245e"}" stroke="#fff" stroke-width="${r / 2.5}"/>`;
function board(p, s) {
  const sc = SCENE[s.id], on = w => !!p?.w[w]?.[0], name = x => `${esc(x.w)}${on(x.w) ? " ✓" : ""}`;
  if (!sc) return `<div class="tiles">${s.words.map(x => `<button class="tile ${on(x.w) ? "on" : ""}" data-do="open" data-w="${esc(x.w)}"><b aria-hidden="true">${x.pic}</b>${name(x)}</button>`).join("")}</div>`;
  const y = i => 44 + (i % 5) * 88;
  return `<div class="fig"><svg viewBox="0 0 360 440" aria-hidden="true">${art(sc)}${s.words.map((x, i) => { const [a, b] = spot(sc, x.w); return `<path d="M${i < 5 ? 90 : 270} ${y(i)}L${a} ${b}" stroke="${INK}" stroke-width="1.500"/>${dot(a, b, on(x.w))}`; }).join("")}</svg>
${s.words.map((x, i) => `<button class="lab ${on(x.w) ? "on" : ""}" style="${i < 5 ? "left" : "right"}:0;top:${y(i) / 4.4}%" data-do="open" data-w="${esc(x.w)}">${name(x)}</button>`).join("")}</div>`;
}
function picture(x) {
  const sc = SCENE[x.set]; if (!sc) return `<div class="pic" aria-hidden="true">${x.pic}</div>`;
  const [a, b] = spot(sc, x.w), h = x.set === "face" ? 150 : 110, w = h * 1.7;
  return `<div class="pic"><svg viewBox="${a - w / 2} ${Math.min(b - h / 2, 440 - h)} ${w} ${h}" role="img" aria-label="Picture with a red dot on the body part">${art(sc)}${dot(a, b, false, 5)}</svg></div>`;
}

/* ---------- Pages ---------- */
let ui = { view: "today", who: null, card: null, from: "today", form: {} }, quiz = null;
const chips = () => `<div class="who" role="group" aria-label="Who is learning">${active().map(p => `<button class="chip" data-do="who" data-id="${p.i}" aria-pressed="${p.i === ui.who}">${esc(p.n)}</button>`).join("")}<button class="chip" data-do="add" aria-label="Add a learner">+ Add</button></div>`;
let day = 0, week = 0;
// The words one learner worked on that day, and how far each had come by the end of it.
function dayWork(p, k) {
  const words = ALL.filter(x => { const m = p.w[x.w]; return m && [m[0], m[1], m[2], m[3], m[6], m[7], m[8], m[9]].includes(k); });
  const by = v => v && v <= k, did = f => words.filter(x => f(p.w[x.w])).length, set = SETS.find(s => p.s[s.id] === k);
  return { words, set, log: p.d[k], opened: did(m => by(m[0])), heard: did(m => by(m[1])), said: did(m => by(said(m))), checked: did(m => by(m[6])), read: did(m => by(read(m))), readChecked: did(m => by(m[8])), passed: did(m => by(m[2]) && by(m[3])) };
}
/* Completion rate: days with all ten words finished, out of the days that count. Days count from the learner's first day.
   Today, and that first day, count only if finished, and nothing counts after the last set is done. Weeks run Monday to Sunday. */
const GOALS = [70, 80, 90, 100];
let goal = 80; try { const g = +localStorage.getItem(KEY + "-goal"); if (GOALS.includes(g)) goal = g; } catch {}
const monthOf = (n, back) => { const d = new Date(n * 864e5), at = k => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back + k, 1) / 864e5; return [at(0), at(1) - 1]; };
function periods(t) { const mon = t - (t + 3) % 7; return [["This week", mon, mon + 6], ["Last week", mon - 7, mon - 1], ["This month", ...monthOf(t, 0)], ["Last month", ...monthOf(t, 1)]]; }
function rate(p, from, to, t) {
  const done = Object.values(p.s), begun = Math.min(...Object.keys(p.d).map(Number), ...done, ...Object.values(p.w).map(m => m[0] || Infinity)), start = done.includes(begun) ? begun : begun + 1;
  const last = Math.min(to, done.includes(t) ? t : t - 1, nextSet(p) ? Infinity : Math.max(...done)), first = Math.max(from, start), days = last - first + 1;
  if (!(days > 0)) return null;
  const n = new Set(done.filter(k => k >= first && k <= last)).size;
  return { n, days, pct: Math.round(n / days * 100), met: n / days * 100 >= goal, over: last === to || t > to };
}
const V = {
  family: () => {
    const t = today(), kids = active(); day = Math.min(day || t, t); week = Math.min(week || t, t);
    const days = Array.from({ length: 7 }, (_, i) => week - 6 + i), long = dayText(day, { weekday: "long", month: "long", day: "numeric" });
    const clock = m => new Date(2000, 0, 1, 0, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const cell = (p, k) => { const x = dayWork(p, k), v = x.set ? "Done" : x.words.length || x.log ? "Some" : "None"; return `<button class="cell ${v.toLowerCase()}" data-do="day" data-k="${k}" aria-pressed="${k === day}" aria-label="${esc(p.n)}, ${dayText(k, { month: "long", day: "numeric" })}: ${v}">${v === "None" ? "–" : v}</button>`; };
    if (!kids.length) return `<section class="band"><div class="in"><h1>Kids' progress</h1><p style="margin:14px 0 0">${settled ? cloud?.owner ? "No progress yet. Link the kids' device below, then let them do a word." : "Sign in below to see the kids' progress here." : "Loading the latest progress."}</p></div></section><section class="in plain">${account()}<p style="margin-top:28px"><button class="alt" data-do="tab" data-v="today">Open the word app</button></p></section>`;
    return `<section class="band"><div class="in"><h1>Kids' progress</h1><div class="grid"><div class="gh"><span></span>${days.map(k => `<span>${dayText(k, { weekday: "short" })}<br>${dayText(k, { day: "numeric" })}</span>`).join("")}</div>${kids.map(p => `<div><b>${esc(p.n)}</b>${days.map(k => cell(p, k)).join("")}</div>`).join("")}</div>
<div class="row"><button class="alt" data-do="week" data-n="-7">Earlier week</button>${week < t ? `<button class="alt" data-do="week" data-n="7">Later week</button>` : ""}</div><p style="margin-top:12px;font-size:15px">Done means all ten words of the day were finished. Tap a day to see the details.</p></div></section>
<section class="in plain"><h2>Completion rate</h2><p class="note">The share of days with all ten words finished. Today, and a child's very first day, count only if finished.</p>
<div class="pace" role="group" aria-label="Reward goal"><span>Reward goal</span>${GOALS.map(g => `<button data-do="goal" data-v="${g}" aria-pressed="${g === goal}">${g}%</button>`).join("")}</div>
<div class="kids" style="margin-bottom:30px">${kids.map(p => `<article><h3>${esc(p.n)}</h3><ul class="steps rates">${periods(t).filter(([, a, b]) => b >= t || rate(p, a, b, t)).map(([name, a, b]) => { const x = rate(p, a, b, t), f = k => dayText(k, { month: "short", day: "numeric" });
      return `<li><span>${name} <small>${f(a)} to ${f(b)}</small></span><b>${x ? x.pct + "%" : "–"}</b><span class="bar"><i style="width:${x ? x.pct : 0}%"></i></span><small>${x ? `${x.n} of ${x.days} ${x.days === 1 ? "day" : "days"} finished` : "No full day to count yet"}</small>${x ? `<small class="${x.met ? "good" : ""}">${x.met ? (x.over ? "Reward earned" : "On track") : (x.over ? "Goal not reached" : "Below goal so far")}</small>` : ""}</li>`; }).join("")}</ul></article>`).join("")}</div>
<h2>${day === t ? "Today, " : ""}${long}</h2><div class="kids">${kids.map(p => { const x = dayWork(p, day), l = x.log, n = nextSet(p), tick = v => v === day ? "✓" : v && v < day ? "Before" : "–";
      return `<article><h3>${esc(p.n)}</h3><p class="st">${x.set ? `Finished “${esc(x.set.name)}”` : x.words.length || l ? "Started, not finished" : day === t ? "Nothing yet today" : "No practice this day"}</p>
<p class="note">${l ? `Active from ${clock(l[0])} to ${clock(l[1])}. Quiz answers: ${l[2]} right, ${l[3]} wrong.${l[4] ? ` Reviewed ${l[4]}.` : ""}` : "No activity recorded."}</p>
${x.words.length ? `<ul class="steps">${[["Opened", x.opened], ["Listened", x.heard], [`Read the word${x.said ? `, ${x.checked} heard by the app` : ""}`, x.said], [`Read the sentence${x.read ? `, ${x.readChecked} heard by the app` : ""}`, x.read], ["Passed the quiz", x.passed]].map(([a, v]) => `<li>${a}<span>${v} of ${x.words.length}</span><span class="bar"><i style="width:${v / x.words.length * 100}%"></i></span></li>`).join("")}</ul><table><thead><tr><th>Word</th><th>Opened</th><th>Listened</th><th>Read</th><th>Quiz</th></tr></thead><tbody>${x.words.map(w => { const m = p.w[w.w]; return `<tr><td>${esc(w.w)}</td><td>${tick(m[0])}</td><td>${tick(m[1])}</td><td>${tick(said(m))}</td><td>${tick(m[2] && m[3] ? Math.max(m[2], m[3]) : 0)}</td></tr>`; }).join("")}</tbody></table>` : ""}
<div class="big"><p><b>${Object.values(p.w).filter(m => m[2] && m[3]).length}</b>words learned in all</p><p><b>${streak(p)}</b>days in a row</p><p><b>${Object.keys(p.s).length}</b>of ${SETS.length} sets finished</p></div><p class="note">${n ? `Next set: ${esc(n.name)}.` : "All sets are finished."}</p></article>`; }).join("")}</div>
<div style="margin-top:30px">${account()}</div><h2 style="margin-top:28px">Add a report by hand</h2>${paste()}<p class="note">${status()}</p></section>`;
  },
  start: () => `<section class="band"><div class="in"><div class="two"><div><h1>Ten words a day</h1><p style="margin:14px 0 4px">Learn ten English words every day. Tap each one, listen, read it aloud, then practice it. You start with your own face.</p>
<form data-form="add"><label for="name">Your first name or nickname</label><input id="name" maxlength="24" autocomplete="off" value="${esc(ui.form.name)}"><div class="row" style="margin-top:12px"><button class="go">Start learning</button>${active().length ? `<button type="button" class="alt" data-do="tab" data-v="today">Cancel</button>` : ""}</div></form></div>
<div class="fig" style="max-width:380px"><svg viewBox="70 70 220 370" role="img" aria-label="Drawing of a smiling teenager">${FACE}</svg></div></div></div></section>
<section class="in"><h2>Already started on another device?</h2><p class="note">Paste the progress code from that device to carry on here.</p>${paste()}<p class="note" style="margin-top:28px">Reading aloud uses the microphone. This app keeps no recordings. Your browser may send the sound to its own speech service to turn it into text.</p>${window.Sync ? `<p style="margin-top:12px"><button class="alt" data-do="tab" data-v="family">I am a parent</button></p>` : ""}</section>`,
  today: () => {
    const p = me(), s = currentSet(p), over = !!doneToday(p);
    if (!s) return `<section class="band"><div class="in"><div class="top">${chips()}</div><h1 style="margin:26px 0 12px">You finished all ${ALL.length} words</h1><p>Keep them fresh with a short review each day.</p><p style="margin-top:18px"><button class="go" data-do="review">Review 10 words</button></p></div></section>`;
    const [o, h, k, q, z] = tally(p, s), ready = o === 10 && k === 10 && z === 10 && (h === 10 || !canHear()), n = SETS.indexOf(s) + 1, old = Object.values(p.w).filter(m => m[3]).length;
    return `<section class="band day"><div class="in"><div class="top">${chips()}<b>${dayText(today(), { weekday: "long", month: "long", day: "numeric" })}</b></div>
<div class="two">${board(p, s)}<div><p><b>Day ${n} of ${SETS.length}</b></p><h1>${over ? "Done for today" : esc(s.name)}</h1>
<p style="margin-top:10px">${over ? "You learned all ten words. New words open tomorrow. 今天完成了，明天有新單字。" : o < 10 ? "Tap each word to open its card. 點每個單字，打開單字卡。" : ready ? "All ten are open. Now practice them. 十個單字都看過了，開始練習吧。" : "Read every word and every sentence aloud. 每個單字和句子都要大聲唸出來。"}</p>
<ul class="steps">${[["Opened", o], ["Listened", h], ["Read the word", k], ["Read the sentence", z], ["Practiced", q]].map(([t, v]) => `<li>${t}<span>${v} of 10</span><span class="bar"><i style="width:${v * 10}%"></i></span></li>`).join("")}</ul>
<div class="row">${over ? `<button class="go" data-do="review">Review older words</button><button class="alt" data-do="send">Copy today's report</button>` : `<button class="go" data-do="${ready ? "quiz" : "nextword"}">${ready ? q || s.words.some(x => p.w[x.w]?.[2]) ? "Continue practice" : "Start practice" : o ? "Next word" : "Start with the first word"}</button>${old >= 5 ? `<button class="alt" data-do="review">Review</button>` : ""}`}</div></div></div></div></section>
<section class="in"><p class="note">${status()}</p></section>`;
  },
  card: () => {
    const x = WORD[ui.card], s = SETS.find(s => s.id === x.set), i = s.words.indexOf(x), m = me().w[x.w];
    return `<section class="band">${`<div class="in card">${picture(x)}</div>`}</section><section class="in card plain"><p class="note">${esc(s.name)}, word ${i + 1} of 10</p><h1 class="word">${esc(x.w)}</h1><p class="zh" lang="zh-Hant">${x.zh}</p><p class="mean">${esc(x.mean)}</p>${speed()}
<div class="say"><h2>The word <span lang="zh-Hant">單字</span></h2><p id="heard" role="status">${sayText(m)}</p><div class="row">${canHear() ? `<button class="go" data-do="hear" id="hear">${m[1] ? "Listen again" : "Listen"}</button>` : `<p class="note">This browser has no English voice.</p>`}<button class="alt" data-do="saidit" id="saidit">Read it aloud</button></div></div>
<div class="say"><h2>The sentence <span lang="zh-Hant">句子</span></h2><p id="readmsg" role="status">${readText(m)}</p><div class="line" id="line"><small>Read this sentence <span lang="zh-Hant">請唸這句</span></small><p>${lineWords(x)}</p></div><div class="row">${canHear() ? `<button class="go" data-do="sentence" id="hear2">Listen</button>` : ""}<button class="alt" data-do="readit" id="readit">Read it aloud</button></div></div>
<label for="note">My notes <span lang="zh-Hant">我的筆記</span></label><input id="note" maxlength="80" autocomplete="off" placeholder="Anything that helps you remember" value="${esc(m[5])}">
<div class="nav"><button class="alt" data-do="back">All words</button><button class="go" data-do="after" id="after">${i < 9 ? "Next word" : "Finish"}</button></div></section>`;
  },
  quiz: () => {
    const q = quiz.list[quiz.at], x = WORD[q.w], a = quiz.answer, right = quiz.right;
    const total = quiz.list.length;
    const mean = `<p class="mean" style="font-size:22px;font-weight:600">${esc(x.mean)}</p><p class="zh" lang="zh-Hant">${x.zh}</p>`;
    const body = q.t === "type" ? `${mean}<p class="eg">${esc(x.eg).replace(/\*(.+?)\*/, a == null ? `<b>${esc(x.w[0])}${" _".repeat(x.w.length - 1)}</b>` : "<b>$1</b>")}</p><form data-form="spell"><label for="spell">Type the word <span lang="zh-Hant">拼出單字</span></label><input id="spell" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" ${a != null ? `readonly class="${right ? "yes" : "no"}" value="${esc(a)}"` : ""}>${a == null ? `<div class="nav"><button class="go">Check</button></div>` : ""}</form>`
      : `${q.t === "hear" ? `<p class="mean" style="font-weight:600">Listen, then choose the word you hear. <span lang="zh-Hant">聽發音，選出正確的單字。</span></p><button class="go" data-do="play" id="play">Play the word</button>${speed()}` : mean}<div class="opts">${q.o.map(w => `<button data-do="pick" data-w="${esc(w)}" ${a != null ? "disabled" : ""} class="${a == null ? "" : w === x.w ? "yes" : w === a ? "no" : ""}">${esc(w)}</button>`).join("")}</div>`;
    return `<section class="band"><div class="in card"><div class="top"><b>${quiz.review ? "Review" : "Practice"}</b><span>${quiz.at + 1} of ${total}</span></div><div class="bar" style="margin-top:10px"><i style="width:${(quiz.at + (a != null)) / total * 100}%"></i></div>${q.t === "hear" && a == null ? "" : picture(x)}</div></section>
<section class="in card plain">${body}<p class="fb ${right ? "good" : ""}" role="status">${a == null ? "" : right ? "Correct" : `The answer is “${esc(x.w)}”. You will see it again.`}</p><div class="nav"><button class="alt" data-do="back">Stop</button>${a != null ? `<button class="go" id="cont" data-do="cont">Continue</button>` : ""}</div></section>`;
  },
  words: () => { const p = me(); return `<section class="band"><div class="in"><div class="top">${chips()}</div><h1 style="margin-top:22px">Word list</h1><p>${SETS.length} days, ${ALL.length} words. Tap a word you have opened to see it again.</p></div></section><section class="in">${SETS.map((s, i) => `<div class="set"><h2>Day ${i + 1}. ${esc(s.name)}</h2><p>${p.s[s.id] ? "Finished " + dayText(p.s[s.id], { month: "long", day: "numeric" }) : s === currentSet(p) ? "Open now" : "Not open yet"}</p><div class="ws">${s.words.map(x => p.w[x.w]?.[0] ? `<button data-do="open" data-w="${esc(x.w)}">${esc(x.w)}</button>` : `<span>${esc(x.w)}</span>`).join("")}</div></div>`).join("")}</section>`; },
  progress: () => {
    const p = me(), s = currentSet(p), t = today(), hard = Object.entries(p.w).filter(([, m]) => m[4]).sort((a, b) => b[1][4] - a[1][4]).slice(0, 8), days = Array.from({ length: 14 }, (_, i) => t - 13 + i);
    const clock = m => new Date(2000, 0, 1, 0, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), y = v => v === t ? "Today" : v ? dayText(v, { month: "short", day: "numeric" }) : "Not yet", d = p.d[t];
    return `<section class="band"><div class="in"><div class="top">${chips()}</div><h1 style="margin-top:22px">${esc(p.n)}'s progress</h1><div class="big"><p><b>${Object.values(p.w).filter(m => m[2] && m[3]).length}</b>words learned</p><p><b>${streak(p)}</b>days in a row</p><p><b>${Object.keys(p.s).length}</b>of ${SETS.length} sets finished</p></div>
<p>${d ? `Today: active from ${clock(d[0])} to ${clock(d[1])}, ${d[2]} right and ${d[3]} wrong answers${d[4] ? `, ${d[4]} words reviewed` : ""}.` : "Nothing practiced yet today."}</p></div></section>
<section class="in plain">${s ? `<h2>${esc(s.name)}, word by word</h2><table><thead><tr><th>Word</th><th>Opened</th><th>Listened</th><th>Read aloud</th><th>Practiced</th></tr></thead><tbody>${s.words.map(x => { const m = p.w[x.w] || []; return `<tr><td>${esc(x.w)}</td><td>${y(m[0])}</td><td>${y(m[1])}</td><td>${y(said(m))}${m[7] && !m[6] ? "<br><small>not checked</small>" : ""}</td><td>${y(m[2] && m[3] ? Math.max(m[2], m[3]) : 0)}</td></tr>`; }).join("")}</tbody></table>` : ""}
<h2>Words learned each day, last 14 days</h2><div class="days">${days.map(k => { const n = passed(p, k); return `<div title="${dayText(k, { month: "short", day: "numeric" })}">${n || ""}<i class="${n ? "" : "zero"}" style="height:${Math.min(n, 10) * 8}%"></i>${dayText(k, { day: "numeric" })}</div>`; }).join("")}</div>
${hard.length ? `<h2>Words to practice more</h2><div class="ws" style="margin-bottom:26px">${hard.map(([w, m]) => `<button data-do="open" data-w="${esc(w)}">${esc(w)}, ${m[4]} ${m[4] > 1 ? "mistakes" : "mistake"}</button>`).join("")}</div>` : ""}
${cloud?.owner || active().length > 1 ? `<h2>All kids together</h2><p style="margin:10px 0 28px"><button class="go" data-do="tab" data-v="family">Open the dashboard</button></p>` : ""}${linkBox()}<h2>Send or move this progress</h2><p class="note">${status()} The report holds today's result and a progress code. Send it to a parent, or paste it on another device to carry on there.</p><p><button class="go" data-do="send">Copy report and code</button></p><textarea id="out" rows="4" readonly hidden style="margin-top:12px" aria-label="Report and code"></textarea>
<h2 style="margin-top:30px">Add progress from another device</h2>${paste()}
<p style="margin-top:34px"><button class="alt" data-do="${ui.sure ? "remove" : "sure"}">${ui.sure ? `Yes, remove ${esc(p.n)} and all progress` : `Remove ${esc(p.n)}`}</button></p></section>`;
  }
};
// Parent: sign in, and link the kids' device. Kids never sign in.
const account = () => !window.Sync ? "" : cloud?.owner ? `<h2>Link a kids' device</h2><p class="note">On the kids' device, open this app, tap Progress, and type this code under "Send progress to a parent". You do it once for each device.</p><p class="word" style="font-size:34px;letter-spacing:.04em" id="linkcode">${esc(cloud.code || "…")}</p><p class="note">${cloud.devices === 1 ? "1 device is linked." : `${cloud.devices || 0} devices are linked.`} Keep the code private.</p><div class="row"><button class="alt" data-do="unlink">${ui.sure ? "Yes, disconnect every device" : "Disconnect devices and change the code"}</button><button class="alt" data-do="signout">Sign out</button></div>${problem ? `<p class="fb" role="alert">${problem}</p>` : ""}` : `<h2>For the parent</h2><p class="note">Sign in with your own Google account to see progress from the kids' device. Kids do not need this.</p><button class="go" data-do="signin">Sign in with Google</button>${problem ? `<p class="fb" role="alert">${problem}</p>` : ""}`;
const linkBox = () => !window.Sync || cloud?.owner ? "" : cloud?.linked ? `<h2>Send progress to a parent</h2><p class="note" style="margin-bottom:28px">This device is linked. Progress goes to your parent's dashboard by itself.</p>` : `<h2>Send progress to a parent</h2><form data-form="link" style="margin-bottom:28px"><label for="link">Code from the parent's dashboard</label><input id="link" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false"><p style="margin-top:10px"><button class="go">Link this device</button></p></form>`;
const paste = () => `<form data-form="paste" class="plain"><label for="code">Report or progress code</label><textarea id="code" rows="3">${esc(ui.form.code)}</textarea><p style="margin-top:10px"><button class="go">Add progress</button></p></form>`;
const status = () => cloud?.linked && saves ? (late ? "Saved on this device. It will reach the dashboard when the internet is back." : "Saved on this device and sent to the parent's dashboard.") : saves ? "Progress is saved in this browser, on this device." : "This browser is not saving progress. Copy the report before you close the page.";
function draw(focus, stay) {
  if (!me() || me().g[1]) ui.who = active()[0]?.i || null;
  if (!ui.who && ui.view !== "family") ui.view = "start";
  if ((location.hash === "#family") !== (ui.view === "family")) location.hash = ui.view === "family" ? "family" : "today";
  if ((ui.view === "quiz" && !quiz) || (ui.view === "card" && !WORD[ui.card])) ui.view = "today";
  if (ui.view === "card") { mark(me(), ui.card); reading++; hush(); }
  app.innerHTML = V[ui.view]();
  $("#menu").hidden = !ui.who || (ui.view === "family"); document.body.style.paddingBottom = $("#menu").hidden ? "0" : "";
  $("#menu").innerHTML = [["today", "Today"], ["words", "Word list"], ["progress", "Progress"], ...(cloud?.owner || active().length > 1 || ui.view === "family" ? [["family", "Dashboard"]] : [])].map(([v, t]) => `<button data-do="tab" data-v="${v}" ${v === ui.view || (v === "today" && ["card", "quiz"].includes(ui.view)) ? 'aria-current="page"' : ""}>${t}</button>`).join("");
  if (!stay) { scrollTo(0, 0); $("#toast").textContent = ""; }
  if (ui.view === "card") cardButtons();
  if (focus) $(focus)?.focus({ preventScroll: true });
  try { localStorage.setItem(KEY + "-who", ui.who || ""); } catch {}
}
function report(p) {
  const s = currentSet(p), [o, h, k, q, z] = s ? tally(p, s) : [10, 10, 10, 10, 10], checked = s ? s.words.filter(x => p.w[x.w]?.[6]).length : 10;
  const bytes = new TextEncoder().encode(JSON.stringify(p)); let b = ""; bytes.forEach(c => { b += String.fromCharCode(c); });
  return `${p.n}, ${dayText(today(), { weekday: "long", month: "long", day: "numeric" })}\n${s ? `${s.name}: opened ${o} of 10, listened ${h} of 10, read ${k} of 10 words aloud (${checked} heard by the app), read ${z} of 10 sentences, practiced ${q} of 10` : "All sets finished"}\nWords learned today: ${passed(p, today())}. Days in a row: ${streak(p)}.\nCode: TENWORDS.${btoa(b)}.`;
}
function startQuiz(review) {
  const p = me(); let list;
  const choose = x => ({ w: x.w, t: canHear() && Math.random() < .5 ? "hear" : "choose", o: shuffle([x.w, ...shuffle(SETS.find(s => s.id === x.set).words.filter(y => y !== x)).slice(0, 3).map(y => y.w)]) });
  if (review) {
    const old = shuffle(ALL.filter(x => p.w[x.w]?.[3])).sort((a, b) => p.w[b.w][4] - p.w[a.w][4]);
    list = shuffle([...old.slice(0, 4), ...shuffle(old.slice(4)).slice(0, 6)]).map((x, i) => i % 2 ? { w: x.w, t: "type" } : choose(x));
  } else { const s = nextSet(p); list = [...shuffle(s.words.filter(x => !p.w[x.w]?.[2])).map(choose), ...shuffle(s.words.filter(x => !p.w[x.w]?.[3])).map(x => ({ w: x.w, t: "type" }))]; }
  if (!list.length) { finish(p); save(p); return go("today"); }
  last = ""; quiz = { list, at: 0, review, answer: null }; go("quiz", list[0].t === "type" ? "#spell" : null);
}
function answer(a) {
  if (quiz.answer != null) return;
  const p = me(), q = quiz.list[quiz.at], m = mark(p, q.w); quiz.answer = a; quiz.right = a.trim().toLowerCase() === q.w;
  if (quiz.right) { if (!quiz.review) { const k = q.t === "type" ? 3 : 2; m[k] = m[k] || today(); } } else { m[4]++; quiz.list.push({ ...q, o: q.o && shuffle(q.o) }); }
  touch(p, quiz.right, !quiz.right, quiz.review && quiz.right); if (!quiz.review) finish(p); save(p); draw("#cont", true);
}
const go = (v, f) => { hush(); ui.view = v; ui.sure = false; draw(f); };
const open = w => { const p = me(), m = mark(p, w); m[0] = m[0] || today(); touch(p); save(p); ui.card = w; miss = { word: 0, line: 0 }; got = new Set(); heard2 = false; last = ""; go("card"); };
const DO = {
  tab: e => { quiz = null; go(e.dataset.v); }, who: e => { ui.who = e.dataset.id; go(ui.view); }, add: () => go("start", "#name"),
  open: e => { ui.from = ui.view; open(e.dataset.w); }, back: () => { const f = ui.view === "card" ? ui.from : "today"; quiz = null; go(f); },
  nextword: () => { const p = me(), s = nextSet(p), x = s.words.find(x => !p.w[x.w]?.[0]) || s.words.find(x => (canHear() && !p.w[x.w]?.[1]) || !said(p.w[x.w]) || !read(p.w[x.w])) || s.words[0]; ui.from = "today"; open(x.w); },
  hear: () => { reading++; hush(); const p = me(), m = mark(p, ui.card); speak(ui.card); m[1] = m[1] || today(); touch(p); save(p); $("#hear").textContent = "Listen again"; cardText(); },
  saidit: () => readIt("word"), readit: () => readIt("line"),
  sentence: () => { reading++; hush(); heard2 = true; cardText(); speak(WORD[ui.card].eg.replace(/\*/g, "")); },
  after: () => { const s = SETS.find(s => s.id === WORD[ui.card].set), x = s.words[s.words.findIndex(x => x.w === ui.card) + 1]; x ? open(x.w) : go(ui.from); },
  // Changing the speed plays the last word or sentence again, so the difference is heard at once.
  pace: e => { pace = +e.dataset.v; try { localStorage.setItem(KEY + "-pace", pace); } catch {} document.querySelectorAll('[data-do="pace"]').forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === pace)); if (last && !rec) speak(last); },
  goal: e => { goal = +e.dataset.v; try { localStorage.setItem(KEY + "-goal", goal); } catch {} draw(`[data-do="goal"][data-v="${goal}"]`, true); },
  day: e => { day = +e.dataset.k; draw(`.cell[data-k="${day}"]`, true); }, week: e => { week = Math.min(today(), week + +e.dataset.n); day = week; draw(null, true); },
  quiz: () => startQuiz(false), review: () => startQuiz(true), play: () => speak(quiz.list[quiz.at].w), pick: e => answer(e.dataset.w),
  cont: () => { quiz.at++; quiz.answer = null; last = ""; if (quiz.at >= quiz.list.length) { const r = quiz.review; quiz = null; go("today"); say2(r ? "Review finished." : "All ten words practiced. Well done."); } else draw(quiz.list[quiz.at].t === "type" ? "#spell" : null); },
  send: async () => { const t = report(me()); try { await navigator.clipboard.writeText(t); say2("Copied. Paste it in a message."); } catch { if (ui.view !== "progress") go("progress"); const o = $("#out"); o.hidden = false; o.value = t; o.focus(); o.select(); say2("Select all of the text and copy it."); } },
  signin: async () => { problem = ""; try { await Sync.signIn(); } catch (e) { if (/popup-closed|cancelled-popup/.test(e?.code)) return; problem = /popup-blocked/.test(e?.code) ? "The browser blocked the sign-in window. Allow pop-ups for this page and try again." : "Sign-in did not work. Open this page in Chrome and try again."; draw(null, true); } },
  signout: () => { Sync.signOut(); },
  unlink: async () => { if (!ui.sure) { ui.sure = true; return draw(null, true); } ui.sure = false; try { await cloud.reset(); say2("Every device is disconnected. Use the new code to link again."); } catch { say2("That did not work. Try again."); } draw(null, true); },
  sure: () => { ui.sure = true; draw(null, true); }, remove: () => { const p = me(); p.g = [p.g[0] + 1, 1]; save(p); ui.who = null; go("today"); }
};
const FORM = {
  link: async () => { const v = $("#link").value; try { await cloud.link(v); pushAll(); draw(null, true); say2("Linked. Progress now goes to your parent."); } catch (e) { say2(e?.code === "permission-denied" ? "That code is not right. Check it on the parent's dashboard." : "Could not link. Check the internet connection and try again."); } },
  add: () => { const n = $("#name").value.trim(); if (!n) return $("#name").focus(); const p = { i: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n, g: [0, 0], s: {}, d: {}, w: {} }; people[p.i] = p; save(p); ui.who = p.i; ui.form = {}; go("today"); },
  spell: () => { const v = $("#spell").value; if (v.trim()) answer(v); },
  paste: () => {
    const m = $("#code").value.replace(/\s+/g, "").match(/TENWORDS\.([A-Za-z0-9+/=]+)/); let c = null;
    try { c = clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), x => x.charCodeAt(0))))); } catch {}
    if (!c) return say2("That code is not complete. Copy the whole report and try again.");
    const same = people[c.i] || active().find(p => p.n.trim().toLowerCase() === c.n.trim().toLowerCase()); if (same) c.i = same.i;
    c.g = [Math.max(c.g[0], (same?.g[0] || 0)) + (same?.g[1] ? 1 : 0), 0];
    people[c.i] = merge(same, c); save(people[c.i]); ui.who = c.i; ui.form = {}; go(ui.view === "family" ? "family" : "progress"); say2(`Added ${c.n}'s progress.`);
  }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) DO[b.dataset.do](b); });
document.addEventListener("submit", e => { e.preventDefault(); FORM[e.target.dataset.form]?.(); });
document.addEventListener("input", e => { const t = e.target; if (t.id === "note") { const p = me(); mark(p, ui.card)[5] = t.value; save(p); } else if (["name", "code"].includes(t.id)) ui.form[t.id] = t.value; });
let seen = today(); document.addEventListener("visibilitychange", () => { if (!document.hidden && seen !== today()) { seen = today(); quiz = null; day = week = 0; go(ui.view === "family" ? "family" : "today"); } });

addEventListener("hashchange", () => { const f = location.hash === "#family"; if (f !== (ui.view === "family")) { quiz = null; go(f ? "family" : "today"); } });
readLocal(); try { ui.who = localStorage.getItem(KEY + "-who"); } catch {}
if (location.hash === "#family") ui.view = "family";
draw(); connect();
}
