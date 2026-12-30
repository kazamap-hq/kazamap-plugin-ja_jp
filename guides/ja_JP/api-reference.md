# API リファレンス

> 対象：API キーで kazamap をプログラムから使う人。
> 英語版はコアの [`docs/guide/api-reference.md`](../../../../../docs/guide/api-reference.md)。**見出しの番号は英語版と揃えること**。
> 出典：`api/src/service/*.ts`（道の定義）・`api/src/gateway/auth.ts`（認証）・`api/src/manager/api_gateway.ts`（応答の形）。
> ここに書くのは「公開の API」として約束する道だけ（MCP のツールが呼ぶ道・タイルの許可・取り込み・定期実行・データの書き出し）。ほかの道は画面のためのもので、予告なく変えることがある。
> 「メソッドとパス」の表は golden `api/test/golden/api_reference.ts` が api の定義と照合する（道が実在する・API キーで通る・「書き込み」の列が readOnly と合う）。
> v0.x の間は互換を約束しない。

---

## 1. はじめに

kazamap の画面でできることの多くは、API キーを使ってプログラムからも行えます。API の入口は、画面の URL の後ろに `/api` を付けたものです（例：`https://map.example.jp/api/tables`）。

API キーは、マイページの「API キー」で作ります（[個人設定](personal-settings.md) §6）。キーで呼んだときの権限は、キーの所有者と同じです。

## 2. 呼び方

### 2.1 API キーを渡す

`Authorization` のヘッダに、`Bearer` とキーを付けて送ります。

```bash
curl -H "Authorization: Bearer kz_XXXXXXXX" https://map.example.jp/api/tables
```

- キーで呼ぶときは、CSRF の対策のヘッダは要りません
- キーが無効・失効・期限切れなら、本文の無い 401 を返します
- キーの所有者が止められているときは、403（`reason` が `user_disabled`）を返します

### 2.2 キーのロールと書き込み

- データベースのロールは、キーを作ったときに選んだロールに固まります。画面でロールを切り替えても、キーのロールは変わりません。今のロールは `GET /auth/roles` で分かります
- ロールを選ばずに作ったキー（簡易モードで、所有者にロールが無いとき）は、所有者の既定のロールで動きます
- 管理者のキーは、この手引きの道では管理者と同じことができます。ユーザの管理・システム設定の一部・API キーの発行などの画面のための道は、管理者のキーでも 403（`reason` が `api_key_not_allowed`）になります
- **厳格モード**では、作るときに書き込みを許していないキーは、データや kazamap の定義を変える道（下の表の「書き込み」が ○ のもの）を呼ぶと 403（`reason` が `api_key_write_not_allowed`）になります。簡易モードでは、キーの所有者と同じく書き込めます
- SQL の書き込みの文（§5.1）は別で、簡易モードでも、作るときに書き込みを許したキーでなければ実行できません（管理者のキーも同じ）

### 2.3 応答の形

成功すると、`result: true` と、結果の並び `rows` を返します。1 件だけ返す道も、`rows` の 1 つ目に入れます。

```json
{ "result": true, "rows": [ { "uid": "…", "name": "…" } ] }
```

失敗すると、`result: false` と、場所（`position`）と理由（`reason`）を返します。HTTP のステータスは 400・403・404・409 などのほか、**200 のまま `result: false` を返すことがある**ので、`result` も見てください。

```json
{ "result": false, "rows": [], "position": "QUERY", "reason": "not_a_query", "message": "…" }
```

| ステータス | 意味 |
|---|---|
| 401 | キーが無い・無効（本文は無い） |
| 403 | 権限が無い（`position` と `reason` で見分けます） |
| 404 | 道が無い・対象が見つからない・見る権限が無い |
| 409 | 先に誰かが変えた（`conflict`）・もう終わっている（`already_finished`）など |
| 500 | kazamap の中のエラー |

## 3. 自分と設定

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `GET /auth/me` | | 自分の情報（uid・名前・kazamap のロール（`admin`・`user`）など。データベースのロールは含みません） |
| `GET /auth/roles` | | 使えるデータベースのロール。キーで呼ぶと、キーのロールを返します。厳格モードで書き込みを許していないキーなら `read_only: true` も付きます |
| `GET /system/map` | | 地図の設定（背景地図・フォント・タイルの取得先） |

## 4. テーブルと行

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `GET /tables` | | 見えるテーブルの一覧 |
| `POST /tables/scan` | ○ | データベースを読み直して、テーブルの一覧を新しくする |
| `GET /tables/:uid` | | テーブルの詳細（列・表示名・座標系など） |
| `PUT /tables/:uid` | ○ | 表示名・グループ・タグ・隠すか・キーの列・列の表示名などを変える（書いた項目だけ。§4.2） |
| `GET /tables/:uid/rows` | | 行を 100 行ずつ読む（§4.1） |
| `GET /tables/:uid/rows/:key` | | 1 行を読む（`:key` の形は §4.1） |
| `GET /tables/:uid/rows/:key/geom/:column` | | 1 行の形を、編集用の GeoJSON（経緯度）で読む |
| `POST /tables/:uid/rows` | ○ | 行を追加・変更・削除する（本文の `inserts`・`updates`・`deletes` を 1 つのトランザクションで） |
| `GET /tables/:uid/refresh` | | マテリアライズドビューの更新の状態 |
| `POST /tables/:uid/refresh` | ○ | マテリアライズドビューを更新する（202 を返し、裏で実行します） |

### 4.1 行を読む

`GET /tables/:uid/rows` は、次のクエリで読む範囲を決めます。

| クエリ | 中身 |
|---|---|
| `block` | 何番目の 100 行か（0 から） |
| `sort`・`dir` | 並べる列と向き（`asc`・`desc`。既定は `asc`） |
| `filter` | 絞り込みの JSON の並び（20 件まで。すべてを満たす行だけ）。例：`[{"column":"pref","op":"in","values":["13"]}]` |
| `after`・`before` | 前の 100 行の `last_key`・次の 100 行の `first_key` を渡して、続きを読む |
| `total=1` | 件数も数える（数えきれないときは推定） |
| `sample=1` | 5 行だけ読む |

- `filter` の `op` は `eq`・`ne`・`lt`・`le`・`gt`・`ge`・`contains`・`starts_with`・`is_null`・`not_null`・`in`・`not_in` です。`in`・`not_in` は `values`（文字列の並び）、ほかは `value`（文字列）で値を渡します
- 応答の `rows` の 1 つ目に、列（`columns`）・値の並びの並び（`data`）・行のキー（`keys`）などが入ります
- 行のキーは、キーの列の値を文字列にした JSON の並びです（例：`["123"]`）。`GET /tables/:uid/rows/:key` の `:key` には、これを URL エンコードして入れます。キーは、テーブルなら主キー、無ければ NOT NULL の UNIQUE、それも無ければ行の位置（`ctid`）です。ビューは、テーブルの詳細で選んだキーの列です。キーの列を選んでいないビューでは、1 行を読む道と `after`・`before` は使えません

### 4.2 楽観ロック

テーブル・レイヤ・地図を変える `PUT` は、本文に、読んだときのバージョンを入れます（テーブルは `base_updated_at`、レイヤと地図は `base_created_at`）。無ければ 400（`invalid_body`）、その間にほかの人が変えていれば 409（`conflict`）です。409 のときは、読み直してから送り直してください。

## 5. クエリ

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `POST /queries/run` | | SQL を 1 文実行する（§5.1） |
| `POST /queries/parse` | | SQL を実行しずに、文の数と構文の誤りを調べる |
| `POST /queries/layer` | ○ | SQL をクエリのレイヤとして保存する |

### 5.1 SQL を実行する

```bash
curl -X POST -H "Authorization: Bearer kz_XXXXXXXX" -H "Content-Type: application/json" \
  -d '{"sql":"SELECT name, ST_AsText(geom) FROM public.stations","limit":1000}' \
  https://map.example.jp/api/queries/run
```

| 本文 | 中身 |
|---|---|
| `sql` | 1 文だけ |
| `limit` | 返す行の上限（100〜10000。既定 1000） |
| `offset` | 先頭から飛ばす行数（0〜9999） |
| `sort` | 結果を並べ替える列（`{"column": 列の位置, "desc": true}`） |
| `search_path` | スキーマ名の文字列の並び（例：`["public"]`。省略は接続の既定。`pg_` で始まる名前は使えません） |
| `read_only` | `true` なら、書き込みを許された人でも SELECT 以外を実行しない（`not_a_query` になります） |

- 結果の行は、応答の `rows` の 1 つ目の `rows` に入ります
- 結果の大きさの上限は `query.max_result_bytes` です（[設定のリファレンス](config-reference.md) §4）
- 書き込みの文を実行できるのは、次がすべてそろうときだけです。そろわなければ、SELECT 以外は実行できません
  - 簡易モードであること（厳格モードでは、いつも読むだけです）
  - `sql_write_access` が `none` でなく、管理者か、管理者が書き込みを許した人であること（[設定のリファレンス](config-reference.md) §4）
  - そのキーを作るときに、書き込みを許していること

## 6. レイヤ・地図・共有

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `GET /layers` | | 保存したレイヤの一覧 |
| `GET /layers/:uid` | | 1 つのレイヤ（スタイル・タイルの URL を含む） |
| `GET /layers/:uid/style.json` | | レイヤを MapLibre のスタイルで返す（§6.1） |
| `GET /layers/:uid/style.json5` | | 同じもので、レイヤの書き方が kazamap 形式（§6.1） |
| `GET /layers/:uid/columns` | | レイヤの列 |
| `POST /layers` | ○ | レイヤを作る（`source.kind` が `table` ならテーブルから、`query` なら SQL から） |
| `POST /layers/:uid/duplicate` | ○ | レイヤを複製する |
| `PUT /layers/:uid` | ○ | 名前・タグ・スタイルなどを変える（§4.2） |
| `DELETE /layers/:uid` | ○ | レイヤを消す |
| `GET /layers/:uid/share` | | レイヤの共有の相手（所有者と管理者だけ） |
| `GET /layers/:uid/share/public` | | レイヤの公開リンクの状態（所有者と管理者だけ） |
| `GET /maps` | | 地図の一覧 |
| `GET /maps/:uid` | | 1 つの地図 |
| `GET /maps/:uid/style.json` | | 地図を MapLibre のスタイルで返す（§6.1） |
| `GET /maps/:uid/style.json5` | | 同じもので、レイヤの書き方が kazamap 形式（§6.1） |
| `POST /maps` | ○ | 地図を作る |
| `PUT /maps/:uid` | ○ | 地図を変える（§4.2） |
| `DELETE /maps/:uid` | ○ | 地図を消す |
| `GET /maps/:uid/share` | | 地図の共有の相手（所有者と管理者だけ） |
| `GET /maps/:uid/share/public` | | 地図の公開リンクの状態（所有者と管理者だけ） |
| `GET /shares/users` | | 共有の相手の候補（`?q=` に名前かメールアドレスの一部を 2 文字以上。10 件まで） |
| `GET /rasters` | | 取り込んだ画像の一覧（全員の分） |

共有を変える道は、この手引きには含めません。共有を変えたいときは、画面で行ってください（MCP のツール `draft_share` は、共有の画面を開く下書きを作ります）。

### 6.1 レイヤや地図をスタイルとして読む

`style.json` は、保存したレイヤ・地図を MapLibre のスタイルにしたものです。「スタイルを書き出す」の MapLibre（[レイヤ](layers.md) §7）を既定の選び方で書き出したものと同じで、地図には背景地図が入り、レイヤには入りません。応答は `rows` に包まず、スタイルそのものを返すので、地図ライブラリに URL をそのまま渡せます。

`style.json5` は、人が読むためと `@kazamap/style` のための、同じスタイルです。レイヤが kazamap 形式で、コメントが付きます。地図ライブラリはそのままでは読めません。

- 含められなかったレイヤなどの注意は、`metadata["kazamap:export"].issues` に入ります。`style.json5` では先頭のコメントにも出ます
- タイルとフォントの URL は、kazamap の画面の URL で始まります。設定していないと 409（`public_url_required`）になります（[kazamap の画面の URL](public-url.md)）
- SQL を見せない共有のレイヤは 403（`sql_hidden`）になります
- 厳格モードでは、スタイルを読めても、非公開のレイヤのタイルには別に許可が要ります（[非公開のタイル](private-tiles.md)）

これを読むために、API キーを Web ページに書かないでください。ページを開いた人は誰でもキーを取り出せます。誰でも開けるページには、キーの要らない公開リンクを使います（[共有](sharing.md) §5.3）。

## 7. 取り込み

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `POST /imports` | ○ | ファイルを取り込む（§7.1） |
| `GET /imports` | | 自分の取り込み（新しい順に 100 件まで） |
| `GET /imports/:id` | | 取り込みの状態・進み具合・エラー |
| `DELETE /imports/:id` | ○ | 取り込みを取り消す（終わっていれば 409） |
| `GET /imports/targets` | | 取り込み先に選べるスキーマと、取り込みの上限など |
| `GET /imports/plan_schema` | | 取り込みの設定（Plan）の JSON Schema |
| `POST /imports/inspect` | | URL の中身を調べる（CKAN のリソース・ArcGIS のレイヤ・WFS の型など） |
| `POST /imports/try_date_format` | | 日付の書式を値に当ててみる |
| `GET /imports/schedules` | | 定期実行の一覧（管理者は全員の分。`?mine=1` で自分の分だけ） |
| `GET /imports/schedules/:id` | | 1 つの定期実行 |
| `POST /imports/schedules` | ○ | 定期実行を登録する |
| `PUT /imports/schedules/:id` | ○ | 定期実行を変える |
| `DELETE /imports/schedules/:id` | ○ | 定期実行を消す |
| `POST /imports/schedules/:id/run` | ○ | 今すぐ 1 回動かす（止めている定期実行も動きます。前の回が終わっていなければ 409） |
| `GET /imports/schedules/:id/runs` | | 定期実行の回の一覧（新しい順。`?limit=` は既定 20・100 まで） |

### 7.1 ファイルを取り込む

`multipart/form-data` で、`plan`（取り込みの設定の JSON）を先に、`file` を後に送ります。`file` が先だと 400 になります。受け付けると 202 と `import_id` を返し、取り込みは裏で流れます。状態は `GET /imports/:id` で見ます。

```bash
curl -X POST -H "Authorization: Bearer kz_XXXXXXXX" \
  -F 'plan={"version":1,"kind":"table","source":{"type":"upload","filename":"stations.csv"}, … }' \
  -F 'file=@stations.csv' \
  https://map.example.jp/api/imports
```

- Plan の形は `GET /imports/plan_schema` の JSON Schema のとおりです。`version`・`kind`（`table`・`raster`・`split`・`create`）・`source` は、どの Plan にも要ります
- URL・公開データから取り込むとき（`source.type` が `url`・`scenario`）と、`kind` が `split`・`create` のときは、ファイルが要りません。`Content-Type: application/json` で `{ "plan": { … } }` を送ってください
- 一度に送れる大きさの上限は `import.max_upload_bytes`（既定 1 GB）です。大きいファイルは、URL に置いて URL から取り込んでください

## 8. データの書き出し

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `POST /exports` | | 書き出しを始める（§8.1） |
| `GET /exports` | | 自分の書き出し（新しい順に 50 件まで） |
| `GET /exports/:uid` | | 書き出しの状態 |
| `GET /exports/:uid/file` | | できたファイル（まだなら 409。期限を過ぎた・失敗した・取り消したものは 410） |
| `DELETE /exports/:uid` | ○ | 書き出しを取り消す（終わっていれば 409） |

### 8.1 書き出しを始める

```json
{
  "source": { "kind": "table", "table_uid": "…" },
  "format": "gpkg"
}
```

- `source.kind` は次のどれかです
  - `table`：テーブル（`table_uid`。ほかに `filter`・`sort`・`dir`・`columns`）
  - `query`：SQL（`sql`。ほかに `search_path`）
  - `layer`：保存したレイヤ（`layer_uid`）
- ほかに、範囲（`area`）と形式ごとの設定（`options`）を渡せます
- `format` は `csv`・`tsv`・`xlsx`・`ods`・`json`・`parquet`・`geojson`・`geojsonseq`・`shp`・`gpkg`・`fgb`・`geoparquet`・`kml`・`gml`・`gpx`・`dxf`・`tab`・`filegdb`・`spatialite`・`pgdump` です
- 受け付けると 202 と `export_id` を返します。できたら `GET /exports/:uid/file` で取ります。ファイルは `data_export.ttl_hours`（既定 24 時間）の後に消えます

## 9. タイルと下書き

| メソッドとパス | 書き込み | 中身 |
|---|---|---|
| `POST /tile_tokens` | | 非公開のレイヤのタイルの許可を出す（§9.1） |
| `PUT /ai/drafts/:uid` | | 下書きを置く（取り込み・SQL・スタイル・行の変更・共有。`:uid` は呼ぶ側が決めます。実行は画面で本人が行います。データは変えないので、書き込みを許していないキーでも置けます） |

### 9.1 タイルを取る

タイルの URL は、`GET /layers/:uid` の応答にあります（`/tiles/<レイヤの id>/{z}/{x}/{y}.pbf`）。簡易モードでは、そのまま取れます。

厳格モードで非公開のレイヤは、許可が要ります。`POST /tile_tokens` に `{ "layer_ids": ["…"] }`（1〜200 件）を送ると、レイヤごとの許可（`tokens`）と、共通の期限（`exp`。UNIX 秒）を返します。見る権限の無いレイヤは `tokens` に入りません。許可が要らないとき（簡易モードなど）は `required: false` を返します。タイルを取るときに、`?t=<許可>` か `Authorization: Bearer <許可>` で渡してください。詳しくは [非公開のタイル](private-tiles.md) を見てください。
