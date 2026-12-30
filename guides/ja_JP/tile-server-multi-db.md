# tile-server で複数の DB を受け持つ（`servers.yaml`・ECS）

> 対象：1 つの kazamap の tile-server（または ECS のタスクの一群）で**複数の PostgreSQL の DB** を受け持つ人と、ほかのタイルサーバからそこへ切り替える人。tile-server が kazamap のセットアップした 1 つの DB（`db.yaml`）だけを受け持つなら、このページは要らない。
> 英語版はコアの [`docs/guide/tile-server-multi-db.md`](../../../../../docs/guide/tile-server-multi-db.md)。**節の番号は英語版と揃えること**。
> **`auth: none` のテナントと ECS の構成はセキュリティの判断なので、本番の前に人がレビューすること**

---

## 1. できること

- **テナント**：DB 1 つが 1 つの*テナント*で、`CONFIG_DIR/servers.yaml` に名前を付けて書く。名前は公開の値（URL に出る）
- **テナントごとに分かれるもの**：DB の接続のプール・タイルとレイヤのキャッシュ（Redis のキー・LocalFS のパス）・ジョブ・周期タスク・DB のバージョンの確認・認証。遅い DB・壊れた DB は、**そのテナントだけ**を遅く・503 にする
- **全テナントで共有するもの**：Redis（redis-tile）1 つ・キュー・キャッシュの上限・出力先（`destinations.yaml`）
- **今の 1 DB の使い方はそのまま**：`db.yaml` はテナント `default` で、接頭辞の無い今の URL（v0）で配信する。プロセスは `db.yaml` だけ・`servers.yaml` だけ・両方、のどれでも起動できる

| | URL | キー |
|---|---|---|
| タイル | `GET /v1/<テナント>/tiles/<layer_id>/<z>/<x>/<y>.pbf`（`/pmtiles/…`・`/cogs/…` も） | 無し |
| 管理 | `/v1/<テナント>/layers…`・`/v1/<テナント>/destinations` など（v0 と同じ API） | テナントの `auth`（§4.2） |
| ステータス | `GET /healthz`・`GET /status`・`GET /v1/<テナント>/status` | §7.1 |
| バージョン | `GET /versions` | 無し |
| テナント `default` | 今の URL のまま | 今のまま（`TILE_SERVER_API_KEY`） |

知らないテナントは 404（`TENANT_GATEWAY`・`tenant_not_found`）。`servers.yaml` の書き方に誤りのあるテナントは 503（`invalid_config`。理由は起動時のログだけ）。

---

## 2. 置き方を決める

### 2.1 1 プロセスか、serve＋all か

| 大きさ | 置き方 |
|---|---|
| 小さい（1 台・社内だけ） | tile-server を 1 本（`TILE_SERVER_MODE=all`。既定）。今の compose と同じ |
| ECS・複数のタスク | ロードバランサの後ろに **serve** のタスク（`TILE_SERVER_MODE=serve`。タイルだけ）をオートスケールで、**all** のタスク（管理・ワーカー・migrate）を内側だけに 1〜2 本 |

- `serve` のタスクには管理の口が**無い**（どのテナントでも `/v1/<テナント>/layers` などは 404。`auth: none` でも）。外から届く所には `serve` だけを置く
- `all` はユーザの SQL を受ける（`POST /layers`）。`auth: none` のテナントがあると、**`all` に届く人はだれでも、その DB に SQL を実行できる**。`all` は内側（利用側のアプリ・api からだけ届く所）に置く
- 一般公開の地図は、まず seed した PMTiles・タイルを S3・CDN から配信するのを考える（tile-server を外に出さない）。動的なタイルが要るなら `serve` を CDN の後ろに置き、回数の制限は前段で掛ける（tile-server は絞らない）

### 2.2 DB の接続の数を見積もる

プールはテナントごと・タスクごとに持つ：

```
1 つの DB への接続 ≈ タスクの数 × (max_connection ＋ 描画ユーザのプール ＋ roles のプール ＋ seed・REFRESH のプール)
```

- `max_connection` はそのテナントの `pool_options.max_connection`（描画ユーザのプールは、`render.max_connection` を書かなければ同じ大きさ）
- タスクの数はオートスケールの**上限**で数え、ローリング更新で増える分も足す（`maximumPercent=200` だと一時的に倍）
- DB の `max_connections` と比べ、ほかから繋ぐ分を残す
- RDS Proxy は推さない（tile-server は `SET ROLE`・`SET LOCAL` を使うので、接続がピン留めになる）

### 2.3 届かせないもの

- `all` のタスク：利用側のアプリと api からだけ（セキュリティグループ・内部向けのロードバランサ）
- redis-tile：tile-server のタスクからだけ・パスワード付き。**redis-tile に書ける人は reload・restart を流させ、ジョブを積める**
- DB：tile-server のタスク（と管理用のホスト）からだけ

---

## 3. DB ごとの準備

DB ごとに 1 回、DB の管理者が実行する。

### 3.1 ユーザと所有者のロール

- tile-server の**接続ユーザ**（LOGIN）。テナントごとに別のユーザにする（同じクラスタのテナントでユーザを共有すると、ユーザの SQL でほかのテナントのパスワードを変えられる）
- tile-server のスキーマの**所有者のロール**（NOLOGIN）を推す。テナントの `db` に `system_role` で書くと、`kazamap-tile tenant setup` が DB 管理ユーザでこのロールを作り、このロールの持ち物としてスキーマを作り、接続ユーザをメンバーにする。`system_role` が無いと、セットアップは接続ユーザで流れる（接続ユーザに DB の `CREATE` が要る）
- SQL は [existing-db.md](existing-db.md) §3.2（「アプリ用ユーザ」。tile-server を別のユーザで繋ぐときの SQL は英語版の §3.2「If tile-server connects as its own user」）
- `system_role` があれば、`kazamap-tile tenant setup` は接続ユーザ（と描画ユーザ。§3.2）が無ければ `servers.yaml` のパスワードで作り（LOGIN だけ。平文でなく SCRAM の検証子で送る）、DB の `CONNECT` を渡す。前からあるユーザには LOGIN と `servers.yaml` のパスワードを付け直す（手で `CREATE ROLE` したロールは既定で NOLOGIN）。ほかの属性は変えない。接続ユーザが強いロール（superuser・`CREATEROLE`・`BYPASSRLS`・`REPLICATION`）なら、変えずに止める。同じクラスタのほかのテナントが同じユーザを違うパスワードで書いているときも止める（`config check` でも出る）。自分で作っておいてもよい
- tile-server が作るスキーマは `<system_schema>` と `<system_schema>_cache`。ユーザのスキーマには触らず、ほかのタイルサーバのもの（古いスキーマ・MV）も消さない

### 3.2 描画ユーザ（`auth: none` なら強く推す）

描画ユーザは何も持たない 2 つ目の LOGIN で、tile-server はユーザの SQL をすべてこれで実行する。ユーザの SQL から tile-server の表やほかのレイヤを書き換えられなくなる。SQL と決まりは [existing-db.md](existing-db.md) §3.2（「任意：tile-server の描画ユーザ（簡易モードだけ）」）。`servers.yaml` には `db.render` で書く（§4）。

- 描画ユーザが無いと、`auth: none` のテナントは、だれの SQL も tile-server 自身のユーザで実行する（起動時のログに `[SECURITY]`）
- `role_mode: ignore`（§4.2）では、描画ユーザがキャッシュテーブルを作れるように、次も要る：

```sql
GRANT USAGE, CREATE ON SCHEMA kazamap_tile_cache TO kazamap_render;
GRANT kazamap_render TO kazamap_tile WITH INHERIT FALSE, SET TRUE;  -- PostgreSQL 16 以降。15 以前は GRANT kazamap_render TO kazamap_tile;
```

  （`kazamap_tile_cache` は `<system_schema>_cache`、`kazamap_tile` は接続ユーザ。）無ければ起動時に `[CONFIG]` が出る
- 描画ユーザが `SELECT` できるものは、そのテナントの**どのレイヤからも**読める
- `system_role` があれば、上の SQL は `kazamap-tile tenant setup` が実行し、テナントの `render_select`（§4.2）に挙げたものに `SELECT`（とそのスキーマの `USAGE`）を渡す。view・テーブルを消して作り直すと GRANT も消えるので、`kazamap-tile tenant grant <名前> --su-user <管理ユーザ>` で付け直す。どちらも追加するだけで、外すときは `render_select` から消して自分で `REVOKE` する。`security_invoker` の view があれば知らせる（その view が読む表にも描画ユーザの `SELECT` が要る）

### 3.3 DB への TLS

- `ssl: true` は Node に入っている CA でサーバの証明書を検証する。RDS なら RDS の CA を渡す：`servers.yaml` では `ssl: { ca: "${KZ_ENV_RDS_CA}" }`（その環境変数に PEM）、`default`（`DATABASE_URL`）では `DATABASE_SSL_CA` に PEM
- 検証を切らない（`rejectUnauthorized: false`）。暗号にはなるが、DB のなりすましを防げない
- CA の証明書とサーバの名前はシークレットではないので、テナントのブロックに直接書いてもよい。そうすると、変えるのはブロックの書き換えと `reload` だけで済む（環境変数にすると、ECS では新しいデプロイが要る）。`tenant move`（§7.6）はこの形で書く：

```yaml
    ssl:
      servername: ip-172-31-17-11.ap-northeast-1.compute.internal   # IP でつなぎ、証明書がホスト名を名乗るときだけ
      ca: |
        -----BEGIN CERTIFICATE-----
        …
        -----END CERTIFICATE-----
```

  PEM を入れたブロックは 1 つで 2 KB ほどになる。SSM の標準のパラメータは 4 KB なので、1 つのパラメータのテナントが収まらなくなったら `tenant move` は書かずに止まる。そのときはパラメータを分ける（§4.3）

---

## 4. `servers.yaml` を書く

### 4.1 例

```yaml
# CONFIG_DIR/servers.yaml（コメント付きの全体の例：tile-server/servers.yaml.example）
city-a:                      # テナントの名前：^[a-z0-9][a-z0-9_-]{0,39}$（"default" は db.yaml のもの）
  db:                        # db.yaml と同じ形
    host: db-a.internal
    port: 5432
    user: kazamap_tile
    password: "${KZ_ENV_CITY_A_DB_PASSWORD}"
    database: gis
    ssl: { ca: "${KZ_ENV_RDS_CA}" }
    system_schema: kazamap_tile
    system_role: kazamap_tile_owner     # 任意・推す（§3.1）
    pool_options: { max_connection: 10, connection_timeout_sec: 10 }
    render: { user: kazamap_render, password: "${KZ_ENV_CITY_A_RENDER_PASSWORD}" }
  auth: none
  role_mode: ignore
  render_select: [gis.parks, gis.trees_live]   # 省いてよい（§3.2）
city-b:
  db: { host: db-b.internal, user: kazamap_tile, password: "${KZ_ENV_CITY_B_DB_PASSWORD}", database: gis, system_schema: kazamap_tile }
  auth: key
  api_key_sha256: "<キーの SHA-256 の 16 進>"
```

### 4.2 キー

| キー | 値 | 注意 |
|---|---|---|
| `db` | `db.yaml` と同じ | `su_user`・`su_password` は書かない（DB 管理ユーザは CLI を実行するときにだけ渡す）。同じ `(host, port, database, system_schema)` を 2 つのテナント（またはテナントと `db.yaml`）が指していたら誤りで、どれも起動しない |
| `auth` | `key`（既定）／`none` | `key`：管理にはそのテナントのキーか管理者のキー（`TILE_SERVER_API_KEY`）が要る。`none`：管理をキー無しで受ける（§2.1）。タイルはどちらでもキー無し |
| `api_key_sha256` | 16 進 | `auth: key` のとき。ハッシュだけを書く：`printf '%s' '<キー>' \| sha256sum`。`kazamap-tile tenant add` はキーを作ってハッシュを書く |
| `role_mode` | `switch`（既定）／`ignore` | `ignore`：レイヤの `pg_role` を使わず、描画ユーザ（無ければ接続ユーザ）でユーザの SQL を実行する。古いタイルサーバの多くと同じ動き。厳格モード（`sql_mode: strict`）とは組み合わせられない |
| `render_select` | `<スキーマ>.<名前>` の配列 | 描画ユーザに `SELECT` を渡すもの。DB 管理ユーザで実行する `tenant setup`・`tenant grant` が付ける（§3.2）。`db.render` が要る。起動・`reload` は読まない（権限を変えない） |

- **シークレット**：`${KZ_ENV_…}` と書き、値はその名前の環境変数で渡す（展開するのは `KZ_ENV_` で始まる名前だけ。無い変数を書いたテナントは誤り）。ECS ではタスク定義の `secrets` から渡す（§6.2）
- 起動時は、**1 つのテナントの誤りでほかのテナントは止まらない**（そのテナントだけ 503・理由はログ）。`reload` はもっと厳しく、1 つでも誤りがあれば何も変えない（§7.2）
- 読むのは起動時と `reload` のときだけ。ファイルの変更は監視しない

### 4.3 ファイルの置き方

- **ファイル**を `CONFIG_DIR` に置く（compose・1 台）。権限は 0600
- **SSM Parameter Store**（ECS。推す）：`TILE_SERVER_SERVERS_SSM=<パラメータの名前>`。起動の前と、`reload`・`restart`・それを読む CLI のコマンドの前に、値を `CONFIG_DIR/servers.yaml` にコピーする。パラメータを読めなければタスクは起動しない（ECS のイベントで分かる）。SecureString にし、パスワードは `${KZ_ENV_…}` のままにする（写しに平文のパスワードを残さない）。パラメータの大きさは 4 KB（Standard）／8 KB（Advanced）まで。テナントが多くて収まらなければ、名前を `/` で終える（`TILE_SERVER_SERVERS_SSM=/kazamap-tile/tenants/`）：その直下のパラメータ（下の階層は読まない）を名前の順に、それぞれの前に `# <名前>` の行を置いてつないでコピーする。どれもテナントを 1 つ以上並べたブロックの形の YAML にする（どれも行の頭のテナント名から始めるか、コメントだけにする。字下げした行から始まるものなど、そうでないパラメータはエラーにして名前を出す。同じテナントが 2 つにあってもエラー）。直下に何も無ければ、読めないときと同じく失敗する。タスクのロールに、その階層（`arn:…:parameter/kazamap-tile/tenants`）への `ssm:GetParametersByPath` が要る

### 4.4 使う前に確認する

```bash
kazamap-tile config check                       # 今の servers.yaml（と db.yaml）
kazamap-tile config check --file /tmp/new.yaml  # 置く前の新しいファイル
```

形の検査と、全テナントへの接続（DB・バージョン・描画ユーザ）と Redis の確認をする。何も変えない。§5 のセットアップがまだのテナントには、実行するコマンドが出る。

---

## 5. テナントを追加する

CLI は `all` のコンテナの中で実行する（`docker exec`、または `all` のタスクへの ECS Exec）。

1. DB を準備する（§3）
2. 台帳に追加する：
   - ファイル：`kazamap-tile tenant add <名前> --host … --database … --user … --password-env KZ_ENV_… --system-schema … [--system-role …] [--auth key|none] [--role-mode switch|ignore]`。起動時と同じ検査を実行し、`servers.yaml` の末尾に追記する（前のファイルは `.bak`）。`auth: key` なら**新しいキーを 1 回だけ表示する**。`render` はファイルを直して追加する
   - SSM：パラメータを書き換える（`aws ssm put-parameter --overwrite` など）。`tenant add` は SSM には書かない
3. `kazamap-tile config check`
4. `kazamap-tile tenant setup <名前> --su-user <管理ユーザ>`：所有者のロールとスキーマを作り、migrate を実行する。`system_role` があれば、接続ユーザ・描画ユーザが無ければ作り（あれば LOGIN と `servers.yaml` のパスワードを付け直し）、§3.2 の権限を付ける。DB 管理ユーザはここでだけ使い、保存しない。パスワードはその場の入力か `~/.pgpass` で渡す（コンテナの中にはふつう `~/.pgpass` が無い。その場の入力は、1 つのコマンドの間は DB 管理ユーザ・ホスト・ポートごとに 1 度だけ聞く）
5. `kazamap-tile reload`：全タスクが新しい `servers.yaml` を読む（再起動しない・ほかのテナントは配信し続ける）。タスクごとの結果が出る
6. `kazamap-tile status`：追加したテナントが `ok`
7. タイルを出してみる：`POST /v1/<名前>/layers` でレイヤを作り、`/v1/<名前>/tiles/<layer_id>/<z>/<x>/<y>.pbf` を取る

パスワードをコマンドの引数（`--password`・`--su-password`）に書かない：`ps`・シェルの履歴・ECS Exec のセッションのログに残る。`tenant add` が表示するキーも同じで、ECS Exec のセッションのログを取っているなら、`tenant add` は手元でファイルに対して実行する。

---

## 6. ECS で動かす

この節は ECS の本番の構成に要るものを並べる。CDK・Terraform はリポジトリに入れていない。

### 6.1 サービス

| サービス | `TILE_SERVER_MODE` | 届く所 | 数 |
|---|---|---|---|
| serve | `serve` | ロードバランサ（と CDN） | オートスケール |
| all | `all` | 内側だけ（内部向けのロードバランサか Service Connect） | 1〜2 |

`all` を先に作る（デプロイする）。migrate を実行するのは `all` で、`serve` は実行しずに、バージョンが合うまで 503 を返す。

### 6.2 タスク定義

| 項目 | 値 |
|---|---|
| イメージ | tile-server のイメージ（ポート 3030。CLI はイメージの中の `kazamap-tile`） |
| 環境変数 | `TILE_SERVER_MODE`・`TILE_PORT=3030`・`CONFIG_DIR=/var/lib/kazamap-tile`・`REDIS_URL=rediss://…`・`TILE_SERVER_SERVERS_SSM=<パラメータ>`・`TILE_SERVER_SHUTDOWN_TIMEOUT_SEC=25` |
| secrets（SSM・Secrets Manager から） | `TILE_SERVER_API_KEY`（all。serve では任意で、置けばステータスの詳細だけに効く）・`TILE_SERVER_STATUS_TOKEN`（監視用）・`servers.yaml` で使う `KZ_ENV_…` 全部・`DATABASE_URL`／`DATABASE_SSL_CA`（`default` も配信するときだけ） |
| ボリューム | **空の**タスクのボリュームを `CONFIG_DIR` に付ける。イメージの `/app/config` は使わない |
| `stopTimeout` | `TILE_SERVER_SHUTDOWN_TIMEOUT_SEC`＋5 秒以上（例：40） |
| init プロセス | `linuxParameters.initProcessEnabled: true`（ECS Exec のため） |
| ECS Exec | `all` のサービスで有効にする（`kazamap-tile` を実行する） |
| ログ | stdout（awslogs・FireLens） |

設定のシークレットを暗号化するなら（`TILE_SERVER_ENCRYPT_SECRETS=true`、または厳格モード）、鍵を secrets から `KZ_CONFIG_KEY` で渡し、`KZ_CONFIG_KEY_AUTOGEN=off` にする（そうしないと、タスクごとに空のボリュームに別の鍵を作る）。

1 台のホストで複数の tile-server を動かすとき（ECS ではなく）は、`TILE_SERVER_TASK_ID` をそれぞれ別にする。

### 6.3 IAM

- **実行ロール**：`secrets` で使うパラメータへの `ssm:GetParameters` と、SecureString のための `kms:Decrypt`（SSM 経由）
- **タスクのロール**：`servers.yaml` のパラメータへの `ssm:GetParameter` と `kms:Decrypt`（SSM 経由）。ECS Exec のために `ssmmessages:CreateControlChannel`・`CreateDataChannel`・`OpenControlChannel`・`OpenDataChannel`。S3 の出力先を使うならその S3 の権限も
- **ECS で `tenant move`（§7.6）を実行するときだけ**、タスクのロールに `servers.yaml` のパラメータ（階層なら `<パス>/*`）への `ssm:GetParameterHistory`・`ssm:PutParameter` と、その KMS の鍵への `kms:Encrypt`（標準のパラメータ）・`kms:GenerateDataKey`（高度のパラメータ）を追加する。KMS はどちらも `kms:ViaService` を `ssm.<リージョン>.amazonaws.com` に、`kms:EncryptionContext:PARAMETER_ARN` をそのパラメータに絞る。外に出ているタスクが自分の設定を書き換えられるようになるので、要らなければ付けない
- アカウントで最初の ECS のサービスには、ECS のサービスリンクロールが要る

### 6.4 ロードバランサ

- ヘルスチェックは `GET /healthz`。プロセスが生きていれば 200 を返す。**テナントの DB が落ちていても 200**（1 つの DB の障害で、ECS が全タスクを入れ替え続けないように）
- 登録解除の遅延は 30 秒くらい。デプロイのとき、ECS は登録を解除して待ってから SIGTERM を送る。tile-server は新しい接続を受けず、受けている要求を返し切り（`TILE_SERVER_SHUTDOWN_TIMEOUT_SEC` まで）、実行中のジョブはキューに戻す
- serve のサービスのヘルスチェックの猶予は 60 秒くらい

### 6.5 Redis（ElastiCache）

- 全タスク・全テナントで Redis 1 つ。`REDIS_URL=rediss://…` で TLS になる（Node に入っている CA で検証する。ElastiCache の証明書はこれで通る）
- `maxmemory-policy` を `noeviction` にする（専用のパラメータグループで）。既定（`volatile-lru`）だとキューのキーが追い出されることがあり、BullMQ が警告し続ける
- パスワード（AUTH）を付け、tile-server からだけ届くようにする（§2.3）

### 6.6 ローカルの置き場所

- `LOCAL_CACHE_DIR` はタスクごとの使い捨て（キャッシュだけ）
- 出力先なしの PMTiles はタスクのディスクに書かれ、ほかのタスクから配信できない。ECS では S3 の出力先（`destinations.yaml`）を使うか、`PMTILES_DIR` を EFS に置く
- イメージは root でなく `node` ユーザ（uid 1000）で動く。書き込む先（`CONFIG_DIR`・鍵のディレクトリ・`LOCAL_CACHE_DIR`・`PMTILES_DIR`・`dir` の出力先・EFS）は uid 1000 が書けるようにする。新しい名前つきボリュームはイメージから所有者を引き継ぐ。この変更より前のイメージで作ったボリュームは root の持ちなので、起動時に止まって所有者を変えるコマンドを出す。1 回だけ実行する（`docker compose run --rm --no-deps --user root --entrypoint chown tile -R 1000:1000 /var/lib/kazamap-tile`）
- ECS（Fargate）では、`CONFIG_DIR` などに空のタスクのボリューム（ホストも EFS も指定しない `volumes`）を掛けない。Fargate はそれを root の持ち・0755 で作るので uid 1000 が書けず、起動時にタスクが止まる。掛けずにコンテナの書き込み層のままにする（イメージでこれらのディレクトリは `node` の持ちにしてある。ボリュームでもタスクごとに空から始まるので動きは同じ）。EFS はアクセスポイントで POSIX ユーザとルートディレクトリの所有者を uid／gid 1000 にする

---

## 7. ふだんの運用

### 7.1 見張る

- `GET /healthz` → `{ result: true, status }`。`status` は `ok`・`degraded`（どれかのテナントの DB に届かない・バージョンが合わない・設定の誤り・Redis に届かない・キューの滞り）・`down`・`unknown`（起動直後の、最初の確認の前）
- `GET /status`（または `/healthz?detail=1`）を管理者のキーか `TILE_SERVER_STATUS_TOKEN` で：テナントごとに DB に届くか・DB のバージョン・プールの数（**`waiting` が増え続けるのが、つまりの最初の兆し**）・作っている最中のタイル、キューごとに件数といちばん古い待ちの経過時間。テナントのキー（`auth: none` ならキー無し）では、`/v1/<テナント>/status` でそのテナントの分だけ。ホスト名・ユーザ名・SQL・ジョブの中身は出さない
- `kazamap-tile status`：同じものを**全タスクの分**（各タスクが自分の様子を Redis に置く）。ok でなければ終了コード 1
- ログ：様子が変わるたびに `[STATUS]` の 1 行（例：`[STATUS] degraded (was ok): tenant "city-a": db_unreachable (55000)`）。これでアラームを作る（CloudWatch のメトリクスフィルタ）。起動時・reload の `[SECURITY]`・`[CONFIG]` の行もアラームにする価値がある

### 7.2 変える

| 変えたもの | やり方 |
|---|---|
| `servers.yaml`（テナントを追加する・外す・変える） | `kazamap-tile reload` |
| テナントの DB のサーバ・database（host・port・database） | `kazamap-tile tenant move`（§7.6） |
| 環境変数・secrets・イメージ | デプロイ（`aws ecs update-service --force-new-deployment`、または新しいタスク定義） |
| 同じもの・ロードバランサが無いとき（compose） | `kazamap-tile restart` でよい |

- **ロードバランサの後ろでは `restart` を使わない**：プロセスが自分で終わるので、ロードバランサの登録解除が先に来ず、ヘルスチェックが追いつくまで 502 になる（確認では 97 回中 28 回）。デプロイは先に登録を解除する（確認では全部 200）
- `reload` は新しいファイルの全テナントを先に確認する（`config check` と同じ）。1 つでも通らなければ何も変えないので、DB が落ちているテナントは、先にそれだけを外す reload を実行する
- `reload` が待つのは、外す・接続先を変えるテナントの実行中のジョブだけ（既定で最大 600 秒・`--timeout`。`--force` は待たない）。変えていないテナントは配信し続け、ジョブも流れ続ける
- `--at <時刻>` で reload・restart を予約できる。`--cancel` で取り消す。予約は `status` に出る

### 7.3 テナントを外す

1. 台帳（ファイルか SSM）から消して `kazamap-tile reload`
2. 待ちのジョブはキューに残り、`unknown_tenant` で失敗する。`kazamap-tile queue clean <キュー> --failed --tenant <名前>` で消す
3. tile-server はそのテナントのスキーマ・ロールを消さない。要らなければ DB の管理者が消す

### 7.4 tile-server のバージョンを上げる

- 新しいイメージをデプロイする。`all` のタスクが起動時に全テナントの migrate を実行する（DB ごとに lock を取るので、2 つのタスクが同時に実行することはない）。古いバージョンの `serve` は配信し続ける
- `system_role` のあるテナント（所有者のロールと接続ユーザを分けた形）は、起動時には **migrate を実行しない**。デプロイの後に `kazamap-tile migrate --tenant <名前> --su-user <管理ユーザ>` を実行する（`--all` も使える。`--all` ではパスワードを `~/.pgpass` かその場の入力で渡す。同じパスワードを全ホストへ送らないよう、`--su-password`・`PGPASSWORD` は受け付けない。その場の入力は DB 管理ユーザ・ホスト・ポートごとに 1 度だけ聞くので、同じサーバのテナントは 1 回で済む）。実行するまで、そのテナントは 503（`DB_VERSION_GATEWAY`・`su_user_upgrade`）
- サーバの系統（`migrate --server`）が要るバージョンアップは、リリースノートにそう書く

### 7.5 キュー

`kazamap-tile queue list [<キュー>] [--tenant <名前>] [--state <状態>]`・`queue retry …`・`queue clean …`（どれも何をするかを出して `yes` を打たせる）。キューは Redis にあるので、どのタスクから実行しても効く。

### 7.6 テナントの接続先を替える（`tenant move`）

テナントの DB が移るとき（別のサーバ・別のポート・同じサーバの別の database）に使う。`tenant move` は、新しいサーバの証明書を確認し、新しい DB を `tenant setup` と同じに準備し、テナントのブロック（ファイルか SSM のパラメータ）を書き換えて `reload` まで実行する。テナントの名前・URL・キーは変わらない。

**始める前に**

- **データは自分で移す**。`tenant move` は利用者のテーブルを写さない（`pg_dump`／`pg_restore`・スナップショットなどで）。`render_select` のテーブルは新しい DB に要る
- **データをダンプしてから（スナップショットを取ってから）切り替えが済むまで、このテナントのレイヤ・地図を編集しない**（`--copy-system` なら `tenant move` を始めてから。`reload` が済むまで。`--drop-old` なら古い接続先を消し終わるまで）。その間に保存したものは古い DB に入り、写らない
- `all` のコンテナの中で、端末から実行する（`all` のタスクへの ECS Exec でよい）。途中で聞く問いがあり、`--yes` では答えられないものがある
- ECS で `servers.yaml` を SSM に置いているなら、タスクのロールに §6.3 の書き込み権限が要る

**実行する**

```bash
kazamap-tile tenant move city-a --host db-new.internal --su-user postgres
kazamap-tile tenant move city-a --database gis2 --system-role kazamap_tile_owner2 --su-user postgres --copy-system
```

変わるもの（`--host`・`--port`・`--database`）だけを渡す。ほかは今のブロックのまま。ユーザ・パスワード（書いてあるままの `${KZ_ENV_…}`）・`system_schema`・`render`・`render_select`・`auth`・`api_key_sha256` は引き継ぐ。`--su-user` は**新しい**サーバの DB 管理ユーザで、このコマンドの間だけ使う（§5 と同じ）。

流れ：

1. 今と次の接続先を出す（`db-a.internal:5432/gis → db-new.internal:5432/gis`）
2. **証明書**：新しいサーバにつなぎ、証明書（名前・発行元・期限・SHA-256 の指紋）を出して、`--ca` → 今のブロックの `ssl.ca` → この環境の CA の順に検証を試す。どれでも通らず、サーバが自己署名の証明書を送ってきたら、信じるかを聞く。`y` と答える前に、指紋をサーバの証明書のファイル（またはルートの CA のファイル）と見比べる。`--ca-fingerprint <sha256>` が一致すれば聞かない。`--yes` では省かない。最後に、決めた設定で本当に検証が通るかを確認し、ブロックに書く（`ssl.ca` は PEM で。§3.3）。検証を切ることはしない
   - IP でつなぐと、証明書はホスト名を名乗る。`--servername <証明書の名前>` を渡す（または今の `ssl.servername` のまま）。名前を自分で選ぶのは、自己署名の証明書を信じたときだけ
   - サーバが TLS を受けないなら、今のブロックにも `ssl` が無いときだけ TLS なしで進める
   - その後、新しいブロックを出して（パスワードは出さない・PEM は指紋で）、続けるかを聞く（この問いは `--yes` で省ける）
3. **新しい DB**：`tenant setup`（§3.1・§5 の 4）と同じ。所有者のロール・スキーマ・ユーザが無ければ作り、前からあるユーザには LOGIN と `servers.yaml` のパスワードを付け直し、migrate を実行して `render_select` を GRANT する。`render_select` のテーブルが無ければ一覧を出して続けるかを聞く（それを使うレイヤは失敗する）。`--allow-missing-select` なら聞かずに続ける。`--yes` では続けない。続けなければ、新しい DB には何も残らない
4. **ブロック**：このテナントのブロックだけを書き換える（ブロックの中のコメントは消える。ほかのテナントと 1 桁目のコメントは残る）。ファイルなら `tenant add` と同じに書く（前のファイルは `.bak`。その間にほかの人が書き換えていたら書かない）。SSM なら、このテナントを持つパラメータ 1 つだけを、読んだ後にほかの人が書いていないことを確認してから書き換え、戻すときのバージョンを出す
5. **`reload`**（§7.2）。`--no-reload` なら実行しない。`reload` が通らなければ、ブロックは新しいもの・タスクは古い接続先のままになる。古いブロックに戻す方法（`.bak` か SSM のバージョン）を出す
6. 古い接続先はそのまま残し、どこに残っているかを出す

**オプション**

| オプション | 中身 |
|---|---|
| `--system-role <ロール>` | 新しい所有者のロール（ブロックにも書く）。**所有者のロールを使っていて、同じサーバの別の database へ移すときは要る**。古い所有者のロールは古い database のスキーマも持っているので、`tenant setup` は新しい database の所有者にしない（止めて、そう出す） |
| `--copy-system` | 古い DB のレイヤの定義と地図の style を新しい DB にコピーする。データと一緒に tile-server のスキーマを restore していないときに使う。両方の DB の tile-server のバージョンが同じであること（違えば先に古い側で `kazamap-tile migrate --tenant <名前>`）と、新しい側がまだ空であること（restore で来ていれば `--copy-system` なしで実行し直す）が要る。キャッシュ・ジョブ・エラーの記録は写さない。タイルは作り直す |
| `--drop-old` | `reload` が全部のタスクに届いた後に、古い接続先を消す：古い DB の tile-server のスキーマ 2 つと、古いサーバのこのテナントのロール（下で詳しく）。`--no-reload` とは一緒に使えない |
| `--old-su-user <ユーザ>`・`--old-su-password` | `--drop-old` で使う古いサーバの DB 管理ユーザ（省けば `--su-user` と同じ名前。`--su-password` を使い回すのは、新旧が同じホスト・ポートのときだけ） |
| `--ca <PEM のファイル>`・`--ca-fingerprint <sha256>`・`--servername <名前>` | 証明書（流れの 2） |
| `--allow-missing-select` | `render_select` のテーブルが無くても続ける（流れの 3） |
| `--no-reload` | ブロックを書いたところで止める。`reload` は自分で実行する |
| `--yes` | ふつうの「続けますか」を省く。証明書・足りないテーブル・`--drop-old` の名前の打ち込みには答えない |

**`--drop-old`**

消した古い接続先は戻せないので、`--drop-old` は慎重に動く：

- 何も変える前に、古いサーバにログインできるかを見る（パスワードの打ち間違いに、切り替えた後で気づかないように）
- 新旧が同じ database だったとき（消す直前にも読み直して比べる）、新しい DB にレイヤの定義・地図の style が無いのに古い DB にはあるとき（`--copy-system` か restore を忘れた）は、何も消さない
- 利用者のものが tile-server のスキーマに頼っている（ほかのスキーマの view・既定値・外部キーなど）とき、そのスキーマに拡張が入っているときは、何も消さない（`DROP SCHEMA … CASCADE` が利用者のものまで消すため）
- ロール：古い接続ユーザ・描画ユーザ・`system_role`。ほかのテナント（か `db.yaml`）が同じ名前を使っている・強いロールか DB 管理ユーザ自身・2 つのスキーマの外に持ち物がある・ほかの database に持ち物か権限がある、のどれかなら**残す**。新しいブロックが同じサーバで同じロールを使うなら、古い database の `CONNECT` を `REVOKE` するだけ（`PUBLIC` がそこの `CONNECT` を持つ間＝既定は、まだつなげる。そう出すが、`PUBLIC` は変えない）
- 消すものの一覧を、それぞれのロールで今つないでいるセッション（database・アプリ名ごと。`reload` の直後は古いプールが閉じきっていないこともある）と一緒に出す。見て、**テナント名を打ち込んで**進める。`--yes` でも省かず、端末でなければ何も変える前に止める
- 古い DB の利用者のテーブル・スキーマには触らない
- 途中で失敗しても切り替えは巻き戻さない。消せなかったものを出すので、残りは手で消す

`--drop-old` を付けずに移したら、古い接続先は後で手で消す（§7.3 の 3）。古いブロックがもう無いので、後から `tenant move` では消せない。

**済んだら**

- `kazamap-tile status`：テナントが `ok`
- 古い接続先に向けて積んだジョブは `tenant_target_changed` で失敗する（§9）
- `[CLI_AUDIT]` の行に残る（新旧の接続先・証明書の信じ方と指紋・SSM のバージョン・`--drop-old` で消したもの）。パスワードは出さない

---

## 8. ほかのタイルサーバから切り替える

同じ DB を配信している今のタイルサーバを置き換えるときの流れ。

1. **並べて立てる**：DB の準備（§3）・`servers.yaml`（§4）・テナントのセットアップ（§5）。tile-server は自分のスキーマを追加するだけで、古いサーバのものは残るので、両方を同時に動かせる
2. **クライアントの要求を見比べる**：URL の形（`/v1/<テナント>/…`）、要求の本文（`POST /layers`）、タイルの応答（空のタイルは 204。知らないレイヤは 404 `not_found`）が違う。同じ本文をもう一度送ると 409 `layer_id_already_exists` で、`detail` に既存のレイヤが入る（成功として扱う）。レイヤは消すまで残る。キャッシュのように使われないものを消したいなら `tags: ["kazamap:auto"]` を付けて作る（読まれずに `GC_AUTO_LAYER_IDLE_DAYS`＝既定 7 日で消え、クライアントは 404 を受けて作り直す）。古いサーバのレイヤの名前の付け方（MVT のレイヤ名・属性）も見比べる
3. **要求だけでなくタイルも見比べる**：tile-server はどのレイヤもどのズームでも、512 px のタイルの 1 px に簡略化する（`ST_Simplify` で潰れた形を残すので、小さい面・短い線も小さな形のまま残る）。タイルの余白（256/4096。`ST_TileEnvelope(…, margin => 256/4096)` と同じ）にある地物も入れる。簡略化しないサーバの方が点は多い。どちらでも、1/8 px より小さい形は MVT の格子に入らない。同じ z/x/y を両方のサーバから取り、MVT を解いて地物を数えて見比べる
   - **面の多いレイヤは引いたときに重い**（タイル 1 枚が数 MB）。tile-server にはズームごとの処理が無いので、クライアントで広域表示用のレイヤを別に登録し（たとえば `ST_SnapToGrid` で格子に集めた件数つきの点を heatmap で描く。kazamap の画面と同じ）、ズームで切り替えるか、重いズームを seed する
   - **敷き詰めの面**（市区町村・筆・格子）は、引いたときに隣と共有する辺にすき間・重なりが出ることがある。レイヤに `simplify: "coverage"` を付けると共有する辺を 1 回だけ簡略化する（`ST_CoverageSimplify`。GEOS 3.12 以上が要り、足りなければレイヤの行の `simplify_effective` が `"default"` になる。効くのは面の行だけで、点・線は既定の簡略化で出る。タイルに入る面が多いと遅い）
4. **クライアントを 1 つずつ・テナントごとに切り替える**。要求が増える間、`kazamap-tile status`（プールの `waiting`・キュー）と `[STATUS]` の行を見る。重いレイヤは先に seed してもよい
5. **どのクライアントも呼ばなくなるまで古いサーバは動かしておき**（そのアクセスログを見る）、それから止める。DB から古いサーバのものを消すのは、その後で、ほかに使うものが無いときだけ

---

## 9. よくあるエラー

| 見えるもの | 意味・直し方 |
|---|---|
| 404 `TENANT_GATEWAY` `tenant_not_found` | このタスクの `servers.yaml` にそのテナントが無い。SSM を書き換えたなら `reload` |
| 503 `TENANT_GATEWAY` `invalid_config` | そのテナントの書き方の誤り。理由は起動時・reload のログ。`kazamap-tile config check` |
| 503 `DB_VERSION_GATEWAY`（`tenant_setup: true`） | セットアップしていないテナント：`kazamap-tile tenant setup <名前> --su-user …` |
| 503 `DB_VERSION_GATEWAY`（`su_user_upgrade: true`） | バージョンが古く、DB 管理ユーザで上げる必要がある：`kazamap-tile migrate --tenant <名前> --su-user …`（§7.4） |
| デプロイの途中、新しいタスクで 503 `db_version_too_new` | 古いイメージのタスクが、新しいバージョンで migrate 済みの DB に繋いだ。デプロイを最後まで進める |
| 503 `render_user_unavailable` | キー無しの要求に描画ユーザが要るのに、ログイン・`SET ROLE` ができない。描画ユーザを直す（§3.2）。tile-server は自分で繋ぎ直す |
| タスクが起動しない：`servers pull` の失敗 | タスクのロールが SSM のパラメータ（か KMS）を読めない（§6.3） |
| 起動時の `[SECURITY]` | `auth: none` で描画ユーザが無い・描画ユーザが tile-server の表に届く・同じクラスタのテナントでユーザを共有している、など。行を読み、§3 のとおりに直す |
| 起動時にコンテナが終わる：`… is not writable by node (uid 1000)` | 前のバージョン（root で動いていた）のイメージで作ったボリューム。メッセージのコマンドで所有者を 1 回変える。ECS（Fargate）では空のタスクのボリュームを掛けている（§6.6） |
| `tenant_target_changed` で失敗するジョブ | テナントの前の DB に向けて積んだもの（reload で接続先を変える前）。`queue clean --failed --tenant` で消す |
| `tenant move` が止まる：`the certificate does not name <IP>` | IP でつないでいる。`--servername <証明書の名前>` を渡す（§7.6 の 2） |
| `tenant move` が止まる：この環境が信じる CA の署名が無く、サーバがルートの CA を送らない | `--ca <PEM のファイル>` で CA を渡す |
| 同じサーバで `tenant move` が止まる：`the owner role … also owns the schemas in …` | `--system-role` で新しい所有者のロールを渡す（§7.6。`tenant move` が作る） |
| `tenant move --copy-system` が止まる：新しい DB の tile-server のスキーマに行がある | restore で来ている。`--copy-system` なしで実行し直す |
| `tenant move` が止まる：SSM parameter … was changed after it was read | その間にほかの人がパラメータを書いた。何も書いていないので、実行し直す |
| `tenant move` が止まる：SSM parameter … is now version N, not M | 同じときにほかの人もパラメータを書いた。どちらの値が残ったか分からないので `reload` はしていない。メッセージのコマンドでバージョンを見比べて値を直し、`kazamap-tile reload` を実行する |
| `tenant move` が止まる：the new value of SSM parameter … would be … bytes | そのパラメータのテナントが 4 KB（標準）／8 KB（高度）に収まらない。テナントの一部をほかのパラメータに移す（§4.3）。何も書いていない |
