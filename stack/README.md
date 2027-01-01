# kazamap ローカルスタック

> 英語版はコアの [`stack/README.md`](../../../../stack/README.md)。中身は英語版と揃えること（節の名前のアンカーは日本語のまま）。

## 前提：内蔵 DB 推奨（BYO DB はオプション）

`docker compose up` だけで内蔵 PostGIS（`db` サービス）ごと起動する。
DB / Redis / 認証などの接続情報は env では渡さない。起動後にブラウザでセットアップ
ウィザードを開き、そこで確定する（ビルトイン構成なら入力不要）。
ウィザード完了時に api が tile-server の `POST /setup` も呼ぶので、tile-server 側の初期化も同時に終わる。

```bash
docker compose up --build
# → http://localhost:8080 を開いてウィザードを完了する
```

`.env` は無くても動く。ポートなどを変えるときは、`.env.example` を `.env` にコピーして書き換える。
api と tile-server の間のキー（`TILE_SERVER_API_KEY`）は、最初の起動のときにボリューム `tile_api_key` に作る。`.env` に値があれば、いつもそちらを使う。

入口（ビルドまでの手順）は [`installation/README.md`](../installation/README.md)。ポート・BYO・render の有無・詳細設定を選んで `.env` と `docker-compose.override.yml` を作るなら、構成の組み立てページ [`installation/customize/quick-compose.html`](../../../../installation/customize/quick-compose.html)（HP の `/start/compose/` も同じ）。

---

## 言語・地域のパック

kazamap の本体は**世界向けで英語**。画面・手引き・全世界の公開データ（Natural Earth・geoBoundaries・WorldPop など）は、パック無しで動く。**パック**は、国・地域（公開データ・背景地図・地域のマスター・ジオコーダ）、言語（画面と手引きの訳・値の読み方・文字コード）、測地系（SRID）を追加する。1 つの国・地域のパックをまとめたものを**まとめのパック**と呼ぶ。

パックはそれぞれ別のリポジトリにある。このリポジトリの直下の `plugins/` に clone する（ディレクトリの名前はまとめのパックの id）と、ビルドのときにイメージに入る。

| 国・地域 | まとめのパック（ディレクトリ） | 中のパック | リポジトリ |
|---|---|---|---|
| 日本（日本語の画面と手引き） | `plugins/all_jp` | 地域 `jp`・言語 `ja_jp`・測地系 `jp_crs` | [kazamap-hq/kazamap-plugin-jp](https://github.com/kazamap-hq/kazamap-plugin-jp) |
| 米国 | `plugins/us_all` | 地域 `us`・言語 `en_us`・測地系 `us_crs` | [kazamap-hq/kazamap-plugin-us](https://github.com/kazamap-hq/kazamap-plugin-us) |

まとめのパックの中のパックは git の submodule なので、`--recurse-submodules` を付けて clone する。日本なら：

```bash
cd kazamap
git clone --recurse-submodules https://github.com/kazamap-hq/kazamap-plugin-jp plugins/all_jp
```

パックのディレクトリが空なら（`--recurse-submodules` を付けずに clone したとき）、まとめのパックのディレクトリで `git submodule update --init` を流す。あとで更新するときは、そこで `git pull --recurse-submodules` を流してビルドし直す。

`stack/.env` には：

```bash
# ビルドに入れるパック：空＝plugins/ にあるもの全部、none＝パック無し（本体だけ）、または id をカンマ区切り
KAZAMAP_PLUGINS=all_jp
# セットアップで初めに選ぶ国・地域（空ならブラウザの言語から当てる）。セットアップが選んだものを app.yaml（regions）に書く
KAZAMAP_DEFAULT_REGIONS=jp
```

と書いて、もう一度ビルドする（`docker compose up -d --build`）。画面の言語は、人ごとの選択とブラウザに従う。選べるのはビルドに入った言語のパック。

- 取り込みでは、まとめのパックの言語・測地系のパックの値の読み方・文字コード・測地系は、その地域をセットアップで選んでいるとき（`app.yaml` の `regions`）だけ出る。日本と米国を両方入れて米国だけを選べば、Shift_JIS や日本の平面直角座標系は出ない
- 公式の署名の無いパックは、`KAZAMAP_PLUGINS_UNSIGNED` で名指ししたときだけ入る
- `plugins/` にパックがあっても本体だけでビルドするなら `KAZAMAP_PLUGINS=none`
- 自分でパックを作る：[`docs/plugins/README.md`](../../../../docs/plugins/README.md) と [`plugin-api/README.md`](../../../../plugin-api/README.md)（日本語訳はこのパックの `docs/plugins/README.md`・`plugin-api/README.md`）

---

## 起動シナリオ

### 1. 標準（内蔵 DB・推奨）

```bash
docker compose up --build
```

起動サービス: **api / webui / db（内蔵 PostGIS）/ redis-app / tile / redis-tile / render**

- tile-server は `include:` で [../tile-server/docker-compose.yaml](../../../../tile-server/docker-compose.yaml) を取り込む。
- api / tile-server のイメージは `kazamap-shared`（`../shared`）を同梱するため、
  **リポジトリルートをビルドコンテキスト**にしている（`api/Dockerfile` / `tile-server/Dockerfile` 参照。
  ignore はルートの `.dockerignore`）。
- 永続化される named volume:

  | volume | 中身 |
  |---|---|
  | `config_store` | api の設定（`/var/lib/kazamap` の db/redis/app/auth.yaml） |
  | `tile_config_store` | tile-server の設定（`/var/lib/kazamap-tile` の db/redis.yaml） |
  | `key_store` | api の設定の秘密を暗号化する鍵（`/var/lib/kazamap-keys/config.key`。暗号化するときだけ作る） |
  | `tile_key_store` | tile-server の設定の秘密を暗号化する鍵（api の鍵とは別） |
  | `tile_pmtiles_store` | tile-server が作った PMTiles（`/app/pmtiles`。作った背景地図・レイヤの自動の書き出し） |
  | `db_store` | 内蔵 PostGIS のデータ |
  | `raster_store` | 取り込んだラスタの COG（`/var/lib/kazamap-raster`。api が書き、tile-server が配る） |
  | `import_reports` | 取り込みのレポート（`/var/lib/kazamap-import-reports`。照会できなかった住所の一覧など。利用者の住所を含むことがある） |
  | `font_store` | システム設定の「書体」で実行時に追加した書体（api が書き、webui が配る。なくしたら追加し直す） |
  | `ingest_temp` | 取り込みの一時ファイル（終わったら消す。バックアップは要らない） |

  **鍵の volume（`key_store`・`tile_key_store`）は、設定の volume とは別の場所にバックアップする**。
  設定の秘密を暗号化する構成（厳格モード・セットアップかシステム設定で暗号化をオン）では、
  鍵を失うと画面から入れた秘密（DB・Redis のパスワード・OIDC・メール・AI のキーなど）はすべて入れ直しになる。
  同じ所に置くと、設定のバックアップが漏れたときに鍵も一緒に漏れる。
  `docker compose down -v` は鍵の volume も消す。

  **鍵の入れ替え**：
  - api：システム設定の「設定の秘密」の「鍵を入れ替える」。新しい鍵で設定のファイルと `.bak` を書き直し、使われなくなった古い鍵のファイル（`config.key.<鍵の id>`）を消す。
    書けないファイルがあって古い鍵が残ったら、直してから「暗号化する」を押すと続きをする
  - tile-server：`docker compose exec tile kazamap-tile config rekey`（途中で止まったら `kazamap-tile config rekey --resume`）。動いている tile-server は再起動しなくてよい
  - 入れ替える前の設定のバックアップは古い鍵でしか読めない。押す前に鍵の volume を控え、入れ替えた後にもう一度バックアップする

---

### 2. 開発（ホットリロード）

```bash
cp docker-compose.override.yml.example docker-compose.override.yml
docker compose up --build
```

`docker-compose.override.yml` を置くと `docker compose up` が自動で読み込む（`-f` 不要）。

- api / tile / webui がソース bind mount + watch 起動になる（編集が即反映）。
  api / tile は `../shared` もマウントし、起動時に `npm ci` して `kazamap-shared` のリンクを張り直す。
- DB は標準どおり内蔵 `db` を利用。redis-app / redis-tile もローカルコンテナ（ホストにポート公開）。
- webui は nginx ではなく vite dev サーバ（HMR）で起動: http://localhost:5174
- 設定と DB をまっさらにしてウィザードからやり直す: `./clear_start.sh`

> **Compose v2.24+ 必須**（`!reset null` 構文のため）。

---

### 3. BYO DB（自前の DB に接続）

内蔵 DB を使わず外部エンドポイント（RDS 等）に向ける場合は、セットアップのウィザードで「今ある PostgreSQL / PostGIS を使いたい」を選び、そこで接続先を入れる（[既存の PostgreSQL（RDS など）に入れる](../guides/ja_JP/existing-db.md)）。内蔵 `db` サービスが不要なら override 側で外す（構成の組み立てページが `profiles` を書く）。

tile-server だけは `DATABASE_URL` を env で渡すと、起動時に db.yaml を生成して自己完結で初期化できる
（その場合 api からの `POST /setup` は 409 → 成功扱いになる）。

---

## アクセス先

| サービス | URL | 備考 |
|---|---|---|
| webui（標準） | http://localhost:8080 | nginx。`/api/`・`/tiles/` をプロキシ |
| webui（開発） | http://localhost:5174 | vite dev サーバ（HMR） |
| api | http://localhost:3000 | |
| tile-server | http://localhost:3030 | 管理系は `TILE_SERVER_API_KEY` の Bearer 認証。空なら自動で作ったキーを使う（`docker compose exec tile cat /var/lib/kazamap-tile-api-key/api.key`） |
| db（内蔵 PostGIS） | localhost:5433 | `BUILTIN_DB_PORT` で変更可。既定はホストの 127.0.0.1 だけ（`BUILTIN_DB_BIND_ADDRESS`） |
| redis-app | 開発のみ localhost:6380 | api 用（イメージは Valkey） |
| redis-tile | 開発のみ localhost:6381 | tile-server 専用（イメージは Valkey） |

---

## 内蔵 PostGIS のイメージ（`db`）

`imresamu/postgis:17-3.6-trixie`（Debian 13・PG 17・PostGIS 3.6・GEOS 3.13・PROJ 9.6）。レイヤの `simplify: "coverage"`（`ST_CoverageSimplify`）には GEOS 3.12 以上が要る。公式の `postgis/postgis` と imresamu の bookworm 版は Debian のパッケージの GEOS（3.9〜3.11）なので使えない。

## ラスタタイルの描画のワーカー（`render`）を外す

既定では、ラスタタイル（`.png`・`.webp`）を描くワーカー `render`（`render/`。Ubuntu 24.04・MapLibre Native）も一緒に起動する。イメージは 約 550 MB で、初回のビルドで MapLibre Native のコア 約 360 MB を取る。動かすと、重いレイヤの描画で 1 スレッド 300〜700 MB ほどのメモリを使う。

ラスタが要らない・容量を空けたいときは外せる（MVT のタイルはそのまま出る。ラスタの URL は 501 を返す）：

1. `.env` に `RENDER_URL=`（空）を書く（tile-server がワーカーを呼ばなくなる）
2. ワーカーを起動しない：`docker compose up -d --scale render=0`（compose の override で `render` に `profiles: ["raster"]` を付けても同じ。付けたときは `--profile raster` で起動したときだけ動く）
3. 作ったイメージを消す：`docker image rm kazamap-dev-render`（名前は `docker images | grep render` で確認）

同時に描く枚数は `RENDER_THREADS`（既定は CPU 数・最大 4）、メモリの上限の目安は `RENDER_MAX_RSS_MB`（超えたら renderer を作り直す。既定 0＝見ない）。

---

## tile-server の単体起動

tile-server は独立した compose を持つ。kazamap スタックなしで単体起動できる
（ビルドコンテキストはリポジトリルートなので、このリポジトリ内で実行すること）。

```bash
cd ../tile-server
cp .env.example .env   # DATABASE_URL を設定
docker compose up --build
```

`DATABASE_URL` を起動時に渡す場合は `docker-compose.yaml` の `DATABASE_URL:` 行のコメントを外す
（stack から include される場合に stack 側 `.env` の値を拾わないよう、既定ではコメントアウトしてある）。
渡さない場合は `POST /setup` で接続情報を渡して初期化する。
