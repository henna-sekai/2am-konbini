// src → battle/index.html（画像・フォント・プログラムを全部ふくむ 1 ファイル。サーバなしでも、ダブルクリックで遊べる）
import {build} from "esbuild"; import fs from "node:fs";
const root = new URL("..", import.meta.url).pathname, rd = f => fs.readFileSync(root + f, "utf8");
const o = await build({entryPoints: [root + "src/main.js"], bundle: true, minify: true, write: false, format: "iife", target: ["es2020", "safari14"], charset: "utf8", legalComments: "inline", loader: {".jpg": "dataurl", ".png": "dataurl", ".json": "json"}});
const font = (n, f, r = "") => `@font-face{font-family:"${n}";${r}font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(root + "assets/" + f).toString("base64")}) format("woff2")}`;
const L = "unicode-range:U+0020-007E;", css = font("Zen Maru Gothic", "zen.woff2") + font("Dela Gothic One", "dela.woff2") + font("Zen Maru Gothic", "zen-latin.woff2", L) + font("Dela Gothic One", "dela-latin.woff2", L) + "\n" + rd("src/style.css");
const html = rd("src/index.template.html").replace("/*CSS*/", () => css).replace("/*JS*/", () => o.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"));
fs.writeFileSync(root + "index.html", html); console.log("battle/index.html", (html.length / 1048576).toFixed(2), "MB");
