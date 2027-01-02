# 深夜2時の爆速レジ（試作）

30秒・指1本のスキャンゲーム。`index.html` を開くだけで動きます（サーバー不要。書体だけ Google Fonts、届かないときは端末の書体）。

| ファイル | 役割 |
|---|---|
| `core.js` | ルール・得点・日替わりの並び（画面も音も知らない） |
| `view.js` | 3D表示 |
| `audio.js` | 効果音（すべてその場で合成。録音素材なし） |
| `game.js` | 入力・画面の切りかえ・記録の保存 |
| `assets/sprites.js` | 店・レイ・シンの絵（『夜勤』の自作3Dデータから書き出し） |
| `vendor/three.min.js` | Three.js r147（MIT、`three-LICENSE.txt`） |

- テスト：`node rush/test/core.test.js`、難易度の模擬プレイ：`node rush/test/bots.js`
- 保存先はこの端末の `localStorage` の `kbrush_v1` だけ。送信はしません。
- 難しさは `core.js` 冒頭の `NEED`（無敵の重さ）、`perfectW` / `goodW`（判定の幅）、`beat`（速さ）で変えられます。
- 公開するときは `/rush/` に置く前提です（「ゲーム一覧へ」は1つ上の階層へ戻ります）。
