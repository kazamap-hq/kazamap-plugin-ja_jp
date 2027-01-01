# 外への接続の一覧

> 対象：kazamap を運用する人・ファイアウォールやプロキシの許可を決める人・閉域網で動かす人。
> 英語版はコアの [`docs/guide/network.md`](../../../../../docs/guide/network.md)。**見出しの番号は英語版と揃えること**。
> 洗い出しは webui・api・tile-server・render のコードを読んだもの。SES・SSM・Firebase の SDK が実際につなぐホストは SDK の既定から見込んだもので、通信を記録して確認してはいない。
> **閉域網で動かす手順（§6）はセキュリティの判断に関わるので、本番の前に人がレビューすること**

---

## 1. はじめに

kazamap は、テレメトリ（利用状況の送信）をしません。外へつなぐのは、地図を表示するときと、管理者や利用者が外のものを使う設定・操作をしたときだけです。

何も設定しないで使い始めたときに外へつなぐのは、次の 3 つです。

- **背景地図**：地図を開いたブラウザが、選んだ背景地図のタイルを取ります（§2.1）
- **公開データの取得**：利用者が公開データを選んで取り込むと、api がその配布元から取ります（§3.1）
- **URL からの取り込み**：利用者が入れた URL から、api とブラウザが取ります（§3.2）

このほかは、設定したときだけつなぎます。

## 2. ブラウザから

### 2.1 背景地図

選んでいる背景地図のタイル・スタイル・文字の形（グリフ）だけを取ります。

| 背景地図 | ホスト | 入っているもの |
|---|---|---|
| OpenFreeMap（淡色・標準・ブライト・ダーク・フィヨルド） | `tiles.openfreemap.org` | コア |
| OpenStreetMap（ライト・ダーク） | `tile.openstreetmap.org` | コア |
| Sentinel-2 cloudless | `tiles.maps.eox.at` | コア |
| 地理院地図（淡色・写真・ベクトル） | `cyberjapandata.gsi.go.jp`・`gsi-cyberjapan.github.io` | 日本のパック |
| USGS（地形・写真） | `basemap.nationalmap.gov` | 米国のパック |

- 白地図（地域のマスターから作ったもの。作成済みのものも、ここで作ったものも）は、タイルも文字の形も kazamap が配信します。外へはつなぎません
- 使う背景地図は、システム設定の「国・地域と地図」か、`app.yaml` の `map.basemaps` で絞れます（[設定のリファレンス](config-reference.md) §3）
- 管理者が追加した背景地図・スタイルで書いた外のソースも、そのホストから取ります

### 2.2 AI（本人のキー）

利用者が自分のキーを登録し、画面の中の会話で使ったときだけ、ブラウザから AI のプロバイダへ直接送ります。

| プロバイダ | ホスト |
|---|---|
| Anthropic | `api.anthropic.com` |
| OpenAI | `api.openai.com` |
| Google Gemini | `generativelanguage.googleapis.com` |

本人のキーを使える人は `ai.user_key.access` で決めます。`none` にするとキーの欄が出ず、ブラウザからは送りません。

### 2.3 URL からの取り込みの前読み

利用者が URL を入れると、ブラウザはまずその URL から直接読もうとします（読めなければ api が取ります）。

### 2.4 ログイン

- **OIDC**：IdP のログインの画面へ移ります（`auth.yaml` の `issuer_url` のホスト）
- **Firebase**：Firebase のログインの画面と、Google の認証の API につなぎます
- **パスワード**：外へはつなぎません

### 2.5 AI のクライアントをつなぐとき

AI のクライアント（Claude など）を OAuth でつなぐと、同意の後に、そのクライアントのリダイレクト先（`claude.ai`・`chatgpt.com` など）へ移ります。

## 3. api から

### 3.1 公開データの取得

公開データを選んで取り込むときと、定期実行で取り直すときに、配布元から取ります。白地図の細かいズームの元データと、検索ボックスの町名を作るときも同じです。取りに行けるのは、地域のパックに書いてあるホストだけです（`https://` だけ）。

| 地域 | ホスト |
|---|---|
| 日本 | `nlftp.mlit.go.jp`（国土数値情報）・`data.address-br.digital.go.jp`（アドレス・ベース・レジストリ）・`www.e-stat.go.jp`・`www.data.jma.go.jp`・`www.post.japanpost.jp` |
| 米国 | `www2.census.gov`・`prd-tnm.s3.amazonaws.com` |
| 全世界 | `naciscdn.org`（Natural Earth）・`data.humdata.org`・`s3.us-east-1.amazonaws.com`・`github.com`・`media.githubusercontent.com`（geoBoundaries）・`data.worldpop.org`・`minedbuildings.z5.web.core.windows.net`・`storage.googleapis.com` |

- 取り込める公開データは、[公開データの一覧](data.md) を見てください
- 「ファイルを自分でダウンロードする」案内のデータは、kazamap は取りに行きません（リンクを出すだけです）
- 作成済みの白地図は、セットアップかシステム設定で選んだときにダウンロードします。取得先は地域パックに書いてあります。公式のパックでは GitHub のリリースなので、`github.com` と、GitHub がファイルの転送に使うホスト（`release-assets.githubusercontent.com`・`objects.githubusercontent.com`）を許可してください
- 地域のマスター（都道府県・市区町村など）は、パックに入っています。取りには行きません
- 止めるときは `import.scenario_fetch: false` にします

### 3.2 URL からの取り込み

利用者が入れた URL（ファイル・公開の Google スプレッドシート・CKAN・ArcGIS・WFS・OGC API Features）から取ります。定期実行では、回ごとに取り直します。

- 組織内のアドレス（プライベート・ループバック・リンクローカル）は、DNS で引いた後のアドレスで見て、取りに行きません。リダイレクトの先も同じです
- 取りに行けるホストは `import.url.allow_hosts`・`import.url.deny_hosts` で絞れます。止めるときは `import.url.enabled: false` にします

### 3.3 AI（組織のキー）

`ai.provider` を書いたときだけ、組織のキーで AI のプロバイダへ送ります（画面の中の会話の中継・取り込みの AI 補助・テーブル名と列名の英訳）。

| プロバイダ | ホスト |
|---|---|
| `anthropic` | `api.anthropic.com` |
| `openai` | `api.openai.com` |
| `gemini` | `generativelanguage.googleapis.com` |
| `ollama` | `ai.base_url` のホスト（既定 `localhost:11434`） |

`ai.base_url` を書くと、そのホストへ送ります。システム設定の「AI」の「接続テスト」は、モデルの一覧を読むだけです（送ってみるボタンを押したときだけ 1 回送ります）。

### 3.4 メールと通知

| 送るもの | ホスト | 設定 |
|---|---|---|
| メール（SMTP） | `mail.host` | `mail` |
| メール（Amazon SES） | SES の API（`mail.region` のリージョン） | `mail` |
| Slack（Incoming Webhook） | 書いた URL | `notify.webhooks` |
| Slack（Bot） | `slack.com` | `notify.webhooks` |
| webhook（JSON） | 書いた URL | `notify.webhooks` |

メールは、通知・招待・パスワードの再設定に使います。どれも書かなければ送りません。

### 3.5 エラーの報告

既定では送りません（`error_report.send: off`）。管理者が「利用者が送れる」にし、エラーに出会った人が中身を確認して「開発者に送る」を押したときだけ、api から送ります。

- 送り先の既定は `report.kazamap.com` です。`error_report.endpoint` で自前の受け口に変えられます
- 中身は公開鍵で暗号化して送ります

### 3.6 ログイン

- **OIDC**：`issuer_url` のホストから、設定（discovery）・鍵（JWKS）を読み、トークンを受け取ります
- **Firebase**：`www.googleapis.com`（ID トークンの鍵）と `identitytoolkit.googleapis.com`（パスワードを変えた時刻）を読みます

### 3.7 AI のクライアントの情報

AI のクライアントが、自分の情報を URL で示してつなごうとしたときだけ、その URL を読みます（同意の画面を開いたとき）。組織内のアドレスには取りに行きません。

### 3.8 データベースと Redis

既存のデータベース・Redis 互換につなぐ設定なら、そのホストへつなぎます（`db.yaml`・`redis.yaml`）。

## 4. tile-server と render から

| つなぐ先 | いつ | 設定 |
|---|---|---|
| Amazon S3 | タイルの事前生成・PMTiles の書き出しで、S3 の出力先を選んだとき | `destinations.yaml` |
| AWS Systems Manager（Parameter Store） | `servers.yaml` を Parameter Store に置いたとき | 環境変数 `TILE_SERVER_SERVERS_SSM` |
| スタイルに書いた文字の形・スプライトのホスト | 地図の画像タイルを作るとき（取ったものは 7 日持ちます） | 環境変数 `RENDER_URL`・`RENDER_ASSET_ORIGINS` |
| スタイルに書いた外のソース | 地図の画像タイルを作るとき（render から） | 地図のスタイル |

S3 の資格情報は、AWS の標準の探し方（タスクロールなど）に任せます。

## 5. つながないもの

- **テレメトリ・アクセス解析**：ありません
- **バージョンの更新の確認**：ありません。新しいバージョンは [GitHub Releases](https://github.com/kazamap-hq/kazamap/releases) で確認してください
- **住所の検索**：検索ボックスは kazamap とデータベースの中で引きます。住所を外へ送りません
- **画面のフォント・部品**：kazamap のイメージに入っています。CDN から読みません
- **DuckDB の拡張**：イメージに入っています。実行中に取りに行きません

## 6. 閉域網で動かす

インターネットに出られない環境（自治体の LGWAN など）では、次のようにします。

1. `app.yaml` に次を書きます

   ```yaml
   import:
     scenario_fetch: false   # 公開データを取りに行かない（ファイルを渡して取り込む）
     url:
       enabled: false        # URL から取り込まない
   ```

2. 背景地図は、kazamap が配信する白地図か、構内に置いたタイル（PMTiles など）にします。`map.basemaps` で外の背景地図を外してください。白地図は、作成済みのものの 2 つのファイルを別の端末でダウンロードして、システム設定の「国・地域と地図」の「ファイルを取り込む」で追加します。同じように別の端末でダウンロードした境界のファイルから、「元の境界のファイルから作る」で作ることもできます（[システム設定](system-settings.md) §8.2）
3. AI・メール・通知・エラーの報告は、組織内のサーバに向けるか、書かないでおきます
4. ログインは、パスワードか組織内の IdP（OIDC）にします

公開データは、配布元からダウンロードしたファイルを渡して取り込めます。検索ボックスの町名も、ファイルを渡して作れます（[地図で場所を検索する](map-search.md) §4）。

## 7. ビルドのときだけ

kazamap のイメージを自分でビルドするときは、次につなぎます。動いている kazamap はつなぎません。

- コンテナのイメージ・パッケージ（Docker Hub・npm・crates.io・Debian のリポジトリ）
- フォント（`github.com/openmaptiles/fonts`・`github.com/kazamap-hq/kazamap-fonts` のリリース）
- DuckDB の拡張（`extensions.duckdb.org`）
- MapLibre Native（`github.com/maplibre/maplibre-native` のリリース）・Rust（`sh.rustup.rs`）
