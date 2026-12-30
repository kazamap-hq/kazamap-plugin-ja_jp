# kazamap の画面の URL

> 対象：kazamap をセットアップし運用する人。利用者が開く画面の URL を決める人と、変えたあとログインできなくなった人。
> 英語版はコアの [`docs/guide/public-url.md`](../../../../../docs/guide/public-url.md)。**節の番号は英語版と揃えること**。

---

## 1. 何に使うか

kazamap は、ブラウザの要求が無いところで使う絶対 URL を**画面の URL**（例：`https://map.example.org`）から作る：

- OIDC のコールバック URL（`{画面の URL}/api/auth/callback`）とログアウト後のリダイレクト先の既定。どちらも IdP への登録が要る
- メールのリンク（パスワードの設定・再設定、仮のパスワードのメール）
- 最初のサーバ管理用アカウントの資格情報のファイルに書くログインの入口と、`kazamap` コマンドが出す URL

画面と api はいつも同じ origin（api は `{画面の URL}/api`）。

## 2. どこで決めるか

セットアップの画面の「アプリ」の先頭で聞く。初期値はセットアップの画面を開いた URL。あとで変えるのは**システム設定 → アプリ → 画面の URL**。`app.yaml` の `public_url` に書かれ、保存後すぐに反映される。

- origin だけ：スキーム（`http`・`https`）・ホスト・ポート。パス・クエリ・フラグメントはエラーになる
- 値をちょうど `${KZ_ENV_PUBLIC_URL}` にすると、api のコンテナの環境変数 `KZ_ENV_PUBLIC_URL` から読む。ほかの `${…}` は書けない（この値は画面とメールに出るため）
- 空のときは api の環境変数 `API_BASE_URL`（compose では `APP_BASE_URL`）、それも無ければ `http://localhost:3000` を使う。環境変数はふつう要らない

## 3. 変えるとき

- いま開いている URL と違えば、画面が警告を出す。保存は止めない（前段のプロキシの都合で、管理者が別の URL で開いている構成があるため）
- **OIDC でログインしているなら、保存する前に新しいコールバック URL（とログアウト後のリダイレクト先）を IdP に登録する。** 確認画面に両方が出る。Cognito のときは、画面が組み立てたサインアウトの URL（`logout_url`）も組み立て直す
- 保存したときに IdP でログインの途中だった人も、そのままログインできる

## 4. ログインできなくなったとき

変えたあとログインできない（IdP が新しいコールバック URL を受け付けないなど）とき：

1. 開ける URL で `/admin/login` を開き、**サーバ管理用アカウント**でログインする。パスワードでログインし、URL は相対なので、画面の URL に左右されない。システム設定で画面の URL を直す
2. 画面そのものを開けないときは、設定のディレクトリ（既定は api のコンテナの `/var/lib/kazamap`）の `app.yaml` を直す。次の要求から読み直す：
   - `public_url:` の行を消す（`API_BASE_URL` に戻る）か、
   - `app.yaml.bak`（最後に保存する前の内容）を `app.yaml` にコピーする。同じ保存で変えたほかのアプリの設定も前に戻る

```bash
docker compose exec api sh -c 'sed -i "/^public_url:/d" /var/lib/kazamap/app.yaml'
```

```bash
docker compose exec api sh -c 'cp /var/lib/kazamap/app.yaml.bak /var/lib/kazamap/app.yaml'
```

## 5. 公開リンクのリンクプレビュー（OGP）

公開リンク（`/p/<token>`）をチャットや SNS に貼ると、名前とサムネイルの画像のカードが出る。画面は単一ページのアプリで `og:` のタグを自分では出せないので、**webui の nginx**（`webui/nginx.conf.template`）が、リンクプレビューの bot にだけ小さな HTML を返す：

- `/p/<token>` への要求のうち `User-Agent` が既知のプレビュー bot（Facebook・X／Twitter・Slack・Discord・LINE・WhatsApp・Telegram・Apple・LinkedIn・Mastodon・Misskey・Bluesky・Reddit など）に当たるものは、`/api/public/<token>/og` に書き換える。ほかの人には今までどおりの画面を返す
- この HTML に入るのは名前・サムネイルの URL・リンクそのもの・決まった説明文（「kazamap で共有された地図」「kazamap で共有されたレイヤ」。システムの既定の言語）だけ（所有者・SQL・データは入らない）。Slack は説明の無いページをカードにしない。開けないリンク（止めた・作り直した・公開リンクを許していない）は 404 を返すので、カードは出ない
- `og:url` と `og:image` は画面の URL（§2）から作る絶対 URL。画面の URL も `API_BASE_URL` も無いときは出さない。`og:image` と大きいカードは、サムネイルを撮ってあるときだけ
- 綴りの変わったトークンで来た bot には nginx が 404 を返す。カードが出ないだけ

**webui の nginx でない前段が `/p/*` を自分で返す構成**（例：S3＋CloudFront の静的サイトで api は別のパス）では、前段に同じ分岐を追加する：プレビュー bot の `User-Agent` なら `/p/<token>` を `{画面の URL}/api/public/<token>/og` へ転送する（CloudFront Function・Lambda@Edge・Cloudflare Worker・ロードバランサのルールなど）。追加しなくても人はリンクを開ける。出ないのはカードだけ。webui の前に WAF を置く構成（`front-waf.md`）は変更不要（bot の要求も nginx まで通る）。

確認は、bot として要求してタグを見る：

```bash
curl -s -A "Twitterbot/1.0" https://map.example.org/p/<token> | grep 'og:'
```
