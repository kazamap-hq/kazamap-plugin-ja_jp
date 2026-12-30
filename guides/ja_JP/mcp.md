# AI のクライアント（MCP）から kazamap を使う

> 対象：Claude・ChatGPT・Claude Code などの MCP のクライアントから自分のデータを扱いたい kazamap の利用者と、それを設定する管理者。
> 英語版はコアの [`docs/guide/mcp.md`](../../../../../docs/guide/mcp.md)。**節の番号は英語版と揃えること**。

---

## 1. これは何か

kazamap には、**`https://<kazamap のアドレス>/api/mcp`** にリモートの MCP サーバがある。kazamap の画面の中の会話と**同じツール**（テーブルの一覧・テーブルの詳細・行を読む・SELECT・小さな編集・下書き）を AI に渡し、本人として kazamap の API を呼ぶ。

つなぎ方は 2 つあり、どちらでもツールは同じ：

| つなぎ方 | 向いているもの | 要るもの |
|---|---|---|
| **URL とログイン**（§2） | コネクタやリモートのサーバを URL で追加できるクライアント：Claude（claude.ai・Claude Desktop・モバイル）・ChatGPT・Claude Code・Codex・Gemini CLI・VS Code・Cursor・MCP Inspector | URL だけ。kazamap にログインし、クライアントに許すことを選ぶ |
| **API キー**（§3） | ログインの無いスクリプトやクライアント。手元のプログラムを起動することしかできないクライアント（`claude_desktop_config.json` のファイル）も | マイページで作った API キー（`kz_…`） |

どちらでも：

- AI ができるのは、許したこと（ロールと、書き込みを許すか）だけ。ほかの入口も、AI のクライアント用の特別な権限も無い
- 重い変更（取り込み・定期実行・書き込みの SQL）は AI には実行させない。AI は**下書き**を置いて URL を返すので、本人が kazamap で開いて確認し、自分で実行する

---

## 2. URL でつなぐ

### 2.1 URL

kazamap で **マイページ → つながっている AI**。クライアントに渡す URL がコピーのボタンと一緒に出る。`https://<kazamap のアドレス>/api/mcp` の形。

- Claude（claude.ai・Claude Desktop・モバイル）と ChatGPT は、自分のパソコンからではなく、**各社のサーバから**接続する。kazamap がインターネットに https で出ているときだけ届く。Claude Code・Codex・Gemini CLI・VS Code・Cursor・MCP Inspector は自分のパソコンから接続するので、社内のネットワークの kazamap にもつながる
- マイページに **つながっている AI** が無いときは、管理者があなたのロールに AI のクライアントを許していない（§6）か、サーバ管理用のアカウント（`local-admin`）でログインしている（AI のクライアントはつなげない）

### 2.2 クライアントに kazamap を追加する

| クライアント | 追加の仕方 |
|---|---|
| Claude（claude.ai・Claude Desktop） | 設定 → コネクタ → カスタムコネクタを追加 で URL を貼る |
| ChatGPT | アプリ・プラグインの一覧がある設定で、URL を入れてカスタムの MCP サーバを追加する |
| Claude Code | `claude mcp add --transport http kazamap https://kazamap.example.jp/api/mcp` の後、Claude Code の `/mcp` で kazamap を選んでログインする |
| Codex・Gemini CLI・VS Code・Cursor・MCP Inspector | URL でリモート（Streamable HTTP）のサーバを追加する |

クライアントがブラウザで kazamap を開く。いつもどおりログインし（ログイン済みならそのまま）、同意の画面（§2.3）が出る。

### 2.3 同意の画面

同意の画面は、どのクライアントがつなごうとしているかを出し、何を許すかを聞く：

- **リダイレクト先。** クライアントへ戻るホスト（例：`claude.ai`・`chatgpt.com`。自分のパソコンのクライアントなら「この端末で動くアプリ」）を大きく出す。名前ではなく、このホストを信じること。クライアントはだれでも登録でき、名前はクライアントが名乗っているだけで kazamap は確認していない
- **ロール。** クライアントが使う DB のロール（使えるロールが 2 つ以上のときに選ぶ）。接続はこのロールのままで、ブラウザでロールを切り替えても変わらない
- **書き込み。** この接続で書き込みを許すか（既定は許さない。書き込みができる人にだけ出る）。後から変えられないので、変えるときは切断してつなぎ直す
- データの行き先：クライアントはこのロールで、求めた行の値を読み、その AI のプロバイダへ送る

［許可する］でブラウザがクライアントへ戻る。［やめる］はクライアントに「拒否した」と伝える。

［許可する］は、画面が前に出てから 0.5 秒たつまで押せない。わざとそうしている（別のページから不意にクリックさせる手口を防ぐため）。

### 2.4 接続を管理する

**マイページ → つながっている AI** に接続の一覧が出る：名前・リダイレクト先のホスト・ロール・書き込みを許したか・許した日時・最後に使った日時。

- ［切断］で 1 つの接続をすぐ切る。［すべて切断］は全部を切る。クライアントは同意からやり直す（§2.3）
- 接続は使っている間は続き、使わないまま 30 日たつと切れる（日数は管理者が変えられる。§6）
- パスワードを再設定・変更したときも、接続は切れる。管理者があなたを止めたときや、そのロールを使えるロールから外したときは、元に戻るまで接続が使えない

---

## 3. API キーでつなぐ

### 3.1 API キーを作る

kazamap で **マイページ → API キー → 発行**。ロールと、必要なら期限を選ぶ。キー（`kz_…`）は 1 回しか表示されないので、コピーしておく。

- `run_query` は、キーで SQL の書き込みを許したかに関わらず、いつも読み取りだけ
- 小さな編集（`edit_rows`・`update_table_meta` など）は、AI が自分のプレビューを確認すると実行される。kazamap はもう一度は聞かない（確認はクライアントのツールの承認）。AI に読ませるだけなら、読み取りしかできないロールでキーを作る。キーには期限を付ける
- 厳格モードでは、キーで書けるのは、作るときに「このキーで書き込みを許可」を選んだときだけ。選ばなければ、そのキーでの変更は kazamap がすべて受け付けず（`api_key_write_not_allowed`）、サーバは小さな編集のツールを AI に見せない。読むことと下書きは今までどおり。止めるのは kazamap なので、AI が同じキーで API を直接呼んでも書けない
- 使わなくなったら同じ画面でキーを失効させる。失効・期限切れのキーでは、クライアントがつながらない（401）

### 3.2 ヘッダを書けるクライアント

§2.1 の URL と、ヘッダ `Authorization: Bearer kz_…` をクライアントに渡す。Claude Code なら：

```bash
claude mcp add --transport http kazamap https://kazamap.example.jp/api/mcp --header "Authorization: Bearer kz_..."
```

### 3.3 手元のプログラムしか起動できないクライアント（橋）

クライアントによっては、自分のパソコンでプログラムを起動して stdio で話すことしかできない（例：Claude Desktop の `claude_desktop_config.json` のファイル）。そのために、kazamap には小さな橋 `kazamap-mcp` がある。クライアントからのメッセージを API キーを付けて `/api/mcp` に渡し、答えを返すだけ。ツールを自分では持たないので、kazamap にツールが増えても橋を更新しなくてよい。

橋はまだ npm には出していないので、リポジトリからビルドする：

```bash
cd mcp
npm install
npm run build
```

`mcp/dist/kazamap-mcp.js` の 1 ファイルができる（Node.js 20 以降）。どこに置いてもよく、ほかには何も要らない。

環境変数を読む：

| 変数 | 意味 |
|---|---|
| `KAZAMAP_URL` | ブラウザで開く kazamap の URL（例 `https://kazamap.example.jp`）。橋は `<KAZAMAP_URL>/api/mcp` につなぐ |
| `KAZAMAP_API_KEY` | 自分の API キー（`kz_…`） |
| `KAZAMAP_API_URL` | 任意。API が `<KAZAMAP_URL>/api` に無いときの API そのもの（開発の `http://localhost:3000` など）。橋は `<KAZAMAP_API_URL>/mcp` につなぐ |

API に平文の `http` で届く（`localhost` を除く）ときも橋は起動するが、キーとデータが暗号化されずに流れるという警告を出す。ほかのホストへの転送（リダイレクト）には従わない（キーをほかへ送らないため）。kazamap が転送を返すときは、API を直接返すアドレスを URL に書く。

`claude_desktop_config.json`（設定 → 開発者 → 構成を編集）に：

```json
{
  "mcpServers": {
    "kazamap": {
      "command": "node",
      "args": ["/path/to/kazamap-mcp.js"],
      "env": { "KAZAMAP_URL": "https://kazamap.example.jp", "KAZAMAP_API_KEY": "kz_..." }
    }
  }
}
```

保存したら Claude Desktop を再起動する。`node` が見つからないときは、`command` に `node` の絶対パスを書く（`which node` で分かる）。Claude Code で同じことをするなら `claude mcp add kazamap -e KAZAMAP_URL=https://kazamap.example.jp -e KAZAMAP_API_KEY=kz_... -- node /path/to/kazamap-mcp.js` だが、§2 か §3.2 なら手元のプログラムは要らない。

---

## 4. AI ができること

| 種類 | ツール | 動き方 |
|---|---|---|
| 読む | `list_tables`・`describe_table`・`get_rows`・`run_query`・`list_layers`・`get_layer`・`list_maps`・`get_map`・`list_rasters`・`list_imports`・`get_import`・`try_date_format`・`get_guide` など | 何も変えない |
| 小さく、元に戻せる変更 | `edit_rows`・`update_table_meta`・`rename_layer`・`cancel_import`・`refresh_table`・`scan_tables`・`save_query_layer`・`create_layer`・`update_layer_tags`・`duplicate_layer`・`delete_layer`・`create_map`・`update_map`・`delete_map` | 2 回呼ぶ。何も変えないプレビューの後、`confirm: true` とプレビューの `preview_token` を付けて本番。よいクライアントは呼ぶたびに本人に聞く |
| 下書き | `draft_sql`・`draft_import`・`draft_schedule_import`・`draft_create_table`・`draft_style`・`draft_share` | 下書きを置くだけで、`open_url` を返す。kazamap で（本人としてログインして）開くと下書きが出て、本人が実行する（スタイルの下書きはスタイルの編集で開き、本人が保存する。1 つの地図のスタイルはその地図を開き、本人が地図を保存する。共有の下書きは共有のダイアログで開き、本人が保存して、公開リンクのボタンも本人が押す。取り込みの下書きは取り込みの画面で開く：URL ならサンプルまで自動で取り（kazamap のサーバ経由）、ファイルなら本人が選び、宛先の段に下書きの設定が入った状態になって、本人が［取り込む］を押す） |

サーバは resource（`kazamap://tables`・`kazamap://tables/{uid}`・`kazamap://tables/{uid}/sample`・`kazamap://layers`・`kazamap://rasters`・`kazamap://import/targets`・`kazamap://import/plan-schema`・`kazamap://guides`）も出すので、対応するクライアントでは会話に添付できる。

`edit_rows` での編集は行の履歴に残り、kazamap で差し戻せる。`delete_layer`・`delete_map` で消したレイヤ・地図は kazamap では戻せないので、AI が先に本人に聞く。下書きは既定で 7 日残り（`ai.draft.ttl_days`）、開けるのは本人だけ。

---

## 5. 知っておくこと

- **行の値は AI のプロバイダに渡る。** `get_rows`・`run_query`・`sample` の resource は、DB の値を AI のクライアントに渡し、それを通してプロバイダに送る。ツールの説明では「頼まれていなければ先に本人に聞く」よう AI に伝えているが、kazamap 自身は止めない。本当に効くのはクライアントのツールの承認だけ
- **接続とキーは本人そのもの。** 持っている人は、本人が許したことができる。接続のトークンはクライアントが持つ。クライアントの設定に書いた API キーは、自分のパソコンの平文のファイル（`claude_desktop_config.json` など）に残る。漏れたら接続を切断するか、キーを失効させる
- **ロールは固定。** 接続は同意の画面で選んだロール、キーは作ったときのロールを使う。ブラウザでロールを切り替えても変わらない。管理者がそのロールを使えるロールから外すと、ロールが戻るまで（または別のロールでつなぎ直す・キーを作り直すまで）接続とキーは使えない
- **同意の画面ではホストを確認する。** いまクライアントに kazamap を追加したところでない、またはホストが使っているクライアントのものでないときは、［やめる］を押す

---

## 6. 管理者向け

### 6.1 つなげる人

**システム設定 → AI → AI のクライアントからの接続**（`app.yaml` の `ai.mcp_oauth`）：

| 設定 | 意味 |
|---|---|
| 使える人（`access`） | ログインした人（`user`。既定）・管理者だけ（`admin`）・使わない（`none`）。`none` は AI のクライアントのログインを閉じる：同意の画面は出ず、今ある接続も使えなくなる。API キーは別の設定（`api_key.access`。システム設定 → アプリ → API キー） |
| アクセストークンの有効期間（`access_token_ttl_sec`） | 既定は 3600（1 時間）。クライアントが自分で更新する |
| つながったままにする日数（`refresh_token_ttl_days`） | 既定は 30。最後に使ったときから数える |
| リダイレクト先（`redirect_uris`・`allow_loopback`） | 厳格モードだけ（下） |

サーバ管理用のアカウント（`local-admin`）は、API キーと同じく AI のクライアントをつなげない。監査のログには、同意・切断・認証の失敗が `[MCP_OAUTH_AUDIT]` で残る。接続を通した書き込みは、`[QUERIES_AUDIT]` などの監査のログに接続の `mcp_grant_uid` が付く。

### 6.2 リダイレクト先

クライアントは、同意の画面の後にブラウザが戻る先を送ってくる。kazamap はそれを完全一致で照合する。

- **簡易モード：** `https` のアドレスなら何でもよく、利用者のパソコンの中のアドレス（`localhost`・`127.0.0.1`。ポートは問わない）も受ける。ほかのスキーム（`cursor://` など）は外す
- **厳格モード：** 設定の一覧にあるものだけ。既定の一覧は `https://claude.ai/api/mcp/auth_callback`・`https://chatgpt.com/connector_platform_oauth_redirect`・`https://vscode.dev/redirect`・`https://www.cursor.com/agents/mcp/oauth/callback`。利用者のパソコンの中のアドレスは別のスイッチで許す（既定は許す）。使うクライアントに合わせて追加・削除する

### 6.3 ネットワーク

- Claude と ChatGPT は各社のサーバから接続する（§2.1）。そのためには kazamap がインターネットに https で出ていて、`/.well-known/oauth-authorization-server`・`/.well-known/oauth-protected-resource…`・`/api/oauth/…`・`/api/mcp` に届くこと。webui の nginx はこれらを振り分け済み。前に置くプロキシもこれらを通す
- **画面の URL を設定する**（システム設定 → アプリ → 画面の URL。`public_url`）。無いと kazamap は、クライアントに伝えるアドレス（`issuer`・リソースの URL）を要求の `Host` から組む。前段の CDN が `Host` をキーに入れずに `/.well-known/oauth-*` をキャッシュすると、別のホストの答えを返しうる。リソースの URL は、利用者がクライアントに入れる URL と完全一致している必要もある
- `/api/oauth/…` と `/api/mcp` はキャッシュしない。同意の画面（`/oauth/consent`）は枠（iframe）に入れさせない。nginx は `WEBUI_CSP_MODE` に関係なく `frame-ancestors 'none'` と `X-Frame-Options: DENY` を付けるので、プロキシでヘッダを書き換えるときも残す
