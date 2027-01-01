// 結果カード（1080×1350）。名前などの個人情報は入れない
const F = '"Dela Gothic One",sans-serif', Z = '900 %px "Zen Maru Gothic",sans-serif';
export function drawCard({win, info, rank, title, score, stats, pic, expert}) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d"), T = (s, x, y, size, col, o = {}) => { g.font = o.z ? Z.replace("%", size) : `${size}px ${F}`; g.textAlign = o.al || "center"; g.textBaseline = "alphabetic"; if (o.edge) { g.lineJoin = "round"; g.lineWidth = size * .2; g.strokeStyle = o.edge; g.strokeText(s, x, y, o.max || 980); } g.fillStyle = col; g.fillText(s, x, y, o.max || 980); };
  g.fillStyle = win ? "#123f2a" : "#3d1220"; g.fillRect(0, 0, 1080, 1350); g.save(); g.translate(540, 500); for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.12)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -1200); g.lineTo(90, -1200); g.fill(); } g.restore();
  g.fillStyle = "#f08030"; g.fillRect(0, 0, 1080, 16); g.fillStyle = "#2a9a55"; g.fillRect(0, 16, 1080, 34); T("深夜2時の接客バトル（仮）", 540, 118, 46, "#fff"); T(`${info.name}「${info.ttl}」`, 540, 176, 36, "#ffe9b0", {z: 1});
  g.fillStyle = info.color; g.beginPath(); g.arc(540, 470, 262, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = "#17111a"; g.stroke(); g.save(); g.beginPath(); g.rect(0, 190, 1080, 530); g.clip(); g.drawImage(pic, 540 - 300, 175, 600, 600); g.restore();
  g.save(); g.translate(215, 360); g.rotate(-.14); T(rank, 0, 90, 270, win ? "#ffe14a" : "#c9c2d6", {edge: "#17111a"}); g.restore(); g.save(); g.translate(860, 655); g.rotate(-.1); T(win ? "接客完了" : "閉店…", 0, 0, 88, win ? "#ff5a47" : "#9fb0d8", {edge: "#fff"}); g.restore();
  g.fillStyle = "#fffdf6"; g.beginPath(); g.moveTo(90, 740); g.lineTo(990, 740); g.lineTo(990, 1200); for (let i = 0; i < 20; i++) { g.lineTo(990 - i * 45 - 22, 1180); g.lineTo(990 - i * 45 - 45, 1200); } g.fill();
  T(title, 540, 822, 58, "#17111a", {max: 820}); T(`接客スコア ${score.toLocaleString("ja-JP")}${expert ? "　熟練" : ""}`, 540, 888, 42, "#d8262e"); g.fillStyle = "#bbb"; for (let x = 130; x < 950; x += 24) g.fillRect(x, 914, 13, 4);
  stats.forEach(([k, v], i) => { const x = 130 + i % 2 * 425, y = 976 + (i >> 1) * 66; T(k, x, y, 32, "#6b5a3e", {al: "left", z: 1}); T(v, x + 385, y, 42, "#17111a", {al: "right"}); });
  T(info[win ? "win" : "lose"].split("\n").slice(-1)[0].replace("→ ", ""), 540, 1128, 31, "#2a7a45", {z: 1, max: 840}); T("深夜には、よくあること。", 540, 1295, 62, "#fff"); return c;
}
