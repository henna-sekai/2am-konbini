(function () {
  "use strict";
  const C = RushCore, A = RushAudio, $ = id => document.getElementById(id), stage = $("stage"), fmt = n => Math.round(n).toLocaleString("ja-JP");
  const TEST = location.hash === "#test", perf = () => performance.now() / 1000;
  // ---- 保存（この端末だけ）。使えない端末でも遊べる
  const KEY = "kbrush_v1", DEF = {best: 0, bestCombo: 0, plays: 0, day: null, set: {snd: true, vib: true, low: null}};
  const num = x => Number.isFinite(x) && x >= 0 ? x : 0;
  let save = JSON.parse(JSON.stringify(DEF));
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === "object") { save.best = num(s.best); save.bestCombo = num(s.bestCombo); save.plays = num(s.plays); if (s.day && typeof s.day.d === "string" && Array.isArray(s.day.h)) save.day = {d: s.day.d, best: num(s.day.best), h: s.day.h.filter(Number.isFinite).slice(-8)}; if (s.set) for (const k of ["snd", "vib", "low"]) if (typeof s.set[k] === "boolean") save.set[k] = s.set[k]; } } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch (e) { return false; } };
  const low = () => save.set.low === null ? matchMedia("(prefers-reduced-motion: reduce)").matches : save.set.low;
  const today = () => { const q = TEST && new URLSearchParams(location.search).get("seed"); if (q) return q; return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); /* 日本時間の日付 */ };
  const vib = p => { if (save.set.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

  let view; try { view = new RushView($("c")); } catch (e) { $("err").hidden = false; $("err").firstElementChild.textContent = "この端末では3D表示（WebGL）を使えないため、遊べません。別のブラウザでお試しください。"; window.__rushReady = true; return; }
  let st = "title", g = null, t0 = 0, hold = 0, beatI = 0, endAt = 0, lastT = "", lastS = -1, autoI = 0, lastFrame = 0, seenTip = {}, tipUntil = 0, cnt = 0;
  const PRE = 1.3, now = () => perf() - t0;

  // ---- 文字の演出
  const re = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const judge = (k, a, b = "") => { const j = $("judge"); j.dataset.k = k; j.firstElementChild.textContent = a; j.lastElementChild.textContent = b; re(j, "run"); };
  const banner = (a, b, cls) => { const x = $("banner"); x.className = cls || ""; x.firstElementChild.textContent = a; x.lastElementChild.textContent = b; re(x, "run"); };
  const tip = (s, sec) => { $("tip").textContent = s; $("tip").classList.add("on"); tipUntil = now() + sec; };
  const pops = Array.from({length: 14}, () => $("pops").appendChild(document.createElement("span"))); let pi = 0;
  const pop = (v, x, big) => { const e = pops[pi = (pi + 1) % pops.length], p = view.screen(x, .9, -.2); e.textContent = "+" + fmt(v); e.className = big ? "big" : ""; if (!e.animate) return; const dx = (Math.random() - .5) * 60; e.animate([{opacity: 1, transform: `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${low() ? 1 : 1.35})`}, {opacity: 1, transform: `translate(${p[0] + dx * .5}px,${p[1] - 70}px) translate(-50%,-50%) scale(1)`, offset: .35}, {opacity: 0, transform: `translate(${p[0] + dx}px,${p[1] - 190}px) translate(-50%,-50%) scale(.9)`}], {duration: big ? 900 : 620, easing: "ease-out", fill: "both"}); };
  const combo = () => { const c = g.combo; $("combo").classList.toggle("on", c > 1); if (c > 1) { $("cNum").textContent = c; $("cMul").textContent = "×" + g.mult * (g.fever() ? 2 : 1); re($("cNum"), "p"); } };

  // ---- 画面の切りかえ
  const show = s => { st = s; $("title").hidden = s !== "title"; $("pause").hidden = s !== "pause"; $("result").hidden = s !== "result"; $("hud").hidden = !["play", "pause", "count", "ending"].includes(s); if (s === "title" || s === "result") { stage.classList.remove("fever"); $("tip").classList.remove("on"); ["judge", "banner"].forEach(i => $(i).classList.remove("run")); } };
  const looks = () => { view.low = low(); stage.classList.toggle("low", low()); A.on = save.set.snd; $("sSnd").checked = save.set.snd; $("sVib").checked = save.set.vib; $("sLow").checked = low(); $("vibN").textContent = navigator.vibrate ? "" : "この端末・ブラウザは振動に対応していません"; };
  const record = () => { const d = save.day && save.day.d === today() ? save.day.best : 0; $("rec").textContent = save.plays ? `今日のベスト ${fmt(d)}点　自己ベスト ${fmt(save.best)}点` : "商品の並びは、毎日変わります"; };
  function home() { view.reset(); g = null; show("title"); record(); $("bStart").focus({preventScroll: true}); }
  function begin() { A.start(); view.reset(); g = new C.Game(today()); t0 = perf() + PRE; beatI = 0; lastS = -1; lastT = ""; autoI = 0; seenTip = {}; stage.classList.remove("fever"); show("play"); combo(); banner("よーい", "白い線が赤い線に重なったらタップ", "cool"); A.play("ready"); A.play("go", {}, PRE); $("live").textContent = "スタート"; }
  function pause() { if (st !== "play" && st !== "count") return; hold = st === "count" ? hold : now(); show("pause"); $("pT").textContent = "一時停止"; $("bResume").textContent = "つづける"; $("pLinks").hidden = false; $("bResume").focus({preventScroll: true}); }
  function settings() { show("pause"); $("title").hidden = true; $("pT").textContent = "音・振動の設定"; $("bResume").textContent = "もどる"; $("pLinks").hidden = true; }
  function resume() { A.start(); if (!g) { show("title"); return; } show("count"); cnt = perf(); banner("再開", "1.5秒後に動きます", "cool"); }

  // ---- ルールからの知らせを、絵と音と振動にする
  const R = Math.random;
  function react(e) {
    const n = e.note;
    if (e.k === "hit") {
      n.hitAt = e.t; const late = e.d > 0; judge(e.perfect ? "p" : "g", e.perfect ? "PERFECT" : "GOOD", e.perfect ? "" : late ? "すこし遅い" : "すこし早い"); pop(e.v, .5, e.full); A.play("scan", {combo: g.combo, perfect: e.perfect}); vib(e.perfect ? 14 : 8); combo();
      const col = e.perfect ? ["#8dffe0", "#ffffff", "#ffd34d"] : ["#ffffff", "#9fb4d8"];
      if (n.type === "giant") { const h = g.byId.get(n.part === 1 ? n.id : n.head); if (n.part === 2) { view.toss(h, {v: [6, 11, 0], w: [3, .6, 2], l: .9}); view.burst(0, .8, 0, 34, ["#ff8a1e", "#ffd34d", "#ffffff"]); view.bump(.24); A.play("big"); vib([20, 20, 30]); } else { view.burst(0, .6, 0, 10, col); view.bump(.08); } }
      else { const s = (n.id % 2 ? 1 : -1); view.toss(n, e.perfect ? {v: [s * (3 + R() * 2), 9 + R() * 2, 3], w: [7, 5, 6]} : {v: [s * 3, 6, 2], w: [3, 2, 3]}); view.burst(0, .5, 0, e.perfect ? 14 : 5, col); view.bump(e.perfect ? .06 : .03); }
      if (n.type === "split") { A.play("split", {}, .03); } if (g.combo % 10 === 0) view.hop(g.combo / 10 % 2);
    } else if (e.k === "miss") {
      judge("m", "MISS", {late: "見のがした", early: "早すぎ", slow: "遅すぎ", empty: "空打ち −80", ghost: "お化けをさわった！"}[e.why]); A.play(e.why === "ghost" ? "ghost" : "miss"); vib(e.why === "ghost" ? [40, 40, 60] : 45); view.bump(e.why === "ghost" ? .2 : .1); combo();
      if (n && e.why !== "late") { if (n.type === "giant" && n.part === 2) { const h = g.byId.get(n.head); view.toss(h, {v: [0, 3, 5], w: [1, 0, 1], l: .5}); } else if (!(n.type === "giant")) view.toss(n, {v: [0, e.why === "ghost" ? 7 : 2, 6], w: [2, e.why === "ghost" ? 12 : 1, 1], l: .55}); }
    } else if (e.k === "safe") { judge("s", "見送りOK"); pop(e.v, 0); A.play("safe"); }
    else if (e.k === "fever") {
      stage.classList.add("fever"); banner("無敵レジ！", "全部おまかせ。金の商品だけ狙え", "gold"); $("gName").textContent = "無敵"; A.play("fever"); vib([30, 30, 30, 30, 80]); view.bump(.28); view.hop(0); view.hop(1); $("judge").classList.remove("run"); tip("金の商品を、線でタップ", 5);
      e.swept.forEach((n, i) => { const o = view.live.get(n.id); if (o) { const z = o.position.z; view.toss(n, {v: [(i % 2 ? 1 : -1) * (4 + R() * 4), 9 + R() * 4, R() * 2], w: [6, 6, 6], l: 1}); view.burst(0, .6, z, 8, ["#ffd34d", "#ffffff", "#ff8a1e"]); } }); $("live").textContent = "無敵レジ発動"; combo();
    } else if (e.k === "auto") { const s = (n.lane || 0) || (R() < .5 ? -.5 : .5); view.toss(n, {v: [Math.sign(s) * (5 + R() * 4), 8 + R() * 5, -3 + R() * 4], w: [8, 7, 9], l: .7}); view.burst(s * .6, .5, 0, 4, ["#ffd34d", "#fff", "#8dffe0"]); A.play("auto", {i: autoI++}); if (autoI % 2) pop(e.v, s * 1.2); if (autoI % 4 === 0) vib(6); }
    else if (e.k === "gold") { judge("y", e.perfect ? "金 PERFECT" : "金 GOOD"); pop(e.v, 0, true); A.play("gold", e); vib(e.perfect ? 30 : 15); view.toss(n, {v: [n.id % 2 ? 7.5 : -7.5, 12, -3], w: [3, 14, 4], l: .8}); view.burst(0, .8, 0, 22, ["#ffd34d", "#fff6c8", "#ffffff"]); view.bump(.12); combo(); }
    else if (e.k === "goldLost") judge("g", "おしい", "金は線の上で");
    else if (e.k === "feverEnd") { stage.classList.remove("fever"); $("gName").textContent = "無敵レジ"; A.play("feverEnd"); if (e.t < C.DUR - 2) banner("通常レジ", `レベル${g.level}：判定がきびしくなる`, "cool"); $("tip").classList.remove("on"); $("live").textContent = "無敵おわり"; combo(); }
    else if (e.k === "end") { st = "ending"; endAt = perf(); stage.classList.remove("fever"); banner("閉店！", "30秒終了", ""); A.play("end"); vib(120); $("tip").classList.remove("on"); $("live").textContent = "30秒終了"; }
  }
  const TIPS = {giant: "長い商品は、前と後ろの線で2回", ghost: "お化けは、さわらず見送る", split: "ふえる商品は、続けて3回"};
  function hints(t) { if (save.plays > 4) return; if (t < 3 && !seenTip.a) { seenTip.a = 1; tip("白い線が赤い線に重なったらタップ", 4.5); } if (g.fever()) return; for (const n of g.notes) { if (n.t > t + 1.5) break; if (!n.done && TIPS[n.type] && !seenTip[n.type] && n.t > t + .8 && n.part !== 2) { seenTip[n.type] = 1; tip(TIPS[n.type], 2.4); } } }

  function finish() {
    const s = g.stats(), day = save.day && save.day.d === g.seed ? save.day : {d: g.seed, best: 0, h: []}, nw = s.score > save.best && save.plays > 0;
    day.h = day.h.concat(s.score).slice(-8); day.best = Math.max(day.best, s.score); save.day = day; save.best = Math.max(save.best, s.score); save.bestCombo = Math.max(save.bestCombo, s.combo); save.plays++; const ok = store();
    $("rDate").textContent = g.seed.replace(/-/g, "/") + "　本日の並び"; $("rRank").textContent = s.rank; $("rRank").setAttribute("aria-label", "ランク" + s.rank); $("rScore").textContent = fmt(s.score) + "点"; $("rNew").hidden = !nw;
    const rows = [["最高コンボ", s.combo], ["PERFECT率", Math.round(s.rate * 100) + "%"], ["PERFECT / GOOD / MISS", `${s.perfect} / ${s.good} / ${s.miss}`], ["無敵レジ", s.fevers + "回　金 " + (g.n.goldPerfect + g.n.goldGood) + "/" + g.n.gold], ["今日のベスト", fmt(day.best) + "点"], ["自己ベスト", fmt(save.best) + "点"]];
    $("rRows").replaceChildren(...rows.flatMap(([a, b]) => { const x = document.createElement("dt"), y = document.createElement("dd"); x.textContent = a; y.textContent = b; return [x, y]; }));
    const mx = Math.max(1, ...day.h), p = document.createElement("p"); p.textContent = "今日の" + (day.h.length > 1 ? "伸び" : "1回目"); $("rHist").replaceChildren(p, ...day.h.map((v, i) => { const b = document.createElement("i"); b.style.height = Math.max(5, v / mx * 100) + "%"; if (i === day.h.length - 1) b.className = "now"; b.title = fmt(v) + "点"; return b; }));
    const ms = Math.round(s.offset * 1000); let who = "shin", say;
    if (!ok) say = "この端末では記録を保存できませんでした。"; else if (s.clean && s.score > 0) { who = "rei"; say = "…ノーミス。金もぜんぶ。機械ですか。"; } else if (g.n.ghostHit > 1) { who = "rei"; say = "…お化けは、押さずに見送ってください。"; } else if (g.n.empty > 8) { who = "rei"; say = "…連打は減点です。線をよく見て。"; } else if (Math.abs(ms) >= 15 && s.perfect + s.good > 8) say = ms > 0 ? `平均${ms}ミリ秒おそめ。気持ち早く押すとPERFECT増えるっす！` : `平均${-ms}ミリ秒はやめ。ひと呼吸おくとPERFECT増えるっす！`; else if (s.rank === "S" || s.rank === "A") { who = "rei"; say = "…いい手つきです。次は、もっと速く。"; } else if (s.fevers && g.n.goldPerfect + g.n.goldGood === g.n.gold) say = "金、ぜんぶ取ったんすか！ あとは通常レジのPERFECTっすね。"; else if (s.fevers) say = "無敵レジ、気持ちよかったっすね！ 金をもっと狙えますよ。"; else say = "続けてピッとすると、無敵レジになるっす！";
    $("rFace").src = `assets/${who}_face.jpg`; $("rFace").alt = who === "rei" ? "レイ" : "シン"; $("rSay").textContent = say;
    view.reset(); show("result"); $("result").scrollTop = 0; re(document.querySelector(".receipt"), "print"); A.play("print"); if (nw) A.play("best", {}, .75); $("bAgain").focus({preventScroll: true});
    $("live").textContent = `結果 ${s.score}点 ランク${s.rank} 最高コンボ${s.combo}${nw ? " 自己ベスト更新" : ""}`; window.__last = s;
  }

  // ---- 毎フレーム
  function loop() {
    requestAnimationFrame(loop); const p = perf(), dt = Math.min(.05, Math.max(.001, p - lastFrame)); if (lastFrame) view.adapt((p - lastFrame) * 1000); lastFrame = p;
    if (st === "count" && p - cnt >= 1.5) { t0 = p - hold; lastFrame = p; show("play"); }
    let t = p * 1; if (g) {
      t = st === "pause" || st === "count" ? hold : Math.min(now(), C.DUR);
      if (st === "play") {
        if (t >= 0) g.update(t); g.take().forEach(react);
        for (; beatI < g.beats.length && g.beats[beatI] < t + .12; beatI++) { const b = g.beats[beatI]; if (b > t - .05 && !g.fever(b)) A.play("beat", {}, b - t); }
        const f = g.fever(t); if (f) { const k = Math.floor((t - f.a) / .23); if (k !== f.k) { f.k = k; A.play("beat", {fever: true}); } }
        hints(t); if (t > tipUntil) $("tip").classList.remove("on");
      }
      const left = Math.max(0, C.DUR - Math.max(0, t)).toFixed(1); if (left !== lastT) { $("time").textContent = lastT = left; $("time").parentNode.classList.toggle("last", left <= 5); }
      if (g.score !== lastS) $("score").textContent = fmt(lastS = g.score);
      const f = g.fever(t); $("gBar").style.transform = `scaleX(${f ? Math.max(0, (f.b - t) / (f.b - f.a)) : g.gauge / g.need})`;
      if (st === "ending" && p - endAt > 1.25) finish();
    }
    view.frame(g, t, st === "pause" || st === "count" ? .0001 : dt);
  }

  // ---- 入力：指1本（最初の指だけ）・キーボード
  const press = ts => { if (st !== "play") return; let t = now(); const lag = ts ? performance.now() - ts : 0; if (lag > 0 && lag < 60) t -= lag / 1000; if (t < 0) return; g.tap(Math.max(t, g.t)); g.take().forEach(react); };
  stage.addEventListener("pointerdown", e => { if (e.target.closest("button,a,input,label") || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return; if (st === "play") { e.preventDefault(); press(e.timeStamp); } });
  addEventListener("keydown", e => { if (e.repeat) { if (st === "play") e.preventDefault(); return; } if (e.key === "Escape") { if (st === "play") pause(); else if (st === "pause") resume(); return; } if (st === "play" && [" ", "Enter", "ArrowDown", "j", "J"].includes(e.key) && e.target !== $("bPause")) { e.preventDefault(); press(e.timeStamp); } });
  stage.addEventListener("contextmenu", e => e.preventDefault()); stage.addEventListener("touchstart", e => { if (st === "play" && !e.target.closest("button")) e.preventDefault(); }, {passive: false});
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); A.sleep(); } else if (st !== "title") A.start(); }); addEventListener("blur", () => { if (!TEST) pause(); });
  $("bStart").onclick = $("bAgain").onclick = $("bRetry").onclick = begin; $("bHome").onclick = $("bHome2").onclick = home; $("bPause").onclick = pause; $("bResume").onclick = resume; $("bSet").onclick = settings;
  for (const [id, k] of [["sSnd", "snd"], ["sVib", "vib"], ["sLow", "low"]]) $(id).onchange = e => { save.set[k] = e.target.checked; store(); looks(); if (k === "snd" && e.target.checked) { A.start(); A.play("scan", {combo: 0, perfect: true}, .05); } if (k === "vib" && e.target.checked) vib(20); };
  const fit = () => view.size(stage.clientWidth, stage.clientHeight);
  addEventListener("resize", fit); $("c").addEventListener("webglcontextlost", e => { e.preventDefault(); pause(); $("live").textContent = "表示が中断されました"; }); 
  const ready = () => { ["snack", "giant", "split", "ghost"].forEach((k, i) => { $("k" + i).src = view.thumb(k); }); fit(); looks(); record(); $("bStart").disabled = false; $("bStart").textContent = "レジを開ける"; window.__rushReady = true; lastFrame = 0; requestAnimationFrame(loop); };
  // 絵に文字を描くので、書体を待つ（来なければ端末の書体で始める）
  const wait = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('900 40px "Zen Maru Gothic"', "牛乳特大からあげふえるさわるな回ラムネチョコめん24時間爆速レジピッ×3"), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve(); wait.then(ready, ready);
  if (TEST) window.__rush = {get g() { return g; }, get st() { return st; }, now, view, C, press};
})();
