# サーバ管理のコマンド（管理者・サーバを扱う人向け）

> 対象：kazamap のサーバを動かす人（docker compose・ECS でコマンドを打てる人）。
> 英語版はコアの [`docs/guide/server-cli.md`](../../../../../docs/guide/server-cli.md)。**見出しの番号は英語版と揃えること**。
> 出典：`api/src/cli.ts`。コマンドは同梱の構成（`stack/`）の形。
> 未確認：コマンドは api の golden で確認しているが、動いているサーバで実行したのは `status`・`queue list`・`redis info` だけ（消すコマンド・`balus`・本物の API キーで api を通す方法は実行していない）。

---

## 1. コマンドの打ち方

kazamap の api のコンテナには、サーバを管理する `kazamap` コマンドが入っています。動いている api のコンテナの中で実行します。

```bash
docker compose exec api kazamap status
```

- api が止まっているときは `docker compose run --rm api kazamap …` で実行します
- 表示は英語です
- 書き換える・消すコマンドは、何をするかを出してから `yes` を打つまで待ちます。`--yes` を付けると聞かずに実行します（スクリプトから実行するときは `--yes` が要ります）
- 実行した操作は `[CLI_AUDIT]` の 1 行で出力に残ります（パスワード・キーは出しません）
- `kazamap --help` でコマンドの一覧が出ます

tile-server の側（タイルの作り直し・先読み・seed のキュー、再起動）は、tile-server のコンテナの `kazamap-tile` を使います（[tile-server で複数の DB を受け持つ](tile-server-multi-db.md) §7）。

## 2. 様子を見る

```bash
docker compose exec api kazamap status
```

データベース・Redis・メール（設定していれば）・api のキュー・tile-server の様子を 1 回確認して、表で出します。問題が無ければ終了コード 0、どれかが不調なら 1 です。監視のスクリプトからも使えます。`--json` で JSON になります。

動いている api も、30 秒ごとに同じ確認をしています。結果は次の 2 か所で見られます。

| URL | 見られる人 | 中身 |
|---|---|---|
| `/api/healthz` | だれでも | 生きているかと、全体の様子（`ok`・`degraded`・`down`）だけ。データベースが落ちていても 200 を返します |
| `/api/healthz?detail=1` | 監視用のトークンを付けた要求 | サービスごとの結果・キューの件数（tile-server の様子も中に入ります） |

監視用のトークンは、`app.yaml` の `status.token` に書きます（システム設定の YAML のタブ。16 文字以上か `${KZ_ENV_…}`。[設定のリファレンス](config-reference.md) §2）。要求には `Authorization: Bearer <トークン>` を付けます。

```bash
curl -H "Authorization: Bearer <トークン>" https://map.example.jp/api/healthz?detail=1
```

様子が変わったときは、api のログに `[STATUS]` の 1 行が出ます。

## 3. キューを見る・片付ける

api のキューは 4 つです：`ingest`（取り込み）・`data_export`（データの書き出し）・`generated_basemap`（白地図の作成・ダウンロード・取り込み）・`geocode_places`（地図の検索の町名の作成）。

```bash
# 件数
docker compose exec api kazamap queue list
# 中身（失敗したものだけ・20 件まで）
docker compose exec api kazamap queue list ingest --state failed --limit 20
# 失敗したものを流し直す（ジョブの id を付けるとそれだけ）
docker compose exec api kazamap queue retry ingest
# 失敗したものを消す
docker compose exec api kazamap queue clean ingest --failed
```

`clean` で消せるのは `--failed`（失敗）・`--completed`（済み）・`--waiting`（待ち・遅延）・`--all`（実行中のほか全部）・`--active`（実行中）です。

- 周期で流れるジョブ（取り込みの片付け・定期実行の次の回）は消しません
- 実行中のジョブは `--active` を付けたときだけ消します。取り込みとデータの書き出しは、画面の取り消しと同じ合図を送ってから消すので、処理も止まります。ほかのジョブは処理が最後まで走り、終わりの記録だけが残りません

## 4. Redis を見る・全員をログアウトさせる

```bash
docker compose exec api kazamap redis info
```

届くか・バージョン・使っている量・キーの数（キーの頭ごと）を出します。値は読みません。

```bash
docker compose exec api kazamap redis flush --sessions
```

ログインのセッションを全部消します。全員がログアウトします（あなたも）。ほかのキーには触りません。

## 5. api のコンテナの外から実行する

ECS の踏み台など、Redis に直接届かない場所から `status`・`queue`・`redis` を実行するときは、api を通します。管理者の API キーを用意して（[マイページ](personal-settings.md) §6。サーバ管理用アカウントは API キーを持てないので、管理者のユーザで作ります）、環境変数で渡します。

```bash
export KAZAMAP_API_URL=https://map.example.jp/api
export KAZAMAP_API_KEY=kz_...
kazamap queue list
```

- まず Redis に直接つなぎにいき、届かなければ api を通します。どちらで実行したかを 1 行出します。Redis を待つ秒数は `KAZAMAP_REDIS_PROBE_SEC`（既定 3 秒）
- `--api-url`・`--api-key` でも渡せますが、キーがシェルの履歴に残ります
- URL は https にしてください（http だとキーが平文で流れます）
- このキーでキューを消す・全員をログアウトさせることができます。終わったら失効してください

## 6. パスワード・最初の管理者

| やりたいこと | コマンド | 詳しくは |
|---|---|---|
| サーバ管理用アカウントのパスワードを作り直す | `kazamap local-admin reset-password` | [ログインできなくなったとき](auth-recovery.md) §3 |
| パスワードのログインの人に再設定のリンクを出す | `kazamap user reset-password <メールアドレス>` | [ログインできなくなったとき](auth-recovery.md) §4 |
| 最初の管理者の登録のリンクを出し直す | `kazamap first-admin reissue` | [最初のセットアップ](first-setup.md) §6.2 |

## 7. バージョンを上げる

```bash
docker compose exec api kazamap migrate --su-user <管理ユーザ>
```

`node migrate.js` と同じものです。DB 管理ユーザとアプリ用ユーザを分けた構成で使います（[既存の PostgreSQL に kazamap を入れる](existing-db.md) §5.1）。

## 8. kazamap を消す（同梱の構成だけ）

同梱のデータベース・Redis で動かしている kazamap を、まるごと消します。消したものは戻せません。要るものは先にバックアップを取ってください（[バックアップと復元](backup.md)）。

既存のデータベース（自分で用意したもの）では動きません（何も変えずに止まります）。

消すのは 2 段です。

1. api のコンテナの中で `kazamap balus` を実行します

   ```bash
   docker compose exec api kazamap balus
   ```

   消すもの（kazamap のスキーマごとのテーブルの数・Redis・設定のファイル・2 段目で消えるボリューム・残る出力先）を出してから、kazamap のシステムスキーマの名前を打つよう聞きます。名前を打つと、api のキューを止め、kazamap のスキーマ（api・タイル・タイルのキャッシュ）・Redis・api の設定を消します。スクリプトから実行するときは `--confirm <システムスキーマの名前>` を付けます

2. ホストで、ボリュームごと止めます

   ```bash
   docker compose down -v
   ```

   取り込んだデータ（同梱のデータベースのボリューム）・ラスタ・tile-server の設定も、ここで消えます

- 1 段目だけで起こし直すと初回セットアップに戻りますが、データベースのロール・ほかのスキーマのデータ・tile-server の設定・ボリュームは残ります。まっさらにするなら 2 段目まで実行してください。1 段目だけで起こし直すときは、セットアップで同梱のデータベースの DB 管理ユーザのパスワードに、最初のセットアップで控えたもの（[最初のセットアップ](first-setup.md) §5.1）を入れてください（初期の値のままではつながりません）
- kazamap のテーブルの上に自分で作ったビューなどがあれば、一緒に消えます
- 外の出力先（S3・ディレクトリ）に出したタイル・PMTiles は消しません。要らなければ出力先の側で消してください
- データベースの接続ユーザが superuser でない構成では、`--su-user <管理ユーザ>` を付けます（パスワードはバージョンアップと同じく、その場で聞きます）
