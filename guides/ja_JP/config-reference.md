# 設定のリファレンス（管理者専用）

> 対象：kazamap の管理者（admin）と、設定のファイルを直接書く人。
> 英語版はコアの [`docs/guide/config-reference.md`](../../../../../docs/guide/config-reference.md)。**見出しの番号は英語版と揃えること**。
> 出典：`shared/types/setup.ts`（`AppConfig`）・`shared/types/error_report.ts`（`ErrorReportConfig`）。既定値は各 manager にある。
> 「キー」の表は golden `api/test/golden/config_reference.ts` が型と照合する（書いた項目が型にある・型の項目に漏れが無い）。型に項目を追加したら、ここにも書くこと。

---

## 1. 設定のファイル

kazamap の設定は、設定のフォルダ（`CONFIG_DIR`）の YAML のファイルに入っています。

| ファイル | 中身 | 変え方 |
|---|---|---|
| `app.yaml` | アプリ全体の設定（このページ） | システム設定の各項目・YAML のタブ |
| `auth.yaml` | ログインの方式 | システム設定の「認証」 |
| `db.yaml` | データベースの接続 | システム設定の「データベース」 |
| `redis.yaml` | Redis 互換の接続 | システム設定の「Redis 互換」 |

このページは `app.yaml` の全部の項目を書きます。`auth.yaml`・`db.yaml`・`redis.yaml` は [システム設定](system-settings.md) のフォームで変えてください。tile-server の `servers.yaml` は [tile-server で複数の DB を受け持つ](tile-server-multi-db.md) を見てください。

### 1.1 書き方

- 書いていない項目は既定値で動きます。下の表の「既定」の列が、書かなかったときの値です
- パスワードやキーは、`${KZ_ENV_…}` の形で書くと api の環境変数から読みます（例：`api_key: ${KZ_ENV_ANTHROPIC_API_KEY}`）。この形で書けるのは `ai.api_key`・`ai.base_url`・`mail` の各項目・`notify.email.to`・`notify.webhooks` の `url`・`token`・`headers`・`status.token` と、`public_url`（`${KZ_ENV_PUBLIC_URL}` だけ）です。`KZ_ENV_` で始まらない名前は空になります
- 書いた内容は、保存するとすぐに効きます。手で直したファイルは 2 秒ほどで読み直します。ただし「再起動で効く」と書いた項目は、api を再起動するまで効きません
- システム設定から保存すると、手で書いたコメントは消えます。保存する前の内容は `app.yaml.bak` に残ります

### 1.2 ロールの値

「使える人」を決める項目は、次の値を取ります。

| 値 | 使える人 |
|---|---|
| `none` | 誰も使えない（その機能を隠す） |
| `admin` | 管理者だけ |
| `user` | ログインした人全員（管理者を含む） |
| `granted` | 管理者と、管理者が権限を付けたユーザ（`export.access`・`data_export.access` だけ） |

## 2. 画面の URL とつなぎ先

| キー | 既定 | 中身 |
|---|---|---|
| `public_url` | 環境変数 `API_BASE_URL` | 画面の URL（`https://map.example.jp` のように origin だけ）。ログインのリダイレクト先・メールのリンク・公開リンクの基点になります。詳しくは [画面の URL](public-url.md) |
| `cors` | 付けない | CORS のヘッダ。`true` ならどの origin にも許します。オブジェクトで書くと、[cors](https://github.com/expressjs/cors) パッケージのオプション（`origin`・`credentials` など）として渡します |
| `tile_server_endpoint` | `/tiles` | 画面がタイルを取る URL。tile-server の `/tiles` を指します |
| `cog_endpoint` | `/cogs` | 取り込んだ画像（COG）を取る URL。tile-server の `/cogs` を指します |
| `tile_server.allow_loose` | `false` | api が厳格モードで、tile-server が厳格モードでない・管理の口をキー無しで受けるとき、新しいレイヤの保存などを止めます。`true` にすると、その危険を引き受けて止めません（厳格モードだけ） |
| `status.token` | なし | 監視用のトークン。`Authorization: Bearer <トークン>` を付けると、`GET /api/healthz?detail=1` が詳しい様子（サービスごと・キュー）を返します。16 文字以上か `${KZ_ENV_…}`。無ければ、詳しい様子は管理者だけが見られます（`GET /api/system/status`） |

## 3. 国・地域と地図

| キー | 既定 | 中身 |
|---|---|---|
| `regions` | 環境変数 `KAZAMAP_DEFAULT_REGIONS` | 使う国・地域（地域のパックの id の並び。`[jp]` など）。外した地域の背景地図・フォントは出ません |
| `default_locale` | セットアップで選んだ国のおすすめ | 画面の初めの言語とメールのメッセージ（`ja_JP`・`en_US` など）。本人が画面で選んだ言語が優先します |
| `map.basemaps` | コアと有効な地域の組み込みをすべて | 使う背景地図。組み込みの id か、背景地図の定義を並べます。組み込みの id を持つオブジェクトは、組み込みの一部の項目への上書きになります。マスターから作った白地図は、ここに無くても後ろに追加されます。追加したくないときは `{ id: …, hidden: true }` と書きます |
| `map.colors` | コアの既定 | 背景地図の区分（`light`・`dark`・`imagery`）ごとの強調の色。背景地図の定義で色を書かなかったときに使います |
| `map.default_basemap` | `map.default_dark_basemap` と同じ | ライトテーマの既定の背景地図（id） |
| `map.default_dark_basemap` | 区分が `dark` の先頭（無ければ一覧の先頭） | ダークテーマの既定の背景地図（id） |
| `map.purpose_defaults` | 上の 2 つ | 使う場面（`view`：地図・`import`：取り込み・`edit`：形の編集）ごとの既定。`{ view: { light: …, dark: … } }` の形 |
| `map.fonts` | 組み込みをすべて | ラベルのフォント。組み込みの id か、フォントの定義を並べます |
| `map.default_font` | 画面の言語に合う最初のフォント | 既定のフォント（id）。画面の言語に対応していないフォントは、書いても使いません（その言語に合う最初のフォントを使います） |
| `map.glyphs` | `/fonts/{fontstack}/{range}.pbf` | 文字の形（グリフ）の URL |
| `map.default_view` | 地域が 1 つならその範囲・複数なら全世界 | 地図の初めの表示。`{ center: [経度, 緯度], zoom: 5 }` か `{ bbox: [西, 南, 東, 北] }` |
| `map.basemap_style_guest` | `true` | 白地図の style をログインしていない人にも配信するか。`false` が効くのは厳格モードだけ |
| `map_raster_url` | `random` | 地図の画像タイルの URL の id。`random`（推測できない id）か `map_uid`（地図の uid）。詳しくは [システム設定](system-settings.md) §8.4 |

## 4. 権限と SQL

| キー | 既定 | 中身 |
|---|---|---|
| `role_check_cache_sec` | `5` | ユーザのロールを読み直すまでの秒数。ユーザの管理で変えてから効くまで、最大この秒数かかります。`0` なら毎回読みます |
| `sql_access` | `user` | SQL タブとクエリのレイヤを使える人（§1.2）。`none` なら SQL タブを隠します |
| `sql_write_access` | `admin` | SQL タブで書き込みを実行できる人（`none` か `admin`）。`admin` なら、管理者と、管理者がユーザの管理で書き込みを許したユーザです。簡易モードだけです（厳格モードではいつも読み取りだけ） |
| `api_key.access` | `user` | API キーを使える人（§1.2。キーの所有者のロールで見ます）。外れた人はキーを作れず、作ってあるキーも 403 になります（キーは残り、戻すとまた使えます）。`ai.mcp_oauth.access` とは別です |
| `query.max_result_bytes` | `33554432`（32 MB） | クエリの結果の大きさの上限（バイト）。超えた行は返さず、途中までの結果にします |

## 5. 取り込み

| キー | 既定 | 中身 |
|---|---|---|
| `import.default_schema` | `public` | 取り込み先の既定のスキーマ |
| `import.max_upload_bytes` | 1 GB | 一度に送るファイルの上限（バイト）。画面からは、下の `import.upload` の送り方で送ります |
| `import.upload.max_bytes` | 20 GB | 途中から再開できる送り方での、1 つのファイルの上限（バイト） |
| `import.upload.ttl_hours` | `24` | 送りかけ・取り込まなかったファイルを残す時間（最後に書いてからの時間） |
| `import.temp_ttl_hours` | `24` | 取り残された一時ファイルを消すまでの時間 |
| `import.concurrency` | `1` | 同時に実行する取り込みの数（api のプロセスごと）。再起動で効く |
| `import.memory_limit` | `2GB` | 取り込み 1 件の読み込みのメモリの上限（DuckDB の書き方）。超える分は一時ファイルに書きます |
| `import.read_timeout_sec` | `3600` | 取り込み 1 件の読み込みの時間の上限（秒） |
| `import.reference` | シナリオの既定の名前 | 住所の照合・団体コードの結合などに使う参照データのテーブル。`jp.municipality: { schema: public, table: jp_municipalities }` のように、種類ごとに書きます |
| `import.report_ttl_days` | `30` | 取り込みのレポート（位置を付けられなかった住所の一覧など）を残す日数 |
| `import.scenario_fetch` | `true` | 公開データを kazamap が自分で取りに行くか。閉域網では `false` にして、ファイルを渡します |
| `import.url.enabled` | `true` | URL から取り込めるか。閉域網では `false` |
| `import.url.access` | `user` | URL から取り込める人（§1.2） |
| `import.url.allow_hosts` | 制限なし | 取りに行ってよいホスト。`example.jp`（そのホストだけ）・`*.example.jp`（下のホストと example.jp 自身） |
| `import.url.deny_hosts` | なし | 取りに行かないホスト（`allow_hosts` より優先） |
| `import.url.allow_private_cidrs` | なし | 取りに行ってよいプライベートのアドレス（`10.1.2.0/24` など）。組織内のサーバから取るときだけ書きます。リンクローカル（`169.254.0.0/16` など）は書いても開きません。開いた範囲はどのポートにも届くので、要るホストだけを `/32` で書いてください。このアドレスにある背景地図のスタイルも読むようになり、その中身は公開リンクの `style.json` に入ります（[共有](sharing.md) §5.3） |
| `import.url.allow_http` | `true` | 暗号化の無い `http://` を許すか |
| `import.url.max_bytes` | `import.max_upload_bytes` | 1 件の取り込みで取る合計の上限（バイト） |
| `import.url.timeout_sec` | `1800` | 1 件の取得の時間の上限（秒） |
| `import.url.preview_max_bytes` | 100 MB | 前読みで受け取る上限（バイト） |
| `import.sync.enabled` | `true` | 定期実行を使えるか。`false` なら登録できず、登録したものも動きません。`true` に戻したときは再起動で効く |
| `import.sync.max_failures` | `3` | 続けてこの回数失敗したら定期実行を止めます。`0` なら止めません |

## 6. AI

| キー | 既定 | 中身 |
|---|---|---|
| `ai.provider` | なし（使わない） | 組織のキーの送り先（`anthropic`・`openai`・`gemini`・`ollama`）。`gemini` は画面の中の会話だけで、取り込みの AI 補助には使えません |
| `ai.model` | `anthropic` は `claude-opus-5-5` | モデル。`anthropic` 以外は必ず書きます |
| `ai.api_key` | なし | 組織のキー。`${KZ_ENV_…}` の形で書くことをおすすめします（`ollama` は要りません） |
| `ai.base_url` | プロバイダの既定 | API の入口。`openai`・`ollama` は `/v1` まで（`ollama` の既定は `http://localhost:11434/v1`）。`anthropic`・`gemini` はプロキシを挟むときだけ |
| `ai.access` | `user` | 組織のキーの AI を使える人（§1.2） |
| `ai.timeout_sec` | `120` | 1 回の問い合わせの時間の上限（秒） |
| `ai.effort` | `medium` | Anthropic の effort（`low`・`medium`・`high`・`xhigh`・`max`） |
| `ai.user_key.access` | `user` | 本人のキーを使える人（§1.2）。`none` ならマイページにキーの欄を出しません |
| `ai.auto_translate.table_names` | `true` | 取り込みで、日本語のテーブル名を AI で英訳して新しいテーブルの名前に使うか |
| `ai.auto_translate.column_names` | `true` | 同じく、列名を英訳するか |
| `ai.draft.ttl_days` | `7` | AI が作った下書きを残す日数 |
| `ai.draft.max_body_bytes` | 1 MB | 下書き 1 つの大きさの上限（バイト） |
| `ai.mcp_oauth.access` | `user` | AI のクライアントから OAuth でつなげる人（§1.2）。`none` ならつなげません（API キーとは別に止められます） |
| `ai.mcp_oauth.access_token_ttl_sec` | `3600` | アクセストークンの有効期間（秒） |
| `ai.mcp_oauth.refresh_token_ttl_days` | `30` | リフレッシュトークンの有効期間（日）。使うたびに延びます |
| `ai.mcp_oauth.redirect_uris` | Claude・ChatGPT・VS Code・Cursor のリダイレクト先（下） | 厳格モードで許すリダイレクト先（URL の完全一致）。簡易モードでは見ません（https と手元のアドレスなら許します） |
| `ai.mcp_oauth.allow_loopback` | `true` | 厳格モードで、手元のアドレス（`localhost`・`127.0.0.1`・`[::1]`）へのリダイレクト先を許すか。Claude Code など手元のクライアントで使います |

`ai.mcp_oauth.redirect_uris` の既定：

```yaml
- https://claude.ai/api/mcp/auth_callback
- https://chatgpt.com/connector_platform_oauth_redirect
- https://vscode.dev/redirect
- https://www.cursor.com/agents/mcp/oauth/callback
```

## 7. 通知とメール

メールの送り方は `mail` に 1 か所だけ書きます。通知・パスワードの再設定・招待のメールは、どれもこれで送ります。

| キー | 既定 | 中身 |
|---|---|---|
| `mail.transport` | `smtp` | 送り方（`smtp`・`ses`） |
| `mail.from` | なし | 差出人（`kazamap <noreply@example.jp>` かアドレス） |
| `mail.host` | なし | SMTP のサーバ |
| `mail.port` | `secure` なら 465、でなければ 587 | SMTP のポート |
| `mail.secure` | `false` | `true` なら最初から TLS。`false` なら STARTTLS（サーバが対応していれば） |
| `mail.user` | なし | SMTP のユーザ |
| `mail.pass` | なし | SMTP のパスワード。`${KZ_ENV_SMTP_PASSWORD}` の形で書きます |
| `mail.region` | AWS の標準の探し方 | `ses` のリージョン。資格情報は書かず、タスクロールなどに任せます |
| `mail.default_locale` | `default_locale` | 本人の言語が分からないときのメッセージ |
| `notify.email.to` | なし | 通知のメールをいつも送る宛先 |
| `notify.email.notify_owner` | `true` | 定期実行を登録した人にも送るか |
| `notify.webhooks` | なし | webhook の送り先の並び（下の 3 つの形） |
| `notify.events` | すべて | 送るできごと。`import_schedule_failed`：失敗した・`import_schedule_disabled`：止めた・`import_schedule_recovered`：直った・`import_schedule_changed`：全体の定期実行で、新しいテーブルを作ったか、読み方が合わず取り込まなかったファイルがあった |
| `notify.locale` | `default_locale` | 通知のメッセージの言語（`ja_JP`・`en_US` など。訳は言語パックのもの）。宛先は一人の人でなく共有の送り先なので、これで言語を決める。`default_locale` も無ければ英語 |

`notify.webhooks` の形：

```yaml
notify:
  webhooks:
    - type: slack           # Slack の Incoming Webhook
      url: ${KZ_ENV_SLACK_WEBHOOK_URL}
    - type: slack_bot       # Slack の Bot（chat.postMessage）
      token: ${KZ_ENV_SLACK_BOT_TOKEN}
      channel: "#gis"
    - type: json            # 任意の URL に { event, title, text, data } を POST
      url: https://hooks.example.jp/kazamap
      headers:
        Authorization: Bearer ${KZ_ENV_HOOK_TOKEN}
```

## 8. 書き出しと公開リンク

| キー | 既定 | 中身 |
|---|---|---|
| `export.access` | `admin` | タイルの事前生成（seed）と PMTiles の書き出しができる人（§1.2） |
| `data_export.access` | `user` | データの書き出し（CSV・Excel・GeoJSON など）ができる人（§1.2） |
| `data_export.ttl_hours` | `24` | 書き出したファイルを置いておく時間 |
| `data_export.concurrency` | `1` | 同時に実行する書き出しの数（api のプロセスごと）。再起動で効く |
| `public_link` | `true` | 公開リンク（ログインなしで開けるリンク）を許すか。`false` なら新しく作れず、作ったリンクも開けません |
| `public_link_role` | なし | 厳格モードで、公開リンクに出すレイヤを決めるロール（`db.yaml` の roles の名前）。厳格モードでこれが無いと、公開リンクは作れず、作ったリンクも開けません |

## 9. エラーの報告

| キー | 既定 | 中身 |
|---|---|---|
| `error_report.send` | `off` | `off`（記録するだけ）か `users`（利用者が中身を確認して送れる） |
| `error_report.endpoint` | kazamap の受け口 | 送り先（`https://` だけ） |
| `error_report.public_key` | なし | 自前の受け口の公開鍵（PEM・RSA 3072 ビット）。書いたときだけ、中身を暗号化して送ります |
| `error_report.retention_days` | `90` | 手元の記録を残す日数（最後に起きた日から） |

## 10. トランザクション

kazamap がデータベースに実行する処理ごとの時間の上限です。暴走を止めるためのもので、権限の境界ではありません。

各節には、次の 4 つを書けます。値は PostgreSQL の設定にそのまま渡します（`"120s"`・`"5min"` のような単位付きの文字列。数値ならミリ秒）。

- `statement_timeout`：1 文の時間の上限
- `lock_timeout`：ロックを待つ時間の上限
- `idle_in_transaction_session_timeout`：トランザクションの中で何もしない時間の上限
- `client_connection_check_interval`：接続が切れていないかを確認する間隔（PostgreSQL 14 以降だけ）

```yaml
transaction:
  query:
    statement_timeout: 60s
```

| キー | 既定（statement_timeout / lock_timeout） | 中身 |
|---|---|---|
| `transaction.scan` | 120s / 3s | テーブルの一覧を読み直す |
| `transaction.scan.sample_statement_timeout` | `2s` | 読み直しで、座標系を 1 行だけ見るクエリの上限 |
| `transaction.meta` | 5s / 1s | テーブルの表示名などの変更 |
| `transaction.rows` | 10s / 1s | リストの行の読み出し（100 行ずつ） |
| `transaction.rows.count_statement_timeout` | `1s` | 行の数を数える上限。超えたら推定値にします |
| `transaction.rows.sample_statement_timeout` | `3s` | データのセクションのサンプルのリストの上限 |
| `transaction.edit` | 10s / 1s | リストの直接の編集の保存 |
| `transaction.query` | 30s / 1s | SQL タブの実行 |
| `transaction.refresh` | 30min / 5s | マテリアライズドビューの更新 |
| `transaction.refresh.max_concurrent` | `2` | 同時に実行できる更新の数（api のプロセスごと）。`0` なら実行しません |
| `transaction.ingest` | 60min / 5s | 取り込みの書き込み |
| `transaction.geometry` | 60min / 5s | 取り込んだテーブルに後から形の列を追加する |
| `transaction.schedule_run` | 10s / 1s | 定期実行の 1 回を積む |
| `transaction.layer` | 10s / 1s | レイヤの保存・削除 |
| `transaction.map` | 5s / 1s | 地図の保存・削除 |
| `transaction.stats` | 5s / 1s | レイヤの塗り分けの集計・列の一覧 |
| `transaction.export` | 0（打ち切らない） / 10s | データの書き出し。止めるときはジョブを取り消します |
| `transaction.advisory_lock_class` | kazamap のスキーマから決める | 排他に使う advisory lock の第 1 引数。ほかのアプリと重なるときだけ書きます。再起動で効く |
