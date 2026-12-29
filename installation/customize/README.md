# 構成をカスタマイズする（quick-compose）

> 対象：起動する前にポートを変える・サービスを外す・調整する人。入口は [`../README.md`](../README.md)。
> 英語版はコアの [`installation/customize/README.md`](../../../../../installation/customize/README.md)。中身は英語版と揃えること。

[`quick-compose.html`](../../../../../installation/customize/quick-compose.html) は `file://` で動く 1 枚のページ（HP の `/start/compose/` も同じページ）。項目を選ぶと、`stack/` に置くファイルを 2 つ作る：

- **`.env`**：変えた項目だけを値として書く。既定のままの項目はコメントで既定を見せる（`# WEBUI_PORT=8080`）。バージョンを上げて既定が変わったら、新しい既定が効く
- **`docker-compose.override.yml`**：`stack/docker-compose.yaml` と違うところだけ。サービスを外す `profiles`、外の Redis を使うときの `tile` の `depends_on: !reset []`、本体の compose が渡していない変数（詳細設定・`KZ_ENV_*`・`KZ_CONFIG_KEY`）を追加する `environment`

秘密（`TILE_SERVER_API_KEY` など）はブラウザの中の `crypto.getRandomValues` で作る。ページはどこにも何も送らない。危ない選択（`0.0.0.0` で出す・`WEBUI_CSP_MODE=off`・短い API キー）には注意の印が付くが、止めはしない。

DB と Redis の接続先・ログイン（Firebase のビルドの設定を除く）・厳格モード・前段の WAF・設定の秘密の暗号化は、これらのファイルには**入らない**。起動した後のセットアップの画面で選ぶ。

## ページでは出せないこと

### 開発用の override と同居させる

Compose が自動で読む `docker-compose.override.yml` は 1 つだけ。開発用（`docker-compose.override.yml.example`）を既に使っているなら上書きしない。次のどちらかにする：

- 2 つの `services:` を手で 1 つの `docker-compose.override.yml` にまとめる
- 作ったものを別の名前で置き、全部のファイルを並べる（`-f` を付けると自動の override は読まれない）：

  ```bash
  docker compose -f docker-compose.yaml -f docker-compose.override.yml -f quick-compose.override.yml up -d --build
  ```

### 外したサービスを戻す

override は `profiles` でサービスを外すので、そのプロファイルを名指ししたときだけ起動する。

| 外したもの | 一度だけ起動する | ずっと戻す |
|---|---|---|
| 同梱の DB（`db`。BYO を選んだとき） | `docker compose --profile builtin-db up -d` | `db` の下の `profiles` の行を消す |
| ラスタタイルの描画のワーカー（`render`） | `docker compose --profile raster up -d` | `render` の下の `profiles` の行と、`.env` の `RENDER_URL=` を消す（空の `RENDER_URL` だと tile-server はラスタのタイルに 501 を返す） |
| 同梱の Valkey（`redis-tile`。外の Redis を選んだとき） | `docker compose --profile bundled-redis up -d` | `redis-tile` の下の `profiles` の行、`tile` の下の `depends_on: !reset []`、`.env` の `REDIS_URL` を消す |

その後 `docker compose up -d` をもう一度。`render` はイメージの消し方も含めて [ラスタタイルの描画のワーカー（`render`）を外す](../../stack/README.md#ラスタタイルの描画のワーカーrenderを外す) も見る。

### 後からパックを変える

パックはイメージに入る。`KAZAMAP_PLUGINS`・`KAZAMAP_PLUGINS_DIR` を変えたら `docker compose up -d --build`。`KAZAMAP_DEFAULT_REGIONS` は初めの値だけで、セットアップの後に使う地域は `app.yaml` の `regions`。

### 既存の DB を使う

「既存の DB（BYO）」を選んでも、同梱の DB を外すだけ。接続はセットアップの画面で入れる。[既存の PostgreSQL（RDS など）に入れる](../../guides/ja_JP/existing-db.md) を見る。

## 開発者向け

英語版の「For developers」（項目の追加方法・HP への写し方（AI 向け）・ずれの検査 `node installation/customize/check.mjs`）は開発者向けなので訳さない。
