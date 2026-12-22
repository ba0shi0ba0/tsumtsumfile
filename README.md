# TsumTsum (`canvas-tsum-puzzle`)

HTML5 Canvas と ES Modules で構成されたブラウザ向けツムツム風パズルゲームです。ビルド手順なしでローカルサーバーから直接起動できます。

## 必要環境

- Node.js（ES Modules および `node --test` に対応したバージョン）
- モダンブラウザ

## 起動方法

### Node.js（デフォルト: ポート 8765）

```bash
node scripts/serve.mjs
```

起動時にコンソールへ表示されるアドレス（デフォルトはループバックのポート `8765`）をブラウザで開いてください。ポート番号は `PORT` 環境変数で変更できます。

```powershell
$env:PORT=8080; node scripts/serve.mjs
```

### Windows PowerShell（ポート 8000）

```powershell
.\local-server.ps1
```

起動時に表示されるアドレス（ポート `8000`）をブラウザで開いてください。

## テスト・検証

### 全ユニットテスト

```bash
npm test
```

### TDK（カスタムツム定義）の検証・作成

```bash
npm run tsum:validate
npm run tsum:new
```

### 個別テスト・ベンチマーク

| コマンド | 内容 |
| --- | --- |
| `npm run test:dopa` | DOPA スキルの単体テスト |
| `npm run test:laser-weave` | PHOTON LOOM（laserWeave）スキルの単体テスト |
| `npm run test:tdk` | TDK 関連テスト |
| `npm run test:tdk:browser` | TDK ブラウザテスト |
| `npm run test:evolution` | evolutionTsum スキルの単体テスト |
| `npm run test:evolution:browser` | evolutionTsum ブラウザテスト |
| `npm run test:paper-fold` | paperFold スキルの単体テスト |
| `npm run test:paper-fold:browser` | paperFold ブラウザテスト |
| `npm run test:cross-debug:browser` | クロスデバッグ用ブラウザテスト |
| `npm run benchmark:tdk` | TDK ベンチマーク |
| `npm run benchmark:evolution` | evolutionTsum ベンチマーク |

## 主なファイル構成

- `index.html` / `main.js` / `style.css` — エントリーポイントとレイアウト
- `game.js` — ゲーム進行・入力処理・物理統合・AI / StrongestMode 制御
- `ui.js` — Canvas 描画（HUD・盤面・各種画面）
- `config.js` — 定数・ツム定義・スキルテーブル・アイテム定義
- `battle.js` — ゲームループと CPU 対戦制御
- `tsumPhysics.js` / `tsumSpatialHash.js` — 物理演算と空間ハッシュ
- `tsumImages.js` — ツム画像の読み込み・描画キャッシュ
- `chainInput.js` — 手動チェーンの入力判定・バックトラック処理
- `coronationElsaPlanner.js` / `strongestModeLogic.js` — 戴冠式エルサ向けプランナー・StrongestMode ロジック
- `tdk/` / `tsums/` — TDK（Tsum Development Kit）本体とカスタムツム定義
- `scripts/serve.mjs` — ローカル開発用 HTTP サーバー（Gzip / ETag 対応）

## デバッグ・開発向けオプション

- `node scripts/serve.mjs` は `Cache-Control: no-cache` と `ETag` を返却します。モジュールの `import` はクエリ文字列（`?v=`）なしで統一されています。
- ゲーム画面の通常ログ（`startGame`、アイテム選択、`[COIN]`、`[FINISH]`）は `game.gameplayDebugLogs = true` の場合のみ出力されます。
- iPhone 等でのチェーン入力計測（`Chain Input Telemetry`）の手順は `chain-input-qa.md` を参照してください。
