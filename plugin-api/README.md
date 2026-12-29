# kazamap-plugin-api

> 英語版はコアの [`plugin-api/README.md`](../../../../plugin-api/README.md)。中身は英語版と揃えること。

kazamap の言語・地域のパック（`plugins/<id>/`・まとめのパックの中は `plugins/<まとめ>/<id>/`）のコントラクトと、パックを確認する道具。

| ファイル | 中身 |
|---|---|
| `index.ts` | コントラクト：パックが渡す `RegionPack` とその部品の型・定数（`PLUGIN_API_VERSION` など）。依存を持たない |
| `gen.mjs` | `plugins/*/kazamap-plugin.json` を読み、パックを静的に import する `shared/plugins.gen.ts` を作る（ビルドの前に回る）。取り込むパックの shared を `check_code.ts` に通し、落ちたパックは取り込まない（エラーで理由を出す。例外は `KAZAMAP_PLUGINS_CHECK_EXEMPT` の名指し。結果は中身のハッシュでキャッシュ）。`--list0` で読み込むパックの一覧を出す（CI と書体のビルドが使う）。コードの検査の前に公式の署名を確認し、無いものは `KAZAMAP_PLUGINS_UNSIGNED` の名指しで入れる（結果は plugins.gen.ts の `review`）。`KAZAMAP_PLUGINS=none`（または `--none`）でパック無しでビルドする |
| `signature.mjs` | 公式の審査の署名：contentHash・署名のファイル（`kazamap-plugin.sig`）の形・検証（id と置き場所の一致・期限・失効・最小のバージョン）・取り込むかの判断。`gen.mjs` が使う。見本は `harness/signature_cases.ts`（`npm run plugin:sig`） |
| `sign.mjs` | 署名を出す・確認する（`sign`・`verify`・`public-key`・`hash`。KMS の Ed25519 か、試しの PEM）。パックのリポジトリの署名のジョブが使う |
| `trust.json` | 信頼の表（公開鍵・失効・最小のバージョン）。鍵が 1 つも無いあいだは、未署名のパックを警告して取り込む |
| `ci/` | パックのリポジトリの CI の道具（関門・署名の前の確認・AI の一次レビュー）と設定の手順（`ci/README.md`）。見本は `harness/ci_cases.ts`（`npm run plugin:ci`） |
| `pack_list_check.mjs` | CI の判定で、`gen.mjs --list0` の一覧から漏れたパック（マニフェストが無い・読めないなどで飛ばされたもの）が置き場所に無いことを見る |
| `check.ts` | 公式パックの PR の判定。機械で決められるものを落とし、人が見るもの（SQL・取得のホスト・書体・境界の線）を一覧にする。`--base <git の ref かディレクトリ>` で差分のモード（変わった項目ごとの段 L0〜L4・PR 全体の段・人の一覧は変わったものだけ。全文は `--full`・結果の JSON は `--json`） |
| `snapshot.ts` | 差分のモードの写し（読み込んだパックの中身の項目・関数ごとのハッシュ・取りに行く者ごとのホスト・ファイルの sha256）と、2 つの写しの差分・段。共有のホスト（GitHub・S3 など）の表 `SHARED_HOSTS` もここ。見本は `harness/snapshot_cases.ts`（`npm run plugin:diff`） |
| `check_code.ts` | `check.ts` の shared のコードの検査。TypeScript の構文木と型検査器で、使ってよいグローバル・構文の許可リスト。見本は `harness/check_code_cases.ts`（`npm run plugin:check-code`） |
| `sql_allow.ts` | `check.ts` の SQL の検査。keySql（PG）・sql とマクロ（DuckDB）を構文木で見る許可リスト（関数・演算子・型・節の種類。テーブル・テーブル関数は不可）。SQL は関数でなく `{value}` を 1 回書いたひな形。見本は `harness/sql_allow_cases.ts`（`npm run plugin:sql`） |
| `guard_keys.mjs` | 実行時の守り：パックの `a[k]` のキーが `constructor`・`__proto__` などなら例外にする書き換え。`gen.mjs` が `shared/plugins.guarded/` に書き換えた写しを作り、`plugins.gen.ts` は写しを読む。`check.ts`・ハーネスは `guarded_import.ts` で写してから読む。見本は `harness/guard_keys_cases.ts`（`npm run plugin:guard`） |
| `harness/` | コントラクトテストのハーネス。パックの定義に見本を通し、golden と比べる（JS 版と SQL 版が同じ結果か、など） |
| `template/` | パックの雛形（`kazamap-plugin.json`・空の `RegionPack`・コントラクトテストの枠・パックのリポジトリの CI）。作り方は [docs/plugins/README.md](../docs/plugins/README.md) |
| `ui_texts.ts`・`check_ui_texts.ts` | 画面の文言の訳の型 `UiTexts`（本体の英語から作る）と、パックの `webui/locales/<locale>/` の判定（文字列のオブジェクトだけ・欠けと余りの一覧）。見本は `harness/check_ui_texts_cases.ts`（`npm run plugin:check-ui-texts`） |
| `template_import/` | 取り込みのパック（`kind: "import"`。シナリオだけ）の雛形。見本のシナリオ 1 つとその見本。持てる欄は `scenarioGroups`・`scenarios`・`references`・`texts` だけ（コアの `shared/plugin/registry.ts` の `KIND_FIELDS`。ほかの欄を書くと読み込まない） |

マニフェストの zod のスキーマは、検証する側（コアの `shared/plugin/types.ts`）に置いている（コントラクトに zod を持たせると、zod が 2 つ入るため）。
スキーマと `index.ts` の型が同じ形であることは、コアの型検査で確認している。

## パックから使う

パックが import してよいのは、このコントラクトの**型だけ**（`import type`）と、パックの `shared/` の中のファイルだけ。`__kz_` で始まる名前は使えない（ビルドで追加する守りの関数・印）。

```ts
import type { RegionPack } from "kazamap-plugin-api"
```

`kazamap-plugin-api` は tsconfig の `paths` で `plugin-api/index.ts` に解決する（shared・api・webui の tsconfig に書いてある）。
型だけなので実行時には消え、バンドラの設定は要らない。

## 確認する

kazamap のリポジトリの `api` から回す（DuckDB・PG は api のものを使う）。パックは `plugins/` の外にあってもよい。

```bash
cd api && npm run plugin:check -- ../plugins/us_all/us --official
```

```bash
cd api && npm run plugin:test -- ../plugins/us_all/us
```

- `plugin:check`：PR の判定（`check.ts`）。`--official` はメンテナ（`kazamap-plugin.json` の `maintainers`）が居ないものを落とす
- `plugin:test`：コントラクトテスト。見本はパックの `test/contract.json`（形は `harness/cases.ts`）、結果は `test/contract.golden.json`。
  `--update` で golden を書き直す（差分は必ず目で見る）。コードのキーの PG の式は、PG（`KAZAMAP_CONTRACT_PG_URL` → `GOLDEN_SUPERUSER_URL` → golden の既定）に
  繋がるときだけ JS 版と比べる。`--require-pg` で繋がらなければ落とす
- `plugin:typecheck`：この plugin-api の型検査

コントラクトテストが落とすもの：パックが単独で読み込めない・定義に見本が無い・JS 版と SQL 版（DuckDB のマクロ・PG の式）の結果が違う・
SRID の表に PROJ が知らないものがある・変換の見本がマニフェストの bbox の外に出る・読み手が見本を読めない・golden と違う。

GitHub Actions では `.github/workflows/plugins.yml` が `plugins/` のパックと雛形（`template/`）ごとに両方を回す。
