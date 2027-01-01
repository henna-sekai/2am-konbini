import {createBattle, step, hash, untilHit, nextHit, moveOf, BTN, RULES, TPS} from "./core/sim.js";
import {CHARS, YOKAI} from "./core/chars.js";
import {createYokaiAI, yokaiInput, createClerkAI, clerkInput} from "./core/ai.js";
import {createRecorder, record, play} from "./core/replay.js";
import {Stage} from "./view/stage.js"; import {Fx, COL, shape, icon} from "./view/fx.js"; import {INFO} from "./view/yokai.js"; import {drawCard} from "./view/card.js";
import {sfx, unlock, setMuted, music} from "./view/audio.js";
import reiUrl from "../assets/rei.jpg";

const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; };
const DEBUG = location.hash === "#debug", KEY = "kbbattle_v1";
const store = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 保存できない環境でも遊べる */ } return {d, save() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 同上 */ } }}; })();
store.d.best = store.d.best || {};

let stage, fx;
try { stage = new Stage($("gl")); fx = new Fx($("fx")); } catch (e) { $("err").textContent = "この端末では3Dの画面（WebGL）を開けませんでした。ブラウザを最新にするか、別のブラウザでお試しください。"; show("err"); throw e; }
fx.calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
$("faceL").src = reiUrl;
document.querySelectorAll(".t canvas").forEach((c, a) => { const g = c.getContext("2d"); shape(g, a, 60, 60, 50); g.fillStyle = "rgba(23,17,26,.88)"; g.fill(); icon(g, a, 60, a === 2 ? 69 : 60, a === 2 ? 30 : 37); });

// ---------------------------------------------------------------- 画面の大きさ
let dpr = Math.min(devicePixelRatio || 1, 2);
function layout() {
  const w = innerWidth, h = innerHeight, inGame = !$("pad").hidden, port = h > w; const pad = inGame ? $("pad").offsetHeight : 0;
  document.documentElement.style.setProperty("--pad", pad + "px"); let top = 62, bottom = port ? (pad || h * .22) : Math.min(h * .1, 60); if (!inGame && port) { top = h * .3; bottom = h * .25; }
  stage.resize(w, h, dpr, top, bottom); fx.resize(w, h, dpr);
}
addEventListener("resize", layout); addEventListener("orientationchange", () => setTimeout(layout, 120));

// ---------------------------------------------------------------- 入力 → 5 ボタンのビットだけにする
const held = new Map(); let latch = 0;
const mask = () => { let m = 0; for (const b of held.values()) m |= b; return m; };
const down = (id, b) => { held.set(id, b); latch |= b; tutPress(b); document.querySelector(`#pad [data-b="${b}"]`).classList.add("on"); sfx("tap"); };
const up = id => { const b = held.get(id); if (b === undefined) return; held.delete(id); if (!(mask() & b)) document.querySelector(`#pad [data-b="${b}"]`).classList.remove("on"); };
const dropAll = () => { for (const id of [...held.keys()]) up(id); latch = 0; };
document.querySelectorAll("#pad button").forEach(b => { b.addEventListener("pointerdown", e => { e.preventDefault(); unlock(); down("p" + e.pointerId, +b.dataset.b); try { b.setPointerCapture(e.pointerId); } catch (x) { /* 合成イベント */ } }); b.addEventListener("contextmenu", e => e.preventDefault()); });
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) addEventListener(ev, e => up("p" + e.pointerId), true);
const KEYS = {KeyJ: 1, KeyK: 2, KeyL: 4, Digit1: 1, Digit2: 2, Digit3: 4, ArrowLeft: 1, ArrowUp: 2, ArrowRight: 4, Space: 8, ArrowDown: 8, KeyS: 8, Enter: 16, KeyF: 16};
addEventListener("keydown", e => { if (mode !== "play") return; if (e.code === "Escape" || e.code === "KeyP") { paused ? resume() : pause(); return; } const b = KEYS[e.code]; if (!b || paused) return; if (document.activeElement && document.activeElement.id === "bSkip" && b >= 8) return; e.preventDefault(); if (!e.repeat) { unlock(); down(e.code, b); } });
addEventListener("keyup", e => up(e.code)); addEventListener("blur", dropAll);
document.addEventListener("visibilitychange", () => { if (document.hidden) { dropAll(); if (mode === "play" && !paused) pause(); } });

// ---------------------------------------------------------------- 試合
let mode = "title", paused = false, S = null, ai = null, bot = null, rec = null, foe = "tofu", seed = 1, acc = 0, slow = 1, tut = null, pending = false, endT = 0, hud = null, last = null, big = 0, fakeNow = false;
const info = () => INFO[foe];
function newBattle(id, sd) { foe = id; seed = sd >>> 0 || 1; S = createBattle({left: "rei", right: id}); ai = createYokaiAI(seed, {level: store.d.expert ? 2 : 1}); rec = createRecorder("rei", id, seed); stage.setYokai(id); fx.clear(); fx.say = null; pending = false; acc = 0; slow = 1; endT = 0; big = 0; hud = {l: 1, ld: 1, r: 1, rd: 1, combo: 0, full: false}; $("combo").textContent = ""; }
function begin(id, {tutorial = false, sd = Date.now()} = {}) {
  for (const k of ["title", "select", "result", "cardv", "pause"]) show(k, false); newBattle(id, sd); bot = null; mode = "play"; paused = false; dropAll(); tut = tutorial ? {step: 0, wait: false} : null; show("hud"); show("pad"); show("bPause"); $("nameR").textContent = info().name; show("coach", false); setDim(0); layout(); stage.zoom = .5;
  fx.word(tutorial ? "れんしゅう" : info().name, {y: innerHeight * .33, size: 50, life: 1.05, edge2: info().color}); if (!tutorial) fx.word("ご来店！", {y: innerHeight * .33 + 62 * fx.u, size: 34, life: 1.05, fill: "#ffe14a"}); music(true); if (document.activeElement) document.activeElement.blur();
}
function pause() { if (mode !== "play" || S.phase === "over") return; paused = true; dropAll(); show("pause"); $("bResume").focus(); }
function resume() { paused = false; show("pause", false); acc = 0; document.activeElement.blur(); }

const yokaiHead = () => stage.headPos();
function onEvent(e) {
  const quiet = mode !== "play", mine = e.by === 0, [fxX, fxY] = stage.focus(), W = innerWidth, H = innerHeight; const w = (...a) => { if (!quiet) fx.word(...a); }, s = (...a) => { if (!quiet) sfx(...a); };
  switch (e.k) {
    case "start": w("接客開始！", {y: H * .36, size: 52, life: .6, fill: "#ffe14a"}); break;
    case "charge": if (!quiet) fx.bubble(info().lines[e.id], 86, store.d.expert ? -1 : e.attr); s("charge", e.attr); break;
    case "feint": if (!quiet) fx.bubble("…と見せて！", 86, store.d.expert ? -1 : e.attr); s("feint"); w("フェイント！", {y: fxY - 90 * fx.u, size: 26, life: .5, fill: "#d8b4fe", key: "f"}); break;
    case "strike": s("strike"); break;
    case "big": if (!quiet) { fx.banner(info().big); fx.bubble(info().bigLine, 86, -1); } s("big"); stage.shake = .5; stage.zoom = .6; break;
    case "fake": w("おどし！", {y: fxY - 80 * fx.u, size: 30, life: .45, fill: "#d8b4fe", key: "f"}); break;
    case "tech": stage.use(String(e.attr), ""); s("tech"); break;
    case "whiff": w("早い！", {y: fxY + 84 * fx.u, size: 30, life: .5, fill: "#b9c2d8", key: "j"}); s("whiff"); break;
    case "counter": {
      const col = COL[e.attr], name = ["レシート", "スキャン", "ルール"][e.attr]; stage.use(String(e.attr), "hit"); stage.pain = 1; stage.shake = Math.max(stage.shake, e.perfect ? .75 : .5); stage.zoom = e.perfect ? .9 : .4;
      if (!quiet) { fx.spark(fxX, fxY, col, e.perfect); fx.burst(fxX, fxY, e.perfect ? 26 : 14, e.attr === 0 ? ["#fffdf6", "#fffdf6", "#ffd6d0"] : [col, "#fff"], {kind: e.attr === 0 ? "paper" : "sq"}); if (e.perfect) { fx.flash = .09; fx.flashC = "#fff"; fx.speed = .28; } navigator.vibrate && !fx.calm && navigator.vibrate(e.perfect ? 30 : 15); }
      s(e.perfect ? "perfect" : "counter", e.attr);
      w(e.perfect ? "神対応！" : name + "！", {y: fxY - 92 * fx.u, size: e.perfect ? 66 : 46, rot: -.07, fill: e.perfect ? "#ffe14a" : "#fff", edge2: col, life: .75, key: "j"}); if (e.of > 1) w(`${[9, 18, 27, 36, 41][e.n - 1]} / 41回`, {y: fxY + 92 * fx.u, size: 40, life: .5, edge2: COL[1], key: "n"});
      if (e.last && S.f[1].st === "open") w("スキあり！ 3つの技をつなげ", {y: H * .2, size: 23, life: 1, fill: "#fff", edge2: "#2a9a55", key: "o", rise: 0}); dmgNum(e.dmg); break; }
    case "follow": stage.use(String(e.attr), "follow"); stage.pain = .8; stage.shake = Math.max(stage.shake, e.trio ? .9 : .35); if (!quiet) { fx.spark(fxX + (e.n - 2) * 46 * fx.u, fxY - (e.n % 2) * 28 * fx.u, COL[e.attr], e.trio); fx.burst(fxX, fxY, e.trio ? 34 : 9, [COL[e.attr], "#fff", "#ffe14a"]); if (e.trio) { fx.flash = .1; fx.flashC = "#fff"; fx.speed = .35; stage.zoom = 1; } }
      s(e.trio ? "trio" : "follow", e.n); w(e.trio ? "三段接客！！" : e.same ? "同じ技…" : e.weak ? "弱点！" : ["", "一礼！", "二礼！", "会計！"][e.n], {y: fxY - 92 * fx.u, size: e.trio ? 60 : 38, rot: .05 * (e.n % 2 ? 1 : -1), fill: e.trio || e.weak ? "#ffe14a" : e.same ? "#b9c2d8" : "#fff", edge2: e.trio ? "#d8262e" : COL[e.attr], life: e.trio ? .9 : .4, key: "j"}); dmgNum(e.dmg); break;
    case "hit": stage.reiHurt = 1; stage.shake = e.big ? 1.15 : .9; stage.zoom = .5; if (!quiet) { fx.flash = .13; fx.flashC = "#ff2a1f"; fx.spark(W * .5, H * .55, "#ff4a3a", true); navigator.vibrate && !fx.calm && navigator.vibrate([40, 30, 60]); } s("hit");
      w(e.wrong ? "技がちがう！" : e.broke ? "ガード不可！" : "クレーム！", {y: H * .5, size: 46, rot: -.06, fill: "#fff", edge: "#8f1409", life: .7, key: "j"}); w("-" + e.dmg, {x: 62, y: 104, size: 30, fill: "#ff8a6b", life: .7}); break;
    case "guard": stage.use("guard", "hit"); stage.shake = .3; s("guard"); w("ガード", {y: fxY + 80 * fx.u, size: 30, life: .35, fill: "#d9f5e3", key: "j"}); break;
    case "just": stage.use("guard", "hit"); stage.zoom = .5; s("just"); w("ジャストガード！", {y: fxY - 80 * fx.u, size: 40, life: .6, fill: "#9dffc2", edge2: "#2a9a55", key: "j"}); break;
    case "super": pending = true; if (quiet) { pending = false; stage.pain = 1; break; } s("super"); fx.say = null; fx.cutin(() => { pending = false; stage.pain = 1; stage.shake = 1.4; stage.zoom = 1; fx.flash = .2; fx.flashC = "#fff"; fx.speed = .5; fx.spark(fxX, fxY, "#2a9a55", true); fx.burst(fxX, fxY, 46, ["#2a9a55", "#f08030", "#fff"], {pow: 640, life: 1}); sfx("superhit"); fx.word(e.back ? "大技返し！！" : "接客、完了。", {y: fxY - 92 * fx.u, size: e.back ? 62 : 50, fill: "#ffe14a", edge2: "#2a9a55", life: 1, key: "j"}); dmgNum(e.dmg); }); break;
    case "over": if (!quiet) { slow = pending ? 1 : .3; endT = 0; const win = e.winner === 0; fx.say = null; music(false); if (pending) break; fx.flash = .2; fx.flashC = win ? "#fff" : "#000"; if (win) { stage.shake = 1.2; fx.burst(fxX, fxY, 60, ["#ffe14a", "#fff", "#2a9a55"], {pow: 700, life: 1.3}); } } break;
  }
  void mine;
}
const dmgNum = n => { if (mode !== "play") return; const [x, y] = yokaiHead(); fx.word(String(n), {x: Math.min(innerWidth - 50, x + 88 * fx.u), y: y + 40, size: n > 10 ? 50 : 34, life: .7, rise: 40, fill: "#fff", edge: "#8f1409"}); };

// ---------------------------------------------------------------- 1 tick
function tick() {
  let a = mask() | latch, b = 0; latch = 0;
  if (tut) { const t = tutTick(a); if (!t) return; [a, b] = t; } else b = yokaiInput(ai, S, 1);
  if (bot) a = clerkInput(bot, S, 0);
  if (!tut) record(rec, a, b); step(S, [a, b]);
  const g = S.f[0]; if (g.st === "guard" && g.t === 0) stage.use("guard", "");
  for (const e of S.ev) onEvent(e);
}

// ---------------------------------------------------------------- 練習: 本番と同じルールを、止めながら進める
const coach = h => { $("coachT").innerHTML = h; show("coach", !!h); };
const setDim = (ok, hint = 0) => document.querySelectorAll("#pad button").forEach(b => { b.classList.toggle("dim", !!ok && !(ok & +b.dataset.b)); b.classList.toggle("hint", !!(hint & +b.dataset.b)); });
let tutIn = 0;
function tutPress(b) { if (tut && tut.wait && (tut.ok & b)) { tut.wait = false; tutIn = b; setDim(0); coach(""); } }
const tutStop = (ok, html) => { tut.wait = true; tut.ok = ok; setDim(ok, ok); coach(html); };
function tutTick(a) {
  const me = S.f[0], o = S.f[1]; if (tut.wait) return null; me.hp = 100; o.gauge = 0; S.clock = RULES.clock; if (tut.step < 4) o.hp = CHARS[foe].hp; const inp = tutIn; tutIn = 0;
  // ヒットストップ中は下へ進まないので、できごとは先に見る
  if (tut.step === 2) for (const e of S.ev) { if (e.k === "counter") { tut.step = 3; tut.gap = -40; coach("その調子！ 迷ったら<b>ガード</b>。<br>でも<b>大技</b>は、正しい技でしか返せない"); setTimeout(() => { if (tut && tut.step === 3) tutEnd(); }, DEBUG ? 50 : 3200); } else if (e.k === "hit") coach(e.wrong ? "おしい！ <b>色と形</b>を見て。もう一回" : "輪が<b>重なる瞬間</b>に。もう一回"); else if (e.k === "whiff") coach("ちょっと早い！ <b>重なるまで</b>待って"); }
  if (S.phase !== "fight" || S.freeze) { if (inp) { tutIn = inp; } return [0, 0]; }
  const attack = m => o.st === "idle" && ++tut.gap > 40 ? 1 << m : 0; tut.gap = o.st === "idle" ? tut.gap || 0 : 0;
  if (tut.step === 0) { if (o.st === "charge" && o.t === 6) coach("お客様が<b>赤い■</b>で、ねだってきた！"); if (o.st === "strike" && untilHit(o) === 4 && !inp) { tutStop(1, "輪が重なった！ 同じ色と形の<br><b>■レシート</b>をタップ！"); return null; } if (inp) { tut.step = 1; tut.n = 0; return [inp, 0]; } return [0, attack(0)]; }
  if (tut.step === 1) { if (o.st === "open" && me.st === "idle" && !inp) { const left = 7 & ~me.used; tutStop(left, tut.n ? `いいぞ！ のこり<b>${3 - tut.n}つ</b>。ちがう技を！` : "はね返した！ <b>スキあり</b>。<br>ちがう技を<b>3つ</b>つなげよう"); return null; } if (inp) { tut.n++; if (tut.n === 3) { tut.step = 2; tut.gap = -50; } return [inp, 0]; } return [0, 0]; }
  if (tut.step === 2) {          // 止めずに、自力で
    if (!tut.live) { tut.live = true; coach("つぎは自力で！ <b>重なる瞬間</b>に、<br>同じ色と形の技を"); }
    if (tut.step === 2) { tut.m = tut.m || 1; if (o.st === "recover" && o.t === 1) tut.m = tut.m === 1 ? 2 : 1; return [a & 15, attack(tut.m)]; }
  }
  return [a & 15, 0];
}
function tutEnd() { store.d.tut = 1; store.save(); coach(""); setDim(0); tut = null; begin("tofu"); }
$("bSkip").onclick = () => tutEnd();

// ---------------------------------------------------------------- 結果
function judge() {
  const f = S.f[0], win = S.winner === 0, sec = Math.ceil(S.clock / TPS); const score = Math.round((win ? 3000 : 0) + f.hp * 40 + f.perfect * 250 + f.maxCombo * 120 + f.supers * 300 + (win && S.how === "ko" ? sec * 60 : 0)) * (store.d.expert ? 2 : 1);
  const rank = !win ? "C" : f.hp >= 75 && f.perfect >= 5 ? "S" : f.hp >= 45 ? "A" : "B"; return {win, sec, score, rank, title: {S: "深夜の伝説店員", A: "たよれる夜勤", B: "ぎりぎり閉店回避", C: "研修中の新人"}[rank], f};
}
function finish() {
  const r = judge(), id = foe, old = store.d.best[id] || {score: 0, wins: 0, rank: ""}, isNew = r.score > old.score, order = " CBAS"; store.d.best[id] = {score: Math.max(old.score, r.score), wins: old.wins + (r.win ? 1 : 0), rank: !old.rank || order.indexOf(r.rank) > order.indexOf(old.rank) ? r.rank : old.rank}; store.d.plays = (store.d.plays || 0) + 1; store.save();
  last = {...r, id, expert: !!store.d.expert, used: 60 - r.sec, replay: rec, hash: hash(S)}; mode = "result"; for (const k of ["hud", "pad", "bPause", "coach"]) show(k, false);
  $("result").className = "sheet " + (r.win ? "win" : "lose"); $("rHead").textContent = `${info().name}「${info().ttl}」`; $("rRank").textContent = r.rank; $("rTitle").textContent = r.win ? r.title : S.how === "time" ? "時間切れ…" : "店の平穏、ゼロ"; $("rScore").textContent = `接客スコア ${r.score.toLocaleString("ja-JP")}${isNew ? "　自己ベスト！" : `（ベスト ${old.score.toLocaleString("ja-JP")}）`}`;
  $("rStory").textContent = info()[r.win ? "win" : "lose"]; $("rStats").innerHTML = [["残った平穏", r.f.hp], ["神対応", r.f.perfect], ["最大コンボ", r.f.maxCombo], ["タイム", last.used + "秒"]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  const tip = r.win ? (r.rank === "S" ? "深夜には、よくあること。" : "神対応5回・平穏75以上で、Sランク") : r.f.miss > r.f.counter ? "コツ：早押しより、輪が重なるまで待つ。" : r.f.supers === 0 && r.f.gauge >= 100 ? "コツ：必殺が満タンだった。大技に合わせると1.5倍！" : foe === "hitotsume" ? "コツ：大技は、目が本当に開くまで押さない。" : foe === "chochin" ? "コツ：大技は、あわてず5回、スキャンのリズムで。" : "コツ：大技は、期限シールが見えてからレシート。"; $("rTip").textContent = tip;
  const nx = YOKAI[(YOKAI.indexOf(foe) + 1) % 3]; $("bNext").textContent = `次のお客様：${INFO[nx].name}`; $("bNext").onclick = () => { sfx("ui"); begin(nx); }; show("result"); $("result").scrollTop = 0; stage.winPose = !r.win; layout(); $("bAgain").focus({preventScroll: true});
}
let cardC = null;
function openCard() {
  const r = last, pic = stage.snapshot(r.id, 600, {pose: r.win ? {st: "open", mv: -1, p: 0, t: 1.28} : {st: "idle", mv: -1, p: 0, win: true}}); layout(); cardC = drawCard({win: r.win, info: INFO[r.id], rank: r.rank, title: r.win ? r.title : "次は、返してみせる", score: r.score, pic, expert: r.expert, stats: [["残った平穏", r.f.hp], ["神対応", r.f.perfect + "回"], ["最大コンボ", r.f.maxCombo], ["タイム", r.used + "秒"]]}); $("cardImg").src = cardC.toDataURL("image/png"); show("cardv");
}
const shareText = () => `【深夜2時の接客バトル】${INFO[last.id].name}に${last.win ? "勝利" : "敗北"}！ ランク${last.rank}／接客スコア${last.score.toLocaleString("ja-JP")}／神対応${last.f.perfect}回\n深夜には、よくあること。 #深夜2時のコンビニ`;
const blob = () => new Promise(r => cardC.toBlob(r, "image/png"));
const saveCard = async () => { const u = URL.createObjectURL(await blob()), a = document.createElement("a"); a.href = u; a.download = "sekkyaku-battle.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
$("bShare").onclick = async () => { const f = new File([await blob()], "sekkyaku-battle.png", {type: "image/png"}); try { if (navigator.canShare && navigator.canShare({files: [f]})) await navigator.share({files: [f], text: shareText()}); else { await saveCard(); } } catch (e) { if (e.name !== "AbortError") saveCard(); } };
$("bSave").onclick = saveCard; $("bCopy").onclick = async () => { try { await navigator.clipboard.writeText(shareText()); $("bCopy").textContent = "コピーしました"; } catch (e) { $("bCopy").textContent = "コピーできませんでした"; } setTimeout(() => { $("bCopy").textContent = "文章をコピー"; }, 1600); };

// ---------------------------------------------------------------- 画面の切りかえ
const attract = () => { newBattle(YOKAI[(store.d.plays || 0) % 3], 20260102); bot = createClerkAI(5, {read: 100, jitter: 3, slip: 0, guard: 0, combo: 100}); };
function toTitle() { mode = "title"; for (const k of ["hud", "pad", "bPause", "select", "result", "cardv", "pause", "coach"]) show(k, false); show("title"); music(false); tut = null; paused = false; attract(); layout(); }
function toSelect() {
  toTitle(); mode = "select"; show("title", false); show("select"); $("exp").checked = !!store.d.expert; const box = $("cards"); box.textContent = ""; const WK = ["レシート", "スキャン", "ルール"];
  for (const id of YOKAI) { const b = document.createElement("button"), r = store.d.best[id], n = INFO[id]; b.className = "yk"; b.dataset.id = id; b.innerHTML = `<div class="pic" style="--c:${n.color}"></div><div><h3>${n.name}</h3><p>${n.ttl}<br>${n.style}<br>弱点：${WK[CHARS[id].weak]}</p><p class="rec">${r ? `最高ランク ${r.rank}　${r.score.toLocaleString("ja-JP")}点` : "はじめてのお客様"}</p></div>`; b.firstChild.append(stage.snapshot(id, 240)); b.onclick = () => { unlock(); sfx("ui"); begin(id); }; box.append(b); }
  stage.setYokai(foe); layout();
}
$("bStart").onclick = () => { unlock(); sfx("ui"); store.d.tut ? toSelect() : begin("tofu", {tutorial: true}); }; $("bTut").onclick = () => { unlock(); begin("tofu", {tutorial: true}); };
$("bBack").onclick = toTitle; $("bList").onclick = toSelect; $("bAgain").onclick = () => { unlock(); sfx("ui"); begin(foe); }; $("bCard").onclick = openCard; $("bCardX").onclick = () => show("cardv", false); $("bPause").onclick = pause; $("bResume").onclick = resume; $("bQuit").onclick = toTitle; $("exp").onchange = e => { store.d.expert = e.target.checked; store.save(); };
const muteUI = () => { setMuted(!!store.d.mute); $("bMute").textContent = $("bMute2").textContent = store.d.mute ? "音：なし" : "音：あり"; }; $("bMute").onclick = $("bMute2").onclick = () => { store.d.mute = !store.d.mute; store.save(); unlock(); muteUI(); sfx("ui"); }; muteUI();

// ---------------------------------------------------------------- 描画
function viewState() {
  const o = S.f[1], mv = moveOf(o), st = pending ? "hurt" : o.st; let p = 0, q = 0, fake = false;
  if (o.st === "charge") p = Math.min(1, o.t / (mv.min * .8)); if (o.st === "strike") { p = 1; const h = nextHit(o), pv = o.hit ? mv.hits[o.hit - 1].at + RULES.grace : 0; if (h) { q = Math.min(1, (o.t - pv) / (h.at - pv)); fake = !!h.fake; } else q = 1; }
  return {st, mv: o.mv, p, q, hit: o.hit, fake};
}
function updateHud(dt) {
  const [a, b] = S.f, set = (id, v) => { $(id).style.transform = `scaleX(${v})`; }, k = x => 1 - Math.exp(-x * dt); const tl = a.hp / CHARS[a.char].hp, tr = pending ? hud.r : b.hp / CHARS[b.char].hp; hud.l = tl; hud.r = tr; if (!S.freeze) { hud.ld += (tl - hud.ld) * k(5); hud.rd += (tr - hud.rd) * k(5); } set("hpL", tl); set("hpLd", Math.max(tl, hud.ld)); set("hpR", tr); set("hpRd", Math.max(tr, hud.rd));
  $("hpLn").textContent = a.hp; $("hpRn").textContent = Math.round(tr * CHARS[b.char].hp); $("hpL").parentNode.parentNode.classList.toggle("low", tl < .3); const sec = Math.ceil(S.clock / TPS), m = 60 - sec; $("clk").textContent = m >= 60 ? "3:00" : `2:${String(m).padStart(2, "0")}`; $("clock").classList.toggle("hot", sec <= 10);
  set("gR", b.gauge / 100); $("gR").parentNode.classList.toggle("full", b.gauge >= 100); $("gRt").textContent = b.gauge >= 100 ? "大技、来るぞ！" : "大技"; const full = a.gauge >= 100; set("spG", a.gauge / 100); $("bSp").classList.toggle("full", full); $("spT").textContent = full ? "よくあること！" : `必殺 ${a.gauge}%`; if (full && !hud.full) sfx("ready"); hud.full = full;
  if (a.combo !== hud.combo) { hud.combo = a.combo; $("combo").innerHTML = a.combo > 1 ? `${a.combo}<small> コンボ</small>` : ""; }
}
function render(dt) {
  const v = viewState(), o = S.f[1]; big += ((v.mv === 3 && (v.st === "charge" || v.st === "strike") || pending ? 1 : 0) - big) * (1 - Math.exp(-8 * dt)); if (S.phase === "over" && !pending) { if (S.winner === 0) stage.ko = Math.min(1, stage.ko + dt * 1.6); else stage.winPose = true; }
  stage.update(dt, v, {danger: mode === "play" && S.f[0].hp < 30 ? 1 : 0, big, guard: S.f[0].st === "guard", calm: fx.calm}); stage.render();
  if (mode === "play") {
    let ring = null; const h = nextHit(o); if (h && !pending && S.phase === "fight" && (o.st === "strike" || o.mv < 3)) { const [x, y] = stage.focus(); ring = {x, y: y + 34 * fx.u, attr: h.attr, until: untilHit(o), charge: o.st === "charge", p: Math.min(1, o.t / 12), fake: !!h.fake && o.mv === 3, hide: !!store.d.expert}; }
    fx.draw(dt, {ring, head: yokaiHead()}); updateHud(dt);
  } else fx.draw(dt, {head: [0, 0]});
}
// dt 秒ぶん進める（固定 60tick）。自動テストと動画の書き出しは、これを直接呼ぶ
function advance(dt) {
  if (!paused) { acc += dt * slow * TPS; let n = 0; while (acc >= 1 && n++ < 12) { acc--; tick(); } if (acc > 12) acc = 0; }
  if (S.phase === "over" && mode === "play" && !pending) { const p = endT; endT += dt; const win = S.winner === 0; if (p < .55 && endT >= .55) { slow = 1; fx.word(win ? "接客、完了！" : "閉店…", {y: innerHeight * .38, size: 64, life: 1.7, rot: -.06, rise: 4, fill: win ? "#ffe14a" : "#b9c2d8", edge2: win ? "#2a9a55" : "#3d1220"}); if (win) fx.word("深夜には、よくあること。", {y: innerHeight * .38 + 74 * fx.u, size: 28, life: 1.7, rise: 4}); sfx(win ? "win" : "lose"); } if (endT > 2.35) finish(); }
  else if (S.phase === "over" && (mode === "title" || mode === "select") && (endT += dt) > 1.6) attract();
  render(paused ? 0 : dt * (S.phase === "over" && !pending && endT < .55 ? .45 : 1));
}
let prev = 0, slowFrames = 0, frames = 0, manual = false;
function frame(now) { requestAnimationFrame(frame); if (manual) return; const dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now; if (mode === "play" && !paused && dt > .024) slowFrames++; if (++frames === 150) { if (slowFrames > 90 && dpr > 1) { dpr = Math.max(1, dpr - .5); layout(); } frames = slowFrames = 0; } advance(dt); }
if (DEBUG) window.__battle = {get S() { return S; }, get mode() { return mode; }, get last() { return last; }, get rec() { return rec; }, get tut() { return tut; }, hash, play, begin, advance, render, setManual: v => { manual = v; }, setBot: o => { bot = o ? createClerkAI(o.seed || 3, o) : null; }, toTitle, toSelect, stage, fx, press: (b, on) => on ? down("t" + b, b) : up("t" + b), BTN, store, pause, resume};
(async () => { try { await Promise.all([document.fonts.load('20px "Dela Gothic One"', "深夜2"), document.fonts.load('900 20px "Zen Maru Gothic"', "深夜2")]); } catch (e) { /* 端末のフォントで続ける */ } attract(); layout(); $("bStart").textContent = "出勤する"; $("bStart").disabled = false; requestAnimationFrame(frame); })();
