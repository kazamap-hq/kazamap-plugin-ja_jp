# kazamap を入れる

> 対象：自分のサーバや PC（Linux のサーバ・Mac・Windows・クラウドの VM）で kazamap をビルドして起動する人。
> 英語版はコアの [`installation/README.md`](../../../../installation/README.md)。中身は英語版と揃えること。
> このページはビルドまでの入口。各サービスの事実は [`stack/README.md`](../stack/README.md) にあり、ここでは繰り返さずにリンクする。

## 要るもの

- Docker と **Compose v2.24 以上**（`docker compose version`）。作る `docker-compose.override.yml` が `!reset` を使うため
- Git
- メモリ：ラスタタイルの描画のワーカー（`render`）は 1 スレッド 300〜700 MB ほど使う。外せる（下）

## 手順

1. **コードを取ってくる**

   ```bash
   git clone https://github.com/kazamap-hq/kazamap.git
   cd kazamap/stack
   ```

2. **言語・地域のパック（任意）**：kazamap の本体は世界向け・英語で、パック無しで動く。日本語の画面と日本の公開データ・座標系・背景地図は、日本のパック（`plugins/all_jp`）を clone して追加する。表・clone のコマンド・`.env` の行は[言語・地域のパック](../stack/README.md#言語地域のパック)。パックはイメージに入り、`KAZAMAP_PLUGINS` で選ぶ（`none` なら本体だけ）。

3. **構成を組み立てる**：[`installation/customize/quick-compose.html`](../../../../installation/customize/quick-compose.html) をブラウザで開く（`file://` で動く。HP の `/start/compose/` も同じページ）。項目を選ぶと、`stack/` に置く `.env` と `docker-compose.override.yml`、環境ごとの手順が出る。入力はページの外に送らない。ページでは出せないこと（開発用の override との同居など）は [`customize/README.md`](customize/README.md)。

4. **確認して起動する**

   ```bash
   docker compose config -q      # ファイルが読めること
   docker compose up -d --build
   ```

5. **ブラウザで仕上げる**：`http://<host>:<WEBUI_PORT>`（既定 8080）を開いてセットアップの画面を終える。DB と Redis の接続先・ログイン・厳格モード・設定の秘密の暗号化は、`.env` でなくこの画面で選ぶ。

## 詳しいこと（`stack/README.md`）

- [言語・地域のパック](../stack/README.md#言語地域のパック)：どのパックがあるか・clone のしかた・`.env`
- [起動シナリオ](../stack/README.md#起動シナリオ)：標準（同梱の DB）・開発（ホットリロード）・BYO DB
- [ラスタタイルの描画のワーカー（`render`）を外す](../stack/README.md#ラスタタイルの描画のワーカーrenderを外す)
- [内蔵 PostGIS のイメージ（`db`）](../stack/README.md#内蔵-postgis-のイメージdb)
- volume と **鍵の volume（`key_store`・`tile_key_store`）のバックアップの置き場所**：[起動シナリオ](../stack/README.md#起動シナリオ)の「1. 標準」
- [アクセス先とポート](../stack/README.md#アクセス先)

## 手引き

- [既存の PostgreSQL（RDS など）に入れる](../guides/ja_JP/existing-db.md)
- [kazamap の画面の URL](../guides/ja_JP/public-url.md)
- [前段に WAF を置く](../guides/ja_JP/front-waf.md)
