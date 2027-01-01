import {createBattle, step, hash, untilHit, nextHit, hitsOf, moveOf, BTN, RULES, TPS} from "./core/sim.js";
import {CHARS, YOKAI} from "./core/chars.js";
import {createRun, stepRun, hashRun, WAVES, waveOf, needXp, LIMIT, threats, rankOf} from "./core/run.js"; import {PERKS, UNLOCK_AT} from "./core/perks.js"; import {drawWin, drawLose, WIN_T, LOSE_T} from "./view/finale.js";
import {createYokaiAI, yokaiInput, createClerkAI, clerkInput, createRunBot, runBot} from "./core/ai.js";
import {createRecorder, record, play, createRunRecorder, playRun} from "./core/replay.js";
import {Stage} from "./view/stage.js"; import {Fx, COL, shape, icon} from "./view/fx.js"; import {INFO} from "./view/yokai.js"; import {drawCard} from "./view/card.js";
import {sfx, unlock, setMuted, music, setVol, setDanger, duck, suspend, resume as wake, audioInfo, setLog, setTime, renderLog} from "./view/audio.js";
import reiUrl from "../assets/rei.jpg";

const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; };
const DEBUG = location.hash === "#debug", KEY = "kbbattle_v2";
const store = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 保存できない環境でも遊べる */ } return {d, save() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 同上 */ } }}; })();
store.d.best = store.d.best || {}; store.d.night = store.d.night || {}; store.d.reach = store.d.reach || 0;

let stage, fx;
try { stage = new Stage($("gl")); fx = new Fx($("fx")); } catch (e) { $("err").textContent = "この端末では3Dの画面（WebGL）を開けませんでした。ブラウザを最新にするか、別のブラウザでお試しください。"; show("err"); throw e; }
fx.calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
$("faceL").src = reiUrl;
document.querySelectorAll(".t canvas").forEach((c, a) => { const g = c.getContext("2d"); shape(g, a, 60, 60, 50); g.fillStyle = "rgba(23,17,26,.88)"; g.fill(); icon(g, a, 60, a === 2 ? 69 : 60, a === 2 ? 30 : 37); });

// ---------------------------------------------------------------- 画面の大きさ
let dpr = Math.min(devicePixelRatio || 1, 2);
function layout() {
  const w = innerWidth, h = innerHeight, inGame = !$("pad").hidden, port = h > w; const pad = inGame ? $("pad").offsetHeight : 0;
  document.documentElement.style.setProperty("--pad", pad + "px"); let top = run && inGame ? (port ? 104 : 74) : 62, bottom = port ? (pad || h * .22) : Math.min(h * .1, 60); if (!inGame && port) { top = h * (mode === "finale" ? .2 : .3); bottom = h * .25; } fx.chipY = port ? 124 : 122;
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
addEventListener("pagehide", suspend);
addEventListener("keydown", e => { if (mode === "finale") { if (!e.repeat && endT > SKIP_T && (e.code === "Enter" || e.code === "Space")) { e.preventDefault(); endFinale(); } return; } if (mode !== "play") return; if (e.code === "Escape" || e.code === "KeyP") { paused ? resume() : pause(); return; } const b = KEYS[e.code]; if (!b || paused) return; if (document.activeElement && document.activeElement.id === "bSkip" && b >= 8) return; e.preventDefault(); if (!e.repeat) { unlock(); down(e.code, b); } });
addEventListener("keyup", e => up(e.code)); addEventListener("blur", dropAll);
document.addEventListener("visibilitychange", () => { if (document.hidden) { dropAll(); if (mode === "play" && !paused) pause(); suspend(); } else if (!paused) wake(); });

// ---------------------------------------------------------------- 試合
const SKIP_T = 1.5; let run = null, later = [], foeMax = 100, hints = false, cues = 0;
let mode = "title", paused = false, S = null, ai = null, bot = null, rec = null, foe = "tofu", seed = 1, acc = 0, slow = 1, tut = null, pending = false, endT = 0, hud = null, last = null, big = 0, fakeNow = false;
const info = () => INFO[foe], fighting = () => run ? run.phase === "fight" : S.phase === "fight";
function newBattle(id, sd) { run = null; later = []; document.body.classList.remove("night"); stage.clearCrowd(); foe = id; seed = sd >>> 0 || 1; S = createBattle({left: "rei", right: id}); ai = createYokaiAI(seed, {level: store.d.expert ? 2 : 1}); rec = createRecorder("rei", id, seed); stage.setYokai(id); fx.clear(); fx.say = null; pending = false; acc = 0; slow = 1; endT = 0; big = 0; hud = {l: 1, ld: 1, r: 1, rd: 1, combo: 0, full: false}; $("combo").textContent = ""; }
function begin(id, {tutorial = false, sd = Date.now()} = {}) {
  for (const k of ["title", "select", "result", "cardv", "pause", "rres", "xp", "pick", "skip"]) show(k, false); newBattle(id, sd); bot = null; mode = "play"; paused = false; dropAll(); tut = tutorial ? {step: 0, wait: false} : null; show("hud"); show("pad"); show("bPause"); $("nameR").textContent = info().name; show("coach", false); setDim(0); layout(); stage.zoom = .5;
  fx.word(tutorial ? "れんしゅう" : info().name, {y: innerHeight * .33, size: 50, life: 1.05, edge2: info().color}); if (!tutorial) fx.word("ご来店！", {y: innerHeight * .33 + 62 * fx.u, size: 34, life: 1.05, fill: "#ffe14a"}); music("w0"); setDanger(false); if (document.activeElement) document.activeElement.blur();
}
function pause() { if (mode !== "play" || (run || S).phase === "over") return; paused = true; dropAll(); suspend(); show("pause"); $("bResume").focus(); }
function resume() { paused = false; wake(); show("pause", false); acc = 0; document.activeElement.blur(); }

const yokaiHead = () => stage.headPos();
function onEvent(e) {
  if (run && onRun(e)) return;
  const quiet = mode !== "play", mine = e.by === 0, [fxX, fxY] = stage.focus(), W = innerWidth, H = innerHeight; const w = (...a) => { if (!quiet) fx.word(...a); }, s = (...a) => { if (!quiet) sfx(...a); };
  switch (e.k) {
    case "start": w("接客開始！", {y: H * .36, size: 52, life: .6, fill: "#ffe14a"}); break;
    case "charge": if (!quiet) fx.bubble(info().lines[e.id], sayY(), store.d.expert && !run ? -1 : e.attr); s("charge", e.attr); break;
    case "feint": if (!quiet) fx.bubble("…と見せて！", sayY(), store.d.expert ? -1 : e.attr); s("feint"); w("フェイント！", {y: fxY - 90 * fx.u, size: 26, life: .5, fill: "#d8b4fe", key: "f"}); break;
    case "strike": s("strike"); break;
    case "big": if (!quiet) { fx.banner(info().big); fx.bubble(info().bigLine, sayY(), -1); } s("big"); stage.shake = .5; stage.zoom = .6; break;
    case "fake": w("おどし！", {y: fxY - 80 * fx.u, size: 30, life: .45, fill: "#d8b4fe", key: "f"}); break;
    case "tech": stage.use(String(e.attr), ""); s("tech"); break;
    case "whiff": w("早い！", {y: fxY + 84 * fx.u, size: 30, life: .5, fill: "#b9c2d8", key: "j"}); s("whiff"); break;
    case "counter": {
      const col = COL[e.attr], name = ["レシート", "スキャン", "ルール"][e.attr]; stage.use(String(e.attr), "hit"); stage.pain = 1; stage.shake = Math.max(stage.shake, e.perfect ? .75 : .5); stage.zoom = e.perfect ? .9 : .4;
      if (!quiet) { fx.spark(fxX, fxY, col, e.perfect); fx.burst(fxX, fxY, e.perfect ? 26 : 14, e.attr === 0 ? ["#fffdf6", "#fffdf6", "#ffd6d0"] : [col, "#fff"], {kind: e.attr === 0 ? "paper" : "sq"}); if (e.perfect) { fx.flash = .09; fx.flashC = "#fff"; fx.speed = .28; } navigator.vibrate && !fx.calm && navigator.vibrate(e.perfect ? 30 : 15); }
      s(e.perfect ? "perfect" : "counter", e.attr);
      w(e.perfect ? "神対応！" : name + "！", {y: fxY - 92 * fx.u, size: e.perfect ? 66 : 46, rot: -.07, fill: e.perfect ? "#ffe14a" : "#fff", edge2: col, life: .75, key: "j"}); if (e.of > 1 && foe !== "nura") w(foe === "chochin" ? `${[9, 18, 27, 36, 41][e.n - 1]} / 41回` : `${e.n} / ${e.of}`, {y: fxY + 92 * fx.u, size: 40, life: .5, edge2: COL[1], key: "n"});
      if (e.last && S.f[1].st === "open" && !run) w("スキあり！ 3つの技をつなげ", {y: H * .2, size: 23, life: 1, fill: "#fff", edge2: "#2a9a55", key: "o", rise: 0}); dmgNum(e.dmg); break; }
    case "follow": stage.use(String(e.attr), "follow"); stage.pain = .8; stage.shake = Math.max(stage.shake, e.trio ? .9 : .35); if (!quiet) { fx.spark(fxX + (e.n - 2) * 46 * fx.u, fxY - (e.n % 2) * 28 * fx.u, COL[e.attr], e.trio); fx.burst(fxX, fxY, e.trio ? 34 : 9, [COL[e.attr], "#fff", "#ffe14a"]); if (e.trio) { fx.flash = .1; fx.flashC = "#fff"; fx.speed = .35; stage.zoom = 1; } }
      s(e.trio ? "trio" : "follow", e.n); w(e.trio ? "三段接客！！" : e.same ? "同じ技…" : e.weak ? "弱点！" : ["", "一礼！", "二礼！", "会計！", "おみやげ！"][e.n], {y: fxY - 92 * fx.u, size: e.trio ? 60 : 38, rot: .05 * (e.n % 2 ? 1 : -1), fill: e.trio || e.weak ? "#ffe14a" : e.same ? "#b9c2d8" : "#fff", edge2: e.trio ? "#d8262e" : COL[e.attr], life: e.trio ? .9 : .4, key: "j"}); dmgNum(e.dmg); break;
    case "hit": stage.reiHurt = 1; stage.shake = e.big ? 1.15 : .9; stage.zoom = .5; if (!quiet) { fx.flash = .13; fx.flashC = "#ff2a1f"; fx.spark(W * .5, H * .55, "#ff4a3a", true); navigator.vibrate && !fx.calm && navigator.vibrate([40, 30, 60]); } s("hit");
      w(e.saved ? "バッジが守った！" : e.wrong ? "技がちがう！" : e.broke ? "ガード不可！" : "クレーム！", {y: H * .5, size: 46, rot: -.06, fill: "#fff", edge: "#8f1409", life: .7, key: "j"}); if (e.dmg) w("-" + e.dmg, {x: 62, y: run ? 158 : 104, size: 30, fill: "#ff8a6b", life: .7}); break;
    case "guard": stage.use("guard", "hit"); stage.shake = .3; s("guard"); w("ガード", {y: fxY + 80 * fx.u, size: 30, life: .35, fill: "#d9f5e3", key: "j"}); break;
    case "just": stage.use("guard", "hit"); stage.zoom = .5; s("just"); w("ジャストガード！", {y: fxY - 80 * fx.u, size: 40, life: .6, fill: "#9dffc2", edge2: "#2a9a55", key: "j"}); break;
    case "super": pending = true; if (quiet) { pending = false; stage.pain = 1; break; } s("super"); duck(true); fx.say = null; fx.cutin(() => { pending = false; duck(false); stage.pain = 1; stage.shake = 1.4; stage.zoom = 1; fx.flash = .2; fx.flashC = "#fff"; fx.speed = .5; fx.spark(fxX, fxY, "#2a9a55", true); fx.burst(fxX, fxY, 46, ["#2a9a55", "#f08030", "#fff"], {pow: 640, life: 1}); sfx("superhit"); fx.word(e.back ? "大技返し！！" : "接客、完了。", {y: fxY - 92 * fx.u, size: e.back ? 62 : 50, fill: "#ffe14a", edge2: "#2a9a55", life: 1, key: "j"}); dmgNum(e.dmg); const q = later; later = []; q.forEach(onEvent); }); break;
    case "over": if (!quiet) { slow = pending ? 1 : .3; endT = 0; const win = e.winner === 0; fx.say = null; music(null); if (pending) break; fx.flash = .2; fx.flashC = win ? "#fff" : "#000"; if (win) { stage.shake = 1.2; fx.burst(fxX, fxY, 60, ["#ffe14a", "#fff", "#2a9a55"], {pow: 700, life: 1.3}); } } break;
  }
  void mine;
}
const dmgNum = n => { if (mode !== "play") return; const [x, y] = yokaiHead(); fx.word(String(n), {x: Math.min(innerWidth - 50, x + 88 * fx.u), y: y + 40, size: n > 10 ? 50 : 34, life: .7, rise: 40, fill: "#fff", edge: "#8f1409"}); };

// ---------------------------------------------------------------- 一夜の連戦
const sayY = () => !run ? 86 : innerHeight > innerWidth ? 168 : 112, TRK = ["w0", "w1", "w2", "rush", "boss"];
const MODES = {normal: {name: "ふつう"}, easy: {name: "ゆったり", sub: "ボタンが光る・やさしい"}, hard: {name: "地獄の繁忙期", sub: "スコア2倍・激ムズ"}};
const modeOf = () => store.d.mode === "hard" && !store.d.won ? "normal" : store.d.mode || "normal";
function startRun({sd = Date.now(), best = store.d.reach, kind = modeOf()} = {}) {
  for (const k of ["title", "select", "result", "cardv", "pause", "rres", "pick", "skip", "coach"]) show(k, false);
  const opt = {seed: sd >>> 0 || 1, best, hard: kind === "hard", easy: kind === "easy"}; newBattle("tofu", opt.seed); run = createRun(opt); S = run.b; rec = createRunRecorder(opt); ai = bot = tut = null; foeMax = 1; cues = 0;
  mode = "play"; paused = false; dropAll(); document.body.classList.add("night"); for (const k of ["hud", "pad", "bPause", "xp"]) show(k); hints = kind === "easy" || (store.d.nights || 0) < 2; stage.yk.visible = false; $("nameR").textContent = "ご来店まち"; setDim(0); layout(); music("w0"); setDanger(false); waveIn(0); if (document.activeElement) document.activeElement.blur();
  if (hints) fx.word("同じ色を、輪が重なる瞬間に！", {y: innerHeight * .5, size: 24, life: 2.6, rise: 0, fill: "#fff", edge2: "#2a9a55"});
}
function waveIn(n) {
  const w = WAVES[n], H = innerHeight * (innerHeight > innerWidth ? 1 : 1.35), b = n === 4; music(TRK[n]); sfx(b ? "big" : "wave"); stage.yk.visible = false; $("nameR").textContent = "ご来店まち"; if (b) { stage.shake = .9; fx.speed = .5; }
  fx.items = fx.items.filter(i => i.top); fx.word(b ? "ボス来店" : n === 3 ? w.name : `${n + 1}・${w.name}`, {y: H * .3, size: b || n === 3 ? 62 : 50, life: b ? 2.1 : 1.25, fill: b || n === 3 ? "#ffe14a" : "#fff", edge2: b ? "#6b21a8" : n === 3 ? "#d8262e" : "#2a9a55"}); fx.word(w.sub, {y: H * .3 + 60 * fx.u, size: 25, life: b ? 2.1 : 1.25, rise: 4});
}
// 連戦だけのできごと。true を返したら、1対1用の表示はしない
function onRun(e) {
  if (mode !== "play") return true; const H = innerHeight, w = (...a) => fx.word(...a), [fxX, fxY] = stage.focus();
  if (pending && ["ko", "over", "phase", "gate", "clean", "enter", "wave"].includes(e.k)) { later.push(e); return true; }
  if (e.side) {
    const side = {id: e.id, attr: e.attr}, [x, y] = stage.sidePos(side), u = fx.u; const good = e.k === "counter" || e.k === "just"; stage.sideGo(e.id, e.char, e.attr, good);
    if (e.k === "counter") { stage.use(String(e.attr), ""); stage.shake = Math.max(stage.shake, .5); fx.spark(x, y, COL[e.attr], e.perfect); fx.burst(x, y, 16, [COL[e.attr], "#fff"]); w(e.perfect ? "横も神対応！" : "列へ、どうぞ！", {y: fxY - 96 * u, size: 42, fill: "#ffe14a", edge2: COL[e.attr], life: .7, key: "j"}); sfx(e.perfect ? "perfect" : "counter", e.attr); return true; }
    return false;
  }
  switch (e.k) {
    case "wave": waveIn(e.n); return true;
    case "arrive": sfx("chime", Math.min(4, e.n)); if (e.n > 0 && run.phase === "fight") w(e.n >= LIMIT.queue ? "行列、満杯！" : e.e ? "クレーマー来店！" : "♪ ご来店！", {x: innerWidth * .5, y: fx.chipY + 30, size: e.n >= LIMIT.queue ? 26 : 21, life: .75, rise: 0, fill: e.n >= LIMIT.queue || e.e ? "#ff8a6b" : "#fff", edge2: "#2a9a55", key: "arr"}); return true;
    case "enter": foe = e.char; foeMax = run.cur.hp; stage.setYokai(foe); stage.yk.visible = true; stage.slide = 1; stage.elite = !!e.e; fx.say = null; ai = createYokaiAI(seed * 977 + e.id); ai.wait = 10; hud.rd = 1; $("nameR").textContent = (e.e ? "怒 " : "") + info().name; if (e.e) w("クレーマー！", {y: H * .24, size: 32, life: .45, edge2: "#d8262e", key: "nm"}); return true;
    case "side": sfx("side"); w("割り込み！", {x: stage.sidePos(e)[0], y: fxY - 120 * fx.u, size: 30, life: .7, fill: "#fff", edge: "#8f1409", key: "sd", max: innerWidth * .4}); return true;
    case "angry": sfx("angry"); return true;
    case "burst": sfx("burst"); stage.shake = 1; stage.reiHurt = 1; fx.flash = .12; fx.flashC = "#ff2a1f"; w("行列パンク！ -10", {y: H * .45, size: 42, edge: "#8f1409", life: 1, key: "j"}); return true;
    case "ko": sfx("ko"); stage.fling(e.char, true, e.id % 2 ? 1 : -1); stage.yk.visible = false; stage.elite = false; stage.shake = Math.max(stage.shake, .7); fx.say = null; fx.burst(fxX, fxY, 22, ["#ffe14a", "#fff", INFO[e.char].color], {pow: 560}); w(waveOf(run).kind === "rush" ? "次の方！" : "ありがとうございました！", {y: H * .27, size: 30, life: .55, fill: "#ffe14a", edge2: "#2a9a55", key: "nm"}); w("+" + e.p.toLocaleString("ja-JP"), {x: innerWidth - 62, y: 122, size: 20, life: .7, rise: 20, key: "pt"}); return true;
    case "away": stage.fling(e.char, false, e.id % 2 ? 1 : -1); stage.yk.visible = false; w("持ち逃げ！", {y: H * .27, size: 30, life: .5, edge: "#8f1409", key: "nm"}); return true;
    case "clean": w("ノーミス営業！ +" + e.p.toLocaleString("ja-JP"), {y: H * .38, size: 30, life: 1, fill: "#9dffc2", edge2: "#2a9a55"}); sfx("level"); return true;
    case "lvready": w("レベルアップ！", {y: 140, size: 24, life: .7, fill: "#ffe14a", rise: 6, key: "lv"}); sfx("ready"); return true;
    case "pick": openPick(e); return true;
    case "took": show("pick", false); setDim(0); sfx("took", 0); w(PERKS[e.id].name + "！", {y: H * .36, size: 36, life: .7, fill: "#ffe14a", edge2: "#2a9a55", key: "wv"}); return true;
    case "gate": fx.banner("とどめの復唱！"); sfx("big"); stage.shake = .8; w(e.p === 2 ? "最後だ、全部返せ！" : "全部返せば、先へ！", {y: H * .47, size: 26, life: 1.3, fill: "#ffe14a", rise: 0}); return true;
    case "phase": stage.shake = 1.2; fx.flash = .2; fx.flashC = "#c98bff"; fx.speed = .5; fx.burst(fxX, fxY, 40, ["#a855f7", "#fff", "#ffe14a"], {pow: 640}); sfx("superhit"); w(e.p === 1 ? "「やるのう…本気を出すか」" : "「これで、しまいじゃ！」", {y: H * .28, size: 28, life: 1.2, edge2: "#6b21a8", key: "nm"}); return true;
    case "note": sfx("note", e.attr); return true; case "link": sfx("link"); return true; case "sideoff": return true;
    case "over": startFinale(e.out); return true;
    case "feint": return waveOf(run).kind === "rush"; case "big": stage.shake = .5; if (e.id === "fukusho") { fx.bubble(info().bigLine, sayY(), -1); sfx("big"); return true; } return false;
  }
  return false;
}
const shapeIcon = (c, a) => { const g = c.getContext("2d"); shape(g, a, 60, 60, 50); g.fillStyle = COL[a]; g.fill(); icon(g, a, 60, a === 2 ? 69 : 60, a === 2 ? 30 : 37); };
function openPick(e) {
  dropAll(); sfx("level"); fx.say = null; fx.burst(innerWidth / 2, innerHeight * .3, 40, ["#ffe14a", "#fff", "#f08030"], {pow: 560}); $("pkT").textContent = `レベル${e.lv}！ 強化をえらべ`; const box = $("pkC"); box.textContent = "";
  e.offer.forEach((id, i) => { const p = PERKS[id], n = run.perks[id] || 0, b = document.createElement("button"); b.className = "pk"; b.dataset.i = i; b.style.setProperty("--c", COL[i]); b.style.animationDelay = i * .06 + "s"; b.innerHTML = `<canvas width="120" height="120"></canvas><span><b>${p.name}${n ? `<em>★${n + 1}</em>` : ""}</b><small>${p.desc}</small></span>`; shapeIcon(b.firstChild, i); b.onclick = () => { latch |= 1 << i; }; box.append(b); });
  setDim((1 << e.offer.length) - 1); show("pick");
}
// ---- 勝ち・負けの演出 → 結果
function startFinale(out) {
  const win = out === "win"; mode = "finale"; endT = 0; cues = 0; slow = 1; dropAll(); fx.clear(); fx.say = null; for (const k of ["hud", "pad", "bPause", "xp", "pick"]) show(k, false); setDanger(false); music(null); duck(false); last = nightResult(); layout(); stage.startFinale(win, win ? ["tofu", "chochin", "hitotsume", "kasa"] : ["tofu", "kasa", "chochin", "hitotsume"]); stage.shake = 1.3; fx.flash = .25; fx.flashC = win ? "#fff" : "#ff2a1f"; sfx(win ? "superhit" : "burst");
}
const CUE = {win: [[.5, "win"], [1.3, "boing", 0], [1.45, "boing", 1], [1.6, "boing", 2], [1.9, "stamp"], [2.5, "stamp"], [3.5, "ui"], [3.7, "count"], [3.85, "count"], [4, "count"], [4.15, "count"], [4.3, "count"], [4.8, "boom"]], lose: [[.15, "boing", 0], [.35, "boing", 2], [.45, "clang"], [.6, "boing", 1], [.85, "boing", 3], [1.1, "boing", 0], [1.35, "boing", 2], [1.6, "boing", 4], [2.45, "boom"], [2.95, "lose"]]};
function finaleTick(dt) {
  const win = run.out === "win", L = CUE[win ? "win" : "lose"], p = endT; endT += dt; while (cues < L.length && endT >= L[cues][0]) { sfx(L[cues][1], L[cues][2] || 0); if (L[cues][1] === "boom" || L[cues][1] === "stamp" || L[cues][1] === "clang") stage.shake = Math.max(stage.shake, .8); if (L[cues][1] === "clang") fx.burst(innerWidth * .62, innerHeight * .5, 40, ["#fffdf6", "#fffdf6", "#ffe14a"], {kind: "paper", pow: 760, life: 1.6, size: 12}); cues++; }
  if (win && endT > .6 && Math.floor(endT * 7) !== Math.floor(p * 7)) { const C = ["#ff4a3a", "#2fa8ff", "#ffe14a", "#2aff88", "#fff", "#f08030"]; fx.burst(fx.rnd() * innerWidth, -10, 9, C, {pow: 200, life: 2, size: 11}); if (Math.floor(endT * 7) % 5 === 0) { const s = Math.floor(endT) % 2; fx.burst(innerWidth * (s ? .08 : .92), innerHeight * .8, 26, C, {pow: 900, life: 1.5}); } }
  if (endT > SKIP_T) show("skip"); if (endT > (win ? WIN_T : LOSE_T)) endFinale();
}
function nightResult() {
  const f = run.b.f[0], win = run.out === "win", reach = win ? 5 : run.wave, kind = run.hard ? "hard" : run.easy ? "easy" : "normal", old = store.d.night[kind] || {score: 0, reach: 0, rank: ""}, rank = rankOf(run), ord = " EDCBAS", was = store.d.reach;
  store.d.night[kind] = {score: Math.max(old.score, run.score), reach: Math.max(old.reach, reach), rank: ord.indexOf(rank) > ord.indexOf(old.rank || " ") ? rank : old.rank}; store.d.reach = Math.max(was, reach); const firstWin = win && !run.easy && !store.d.won; if (firstWin) store.d.won = 1; store.d.nights = (store.d.nights || 0) + 1; store.d.plays = (store.d.plays || 0) + 1; store.save();
  const opened = Object.keys(UNLOCK_AT).filter(k => UNLOCK_AT[k] > was && UNLOCK_AT[k] <= store.d.reach).map(k => PERKS[k].name); if (firstWin) opened.push("難しさ「地獄の繁忙期」");
  return {night: true, win, reach, kind, rank, score: run.score, old, isNew: run.score > old.score, far: reach > old.reach, opened, f: {...f}, run, sec: Math.round(run.tick / TPS), replay: rec, hash: hashRun(run), dawn: run.out === "dawn", id: win ? "nura" : run.cur ? run.cur.char : foe, title: win ? {S: "深夜の伝説店員", A: "たよれる夜勤", B: "ぎりぎり閉店回避"}[rank] : run.out === "dawn" ? "ぬらりひょん、新店長に就任" : "行列に、のみこまれた"};
}
function tipOf(r) {
  const f = r.f, n = r.run; if (r.win) return r.rank === "S" ? "深夜には、よくあること。" : "平穏60以上・神対応40回・行列パンクなしで、Sランク"; if (r.dawn) return "コツ：夜明けまで100秒。スキには、ちがう技を3つつなげると速い。";
  if (r.reach === 4) return "コツ：復唱は、ボタンを声に出して覚える。必殺で2つ分とばせる！"; if (r.reach === 3) return "コツ：ラッシュはスキを待たない。一人に、一撃だけ。"; if (f.miss > f.counter * .35) return "コツ：早押しより、輪が白く光るまで待つ。"; if (!f.supers) return "コツ：必殺は、怒ったお客様の大技に合わせると1.5倍！"; if (n.stats.burst) return "コツ：行列が赤くなる前に、三段接客で早く帰ってもらおう。"; return "コツ：割り込みの輪は小さい。先に重なる方から返そう。";
}
function endFinale() {
  if (mode !== "finale") return; const r = last, n = r.run; mode = "result"; show("skip", false); fx.clear(); stage.clearCrowd(); stage.yk.visible = true; if (stage.id !== r.id) stage.setYokai(r.id); stage.winPose = !r.win; stage.ko = 0;
  $("rres").className = "sheet " + (r.win ? "win" : "lose"); $("nHead").textContent = `${MODES[r.kind].name}　${Math.floor(r.sec / 60)}分${r.sec % 60}秒の営業`; $("nRank").textContent = r.rank; $("nTitle").textContent = r.title; $("nScore").textContent = r.score.toLocaleString("ja-JP") + "点"; $("nNew").textContent = r.isNew ? "自己ベスト更新！" : `自己ベスト ${r.old.score.toLocaleString("ja-JP")}点`; if (r.far) $("nNew").textContent += "　最高到達！";
  $("nWave").innerHTML = WAVES.map((w, i) => `<li class="${i < r.reach ? "ok" : i === r.reach ? "now" : ""}">${w.name.replace("最終", "最終<br>").replace("ボス", "ボス<br>").replace("混み", "混み<br>").replace("丑三つ", "丑三つ<br>").replace("深夜", "深夜<br>")}</li>`).join(""); $("nStats").innerHTML = [["撃退", n.stats.ko + "人"], ["レベル", n.lv], ["最大コンボ", r.f.maxCombo], ["神対応", r.f.perfect], ["割り込み返し", n.stats.side], ["精度", Math.round(100 * r.f.counter / Math.max(1, r.f.counter + r.f.miss)) + "%"]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $("nPerk").textContent = Object.keys(n.perks).length ? "今夜の強化：" + Object.entries(n.perks).map(([k, v]) => PERKS[k].name + (v > 1 ? "★" + v : "")).join("、") : ""; $("nOpen").textContent = r.opened.length ? "解放！ " + r.opened.join("、") : ""; $("nTip").textContent = tipOf(r); show("rres"); $("rres").scrollTop = 0; layout(); $("nAgain").focus({preventScroll: true});
}
$("skip").onclick = () => { if (endT > SKIP_T) endFinale(); };

// ---------------------------------------------------------------- 1 tick
function runTick() {
  let a = mask() | latch; latch = 0; if (bot) a = runBot(bot, run); const b = ai && run.cur ? yokaiInput(ai, run.b, 1, run) : 0; record(rec, a, b); stepRun(run, [a, b]); const g = S.f[0]; if (g.st === "guard" && g.t === 0) stage.use("guard", ""); for (const e of run.ev) onEvent(e);
}
function tick() {
  if (run) { if (run.phase !== "over") runTick(); return; }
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
function tutEnd() { store.d.tut = 1; store.save(); coach(""); setDim(0); tut = null; startRun(); }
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
  if (last.night) { const r = last, n = r.run, pic = stage.snapshot(r.id, 600, {pose: r.win ? {st: "open", mv: -1, p: 0, t: 1.28} : {st: "idle", mv: -1, p: 0, win: true}}); layout(); cardC = drawCard({win: r.win, info: {...INFO[r.id], name: r.win ? "一夜の営業、完了" : "脱落", ttl: r.win ? "ぬらりひょん撃退" : WAVES[r.reach].name, win: "行列も、ボスも、全部返した。", lose: "あの行列さえ、なければ…"}, rank: r.rank, title: r.title, score: r.score, pic, expert: r.kind === "hard", stats: [["撃退", n.stats.ko + "人"], ["レベル", String(n.lv)], ["神対応", r.f.perfect + "回"], ["最大コンボ", String(r.f.maxCombo)]]}); $("cardImg").src = cardC.toDataURL("image/png"); show("cardv"); return; }
  const r = last, pic = stage.snapshot(r.id, 600, {pose: r.win ? {st: "open", mv: -1, p: 0, t: 1.28} : {st: "idle", mv: -1, p: 0, win: true}}); layout(); cardC = drawCard({win: r.win, info: INFO[r.id], rank: r.rank, title: r.win ? r.title : "次は、返してみせる", score: r.score, pic, expert: r.expert, stats: [["残った平穏", r.f.hp], ["神対応", r.f.perfect + "回"], ["最大コンボ", r.f.maxCombo], ["タイム", r.used + "秒"]]}); $("cardImg").src = cardC.toDataURL("image/png"); show("cardv");
}
const shareText = () => last.night ? `【深夜2時の接客バトル】${last.win ? "一夜を守りきった！" : WAVES[last.reach].name + "で力つきた…"} ランク${last.rank}／${last.score.toLocaleString("ja-JP")}点／撃退${last.run.stats.ko}人\n深夜には、よくあること。 #深夜2時のコンビニ` : `【深夜2時の接客バトル】${INFO[last.id].name}に${last.win ? "勝利" : "敗北"}！ ランク${last.rank}／接客スコア${last.score.toLocaleString("ja-JP")}／神対応${last.f.perfect}回\n深夜には、よくあること。 #深夜2時のコンビニ`;
const blob = () => new Promise(r => cardC.toBlob(r, "image/png"));
const saveCard = async () => { const u = URL.createObjectURL(await blob()), a = document.createElement("a"); a.href = u; a.download = "sekkyaku-battle.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
$("bShare").onclick = async () => { const f = new File([await blob()], "sekkyaku-battle.png", {type: "image/png"}); try { if (navigator.canShare && navigator.canShare({files: [f]})) await navigator.share({files: [f], text: shareText()}); else { await saveCard(); } } catch (e) { if (e.name !== "AbortError") saveCard(); } };
$("bSave").onclick = saveCard; $("bCopy").onclick = async () => { try { await navigator.clipboard.writeText(shareText()); $("bCopy").textContent = "コピーしました"; } catch (e) { $("bCopy").textContent = "コピーできませんでした"; } setTimeout(() => { $("bCopy").textContent = "文章をコピー"; }, 1600); };

// ---------------------------------------------------------------- 画面の切りかえ
const attract = () => { newBattle(YOKAI[(store.d.plays || 0) % 3], 20260102); bot = createClerkAI(5, {read: 100, jitter: 3, slip: 0, guard: 0, combo: 100}); };
function titleUI() {
  const m = modeOf(), b = store.d.night[m]; $("bMode").textContent = `難しさ：${MODES[m].name}${MODES[m].sub ? "（" + MODES[m].sub + "）" : ""}`; $("tBest").textContent = b ? `自己ベスト ${b.score.toLocaleString("ja-JP")}点・ランク${b.rank}・${b.reach === 5 ? "一夜クリア！" : WAVES[b.reach].name + "まで"}` : "初出勤、お待ちしています";
}
$("bMode").onclick = () => { unlock(); sfx("ui"); const k = ["normal", "easy", ...(store.d.won ? ["hard"] : [])]; store.d.mode = k[(k.indexOf(modeOf()) + 1) % k.length]; store.save(); titleUI(); };
function toTitle() { mode = "title"; for (const k of ["hud", "pad", "bPause", "select", "result", "cardv", "pause", "coach", "rres", "xp", "pick", "skip"]) show(k, false); show("title"); music("title"); setDanger(false); wake(); titleUI(); tut = null; paused = false; attract(); layout(); }
function toSelect() {
  toTitle(); mode = "select"; show("title", false); show("select"); $("exp").checked = !!store.d.expert; const box = $("cards"); box.textContent = ""; const WK = ["レシート", "スキャン", "ルール"];
  for (const id of YOKAI) { const b = document.createElement("button"), r = store.d.best[id], n = INFO[id]; b.className = "yk"; b.dataset.id = id; b.innerHTML = `<div class="pic" style="--c:${n.color}"></div><div><h3>${n.name}</h3><p>${n.ttl}<br>${n.style}<br>弱点：${WK[CHARS[id].weak]}</p><p class="rec">${r ? `最高ランク ${r.rank}　${r.score.toLocaleString("ja-JP")}点` : "はじめてのお客様"}</p></div>`; b.firstChild.append(stage.snapshot(id, 240)); b.onclick = () => { unlock(); sfx("ui"); begin(id); }; box.append(b); }
  stage.setYokai(foe); layout();
}
$("bStart").onclick = () => { unlock(); sfx("ui"); startRun(); }; $("bList0").onclick = () => { unlock(); sfx("ui"); toSelect(); }; $("nAgain").onclick = () => { unlock(); sfx("ui"); startRun(); }; $("nHome").onclick = toTitle; $("nCard").onclick = openCard; $("bTut").onclick = () => { unlock(); begin("tofu", {tutorial: true}); };
$("bBack").onclick = toTitle; $("bList").onclick = toSelect; $("bAgain").onclick = () => { unlock(); sfx("ui"); begin(foe); }; $("bCard").onclick = openCard; $("bCardX").onclick = () => show("cardv", false); $("bPause").onclick = pause; $("bResume").onclick = resume; $("bQuit").onclick = toTitle; $("exp").onchange = e => { store.d.expert = e.target.checked; store.save(); };
const muteUI = () => { setMuted(!!store.d.mute); $("bMute").textContent = $("bMute2").textContent = store.d.mute ? "音：なし" : "音：あり"; }; $("bMute").onclick = $("bMute2").onclick = () => { store.d.mute = !store.d.mute; store.save(); unlock(); muteUI(); sfx("ui"); }; muteUI();
const vol = () => { const v = store.d.vol = store.d.vol || {b: 60, s: 80}; $("vB").value = v.b; $("vS").value = v.s; setVol(v.b / 100, v.s / 100); }; vol(); for (const [id, k] of [["vB", "b"], ["vS", "s"]]) $(id).oninput = e => { store.d.vol[k] = +e.target.value; setVol(store.d.vol.b / 100, store.d.vol.s / 100); store.save(); };

// ---------------------------------------------------------------- 描画
function viewState() {
  const o = S.f[1], mv = moveOf(o), st = pending ? "hurt" : o.st; let p = 0, q = 0, fake = false;
  if (o.st === "charge") p = Math.min(1, o.t / (mv.min * .8)); if (o.st === "strike") { p = 1; const h = nextHit(o), pv = o.hit ? hitsOf(o)[o.hit - 1].at + RULES.grace : 0; if (h) { q = Math.min(1, (o.t - pv) / (h.at - pv)); fake = !!h.fake; } else q = 1; }
  return {st, mv: o.mv === 3 && run && st === "strike" && nextHit(o) && nextHit(o).blind ? nextHit(o).attr : o.mv, p, q, hit: o.hit, fake, gate: run && run.gate};
}
function updateHud(dt) {
  const [a, b] = S.f, set = (id, v) => { $(id).style.transform = `scaleX(${v})`; }, k = x => 1 - Math.exp(-x * dt); const tl = a.hp / CHARS[a.char].hp, fm = run ? foeMax : CHARS[b.char].hp, tr = pending ? hud.r : run && !run.cur ? 0 : b.hp / fm; hud.l = tl; hud.r = tr; if (!S.freeze) { hud.ld += (tl - hud.ld) * k(5); hud.rd += (tr - hud.rd) * k(5); } set("hpL", tl); set("hpLd", Math.max(tl, hud.ld)); set("hpR", tr); set("hpRd", Math.max(tr, hud.rd));
  $("hpLn").textContent = a.hp; $("hpRn").textContent = Math.round(tr * fm); $("hpL").parentNode.parentNode.classList.toggle("low", tl < .3); if (run) { const bs = waveOf(run).kind === "boss", left = Math.ceil(run.bossT / TPS); $("clock").firstElementChild.textContent = bs ? "夜明けまで" : `${run.wave + 1} / 5`; $("clk").textContent = bs ? String(left) : `${2 + (run.wave > 1 ? 1 : 0)}:${String(Math.min(59, (run.wave % 2) * 30 + Math.floor(run.wt / TPS))).padStart(2, "0")}`; $("clock").classList.toggle("hot", bs && left <= 20); set("xpG", Math.min(1, run.xp / needXp(run.lv))); $("lv").textContent = "Lv" + run.lv; $("sc").textContent = run.score.toLocaleString("ja-JP"); if (run.phase === "pick") { set("pkG", Math.max(0, 1 - run.t / LIMIT.pick)); $("pick").classList.toggle("go2", run.t > LIMIT.pickLock); } }
  else { const sec = Math.ceil(S.clock / TPS), m = 60 - sec; $("clock").firstElementChild.textContent = "AM"; $("clk").textContent = m >= 60 ? "3:00" : `2:${String(m).padStart(2, "0")}`; $("clock").classList.toggle("hot", sec <= 10); }
  set("gR", b.gauge / 100); $("gR").parentNode.classList.toggle("full", b.gauge >= 100); $("gRt").textContent = b.gauge >= 100 ? "大技、来るぞ！" : "大技"; const full = a.gauge >= 100; set("spG", a.gauge / 100); $("bSp").classList.toggle("full", full); $("spT").textContent = full ? "よくあること！" : `必殺 ${a.gauge}%`; if (full && !hud.full) sfx("ready"); hud.full = full;
  if (a.combo !== hud.combo) { hud.combo = a.combo; $("combo").innerHTML = a.combo > 1 ? `${a.combo}<small> コンボ</small>` : ""; }
}
function render(dt) {
  const v = viewState(), o = S.f[1]; big += ((v.mv === 3 && (v.st === "charge" || v.st === "strike") || pending ? 1 : 0) - big) * (1 - Math.exp(-8 * dt)); if (!run && S.phase === "over" && !pending) { if (S.winner === 0) stage.ko = Math.min(1, stage.ko + dt * 1.6); else stage.winPose = true; }
  stage.update(dt, v, {danger: mode === "play" && S.f[0].hp < 30 ? 1 : 0, big: mode === "finale" ? 0 : big, guard: S.f[0].st === "guard", calm: fx.calm, run: mode === "play" ? run : null}); stage.render();
  if (mode === "play") {
    let ring = null; const h = nextHit(o); if (h && !pending && fighting() && (o.st === "strike" || o.mv < 3)) { const [x, y] = stage.focus(); ring = {x, y: y + 34 * fx.u, attr: h.attr, until: untilHit(o), charge: o.st === "charge", p: Math.min(1, o.t / 12), fake: !!h.fake && o.mv === 3, hide: run ? !!h.blind : !!store.d.expert, next: run && o.mv < 3 ? hitsOf(o).slice(o.hit + 1).filter(z => !z.fake) : null}; }
    let memo = null; const rings = []; if (run) {
      if (S.side && !pending && fighting()) { const [x, y] = stage.sidePos(S.side); rings.push({x, y, attr: S.side.attr, until: S.side.at - S.side.t, k: .8, side: true, p: 1, label: S.side.at - S.side.t > 7 ? "横から！" : ""}); }
      const mv = moveOf(o); if (mv && mv.seq && !pending && (o.st === "charge" || o.st === "strike")) memo = {x: innerWidth / 2, y: innerHeight > innerWidth ? 186 : 156, list: o.q, total: o.st === "charge" ? o.seq : o.q.length, shown: o.st === "charge", done: o.hit};
      setDanger(S.f[0].hp < 30 || run.queue.length >= 3 || (waveOf(run).kind === "boss" && run.bossT < 20 * TPS)); if (hints && run.phase === "fight" && (run.easy || run.wave === 0)) { const t = threats(run).find(z => !z.fake); setDim(0, t && !t.blind && t.until <= 20 && S.f[0].st !== "tech" ? 1 << t.attr : 0); }
    }
    fx.draw(dt, {ring, rings, memo, run, pics: stage.pics, head: yokaiHead()}); updateHud(dt);
  } else if (mode === "finale") { const win = run.out === "win"; fx.draw(dt, {head: [0, 0], under: win ? null : g => drawLose(fx, g, endT, {dawn: last.dawn, reached: WAVES[run.wave].name})}); if (win) { const g = fx.g; g.save(); drawWin(fx, g, endT, {score: last.score, rank: last.rank}); g.restore(); }
  } else fx.draw(dt, {head: [0, 0]});
}
// dt 秒ぶん進める（固定 60tick）。自動テストと動画の書き出しは、これを直接呼ぶ
function advance(dt) {
  if (!paused) { acc += dt * slow * TPS; let n = 0; while (acc >= 1 && n++ < 12) { acc--; tick(); } if (acc > 12) acc = 0; }
  if (mode === "finale") { finaleTick(dt); render(mode === "finale" ? dt : 0); return; }
  if (run) { render(paused ? 0 : dt); return; }
  if (S.phase === "over" && mode === "play" && !pending) { const p = endT; endT += dt; const win = S.winner === 0; if (p < .55 && endT >= .55) { slow = 1; fx.word(win ? "接客、完了！" : "閉店…", {y: innerHeight * .38, size: 64, life: 1.7, rot: -.06, rise: 4, fill: win ? "#ffe14a" : "#b9c2d8", edge2: win ? "#2a9a55" : "#3d1220"}); if (win) fx.word("深夜には、よくあること。", {y: innerHeight * .38 + 74 * fx.u, size: 28, life: 1.7, rise: 4}); sfx(win ? "win" : "lose"); } if (endT > 2.35) finish(); }
  else if (S.phase === "over" && (mode === "title" || mode === "select") && (endT += dt) > 1.6) attract();
  render(paused ? 0 : dt * (S.phase === "over" && !pending && endT < .55 ? .45 : 1));
}
let prev = 0, slowFrames = 0, frames = 0, manual = false;
function frame(now) { requestAnimationFrame(frame); if (manual) return; const dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now; if (mode === "play" && !paused && dt > .024) slowFrames++; if (++frames === 150) { if (slowFrames > 90 && dpr > 1) { dpr = Math.max(1, dpr - .5); layout(); } frames = slowFrames = 0; } advance(dt); }
if (DEBUG) window.__battle = {threats, get S() { return S; }, get mode() { return mode; }, get last() { return last; }, get rec() { return rec; }, get tut() { return tut; }, hash, play, begin, startRun, playRun, hashRun, get run() { return run; }, setRunBot: o => { bot = o ? createRunBot(o.seed || 3, o) : null; }, endFinale, get endT() { return endT; }, audioInfo, setLog, setTime, renderLog, music, advance, render, setManual: v => { manual = v; }, setBot: o => { bot = o ? createClerkAI(o.seed || 3, o) : null; }, toTitle, toSelect, stage, fx, press: (b, on) => on ? down("t" + b, b) : up("t" + b), BTN, store, pause, resume};
(async () => { try { await Promise.all([document.fonts.load('20px "Dela Gothic One"', "深夜2"), document.fonts.load('900 20px "Zen Maru Gothic"', "深夜2")]); } catch (e) { /* 端末のフォントで続ける */ } stage.prepare(["tofu", "chochin", "hitotsume", "kasa", "nura"]); attract(); music("title"); titleUI(); layout(); $("bStart").textContent = "出勤する"; $("bStart").disabled = false; requestAnimationFrame(frame); })();
