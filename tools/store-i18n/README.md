# Google Play のストア画像（15 言語）

`fastlane/metadata/android/<言語コード>/images/` に入っている、言語別のスクリーンショット（1080×1920 × 5 枚）とフィーチャーグラフィック（1024×500）の作り方です。

- 言語: ja-JP, en-US, es-419, pt-BR, de-DE, fr-FR, it-IT, ko-KR, zh-TW, id, ru-RU, vi, tr-TR, th, ar
- ゲーム画面は、ja-JP では日本語版、それ以外の言語では英語版を使う（ゲームは日本語と英語に対応）
- スクリーンショットの上に、その言語のキャプションを 1 文（`captions.json` の `captions`。`\n` は改行位置）
- フィーチャーグラフィックには、Google Play に登録済みのその言語のタイトル（`captions.json` の `title`。Check Google Play で取得したもの。変えない）
- 文字は Noto 系のフォント（Noto Sans / JP / KR / TC / Thai / Arabic）。アラビア語は右から左に組み、地球と文字の左右を入れ替える

| ファイル | 役割 |
| --- | --- |
| `captions.json` | 言語ごとのキャプション・タイトル・フォント・ゲーム画面の言語 |
| `capture-game.js` | ゲームを自動操作して、日本語版・英語版のゲーム画面を 5 場面ずつ撮る |
| `shot.html` | スクリーンショットの合成ページ（キャプション＋ゲーム画面） |
| `globe.html` | フィーチャーグラフィック用の地球（背景透過）を描く |
| `feature.html` | フィーチャーグラフィックの合成ページ（タイトル＋地球） |
| `render.js` | 15 言語分の画像をまとめて作る |

## 作り直す手順

Playwright と Chromium が入っている環境で、リポジトリのルートから行います。

```bash
# 1. Noto フォントを用意し、リポジトリのルートに .fonts として見えるようにする（コミットしない）
mkdir -p /tmp/fonts && (cd /tmp/fonts && npm init -y && npm install @fontsource/noto-sans @fontsource/noto-sans-jp @fontsource/noto-sans-kr @fontsource/noto-sans-tc @fontsource/noto-sans-thai @fontsource/noto-sans-arabic)
ln -sfn /tmp/fonts/node_modules/@fontsource .fonts
mkdir -p /tmp/raw /tmp/out && ln -sfn /tmp/raw .store-raw

# 2. ゲームを配信する
python3 -m http.server 8123 &

# 3. ゲーム画面を撮る → 合成する
node tools/store-i18n/capture-game.js /tmp/raw
node tools/store-i18n/render.js /tmp/out
```

`/tmp/out/<言語>-shot-<番号>.png` と `/tmp/out/<言語>-feature.png` を、`fastlane/metadata/android/<言語>/images/phoneScreenshots/<番号>.png` と `featureGraphic.png` にコピーします。
`render.js` は言語ごとにフォントが読み込めたか（`font true`）を表示します。タイ語・アラビア語・韓国語・中国語は、□（豆腐）や文字化けがないかを目でも確認してください。
