# kazamap の前段に WAF を掛ける

> 対象：自分で運用する WAF（AWS WAF・CloudFront・自治体情報セキュリティクラウド・ModSecurity など）の後ろで kazamap を公開する人。セットアップ画面の WAF の問いに「kazamap では WAF を掛けない（前段で掛ける）」と答える人（この問いはまだセットアップ画面に無い）。
> 英語版はコアの [`docs/guide/front-waf.md`](../../../../../docs/guide/front-waf.md)。**節の番号は英語版と揃えること**。
> **下の除外はセキュリティの判断なので、本番の前に人がレビューすること**

---

## 1. なぜ kazamap には除外が要るか

kazamap は **SQL を書かせる**（SQL のタブ・クエリのレイヤ・取り込みの transform SQL）うえに、**任意の文字列を編集させる**（テーブルの行・スタイル）。WAF の既定のルールは「リクエストに SQL がある」ことを攻撃と見なすので、既定のままだとこれらの機能が止まる：

- OWASP CRS：SQLi のルール（942xxx）のほか、XSS（941xxx）・LFI/RFI/RCE（930xxx〜932xxx）・本文の大きさ・許すメソッドと Content-Type
- AWS WAF のマネージドルール：`AWSManagedRulesSQLiRuleSet` と、`AWSManagedRulesCommonRuleSet` のうち本文の大きさ（`SizeRestrictions_BODY`。8 KB 超）と本文の XSS・LFI・RFI のルール

kazamap は SQL を WAF に「安全そうに見せる」ことはしない。SQL を書かせることが機能そのもののパスでは、代わりに kazamap 自身が守る：

1. **ログイン**：§3 のパスは `/tiles/` を除いてすべてログインが要る
2. **CSRF**：cookie のセッションでの書き込みは、同じオリジンからのものだけ通す（`Sec-Fetch-Site`、無ければ `Origin` と `Host` を比べる）
3. **SQL サンドボックス**：SQL は利用者の DB ロール（`pg_role`）で流れる。SQL のタブは statement timeout 付きで、`sql_access` で許した API のロールだけ。厳格モードでは利用者の SQL は `READ ONLY` のトランザクションで流れる。簡易モードの SQL のタブは、admin と admin が許した人（`sql_write_access`）だけ書き込める。届く範囲は、そのロールに `GRANT` したものそのもの

なので目安は：**本文・クエリ文字列のルールを緩めるのは §3 のパスだけにし、それ以外（ログイン・セットアップ・ユーザ管理・静的ファイル）はルールをすべて掛けたままにする。**

---

## 2. WAF をどこの前に置くか

```
 利用者 ──▶ [WAF / CDN / LB] ──▶ webui（nginx。コンテナの中は 80、ホストは WEBUI_PORT）
                                    ├─ /            静的ファイル（SPA）
                                    ├─ /api/…   ──▶ api（/api を剥がす）
                                    ├─ /tiles/… ──▶ tile-server
                                    ├─ /maps/…  ──▶ tile-server（地図の画像）
                                    ├─ /cogs/…  ──▶ tile-server
                                    └─ /pmtiles/… ──▶ tile-server
```

- **WAF の転送先は webui のポートだけにする**。kazamap の入口はここ 1 つで足りる（`webui/nginx.conf.template`）
- **api のポート（`API_PORT`。既定 3000）と tile-server のポート（`TILE_PORT`。既定 3030）を外に出さない**。そこへ直接送られたリクエストは WAF を通らない
  - どちらも既定でホストの `127.0.0.1` にだけ開く（`stack/.env` の `API_BIND_ADDRESS`・`TILE_BIND_ADDRESS`）。同じホストのリバースプロキシからはそこで届くが、転送先はそれでも webui のポートにする（`/api/`・`/tiles/`・`/maps/`・`/cogs/`・`/pmtiles/` を振り分けるのは webui）
  - 別のホストから api を直接呼ぶとき（API キーなど）だけ、プライベート IP（社内・VPC からだけ届く）か `0.0.0.0` にする。そこから入るリクエストは WAF を通らない
  - Docker が開けたポートは、多くの構成でホストのファイアウォール（ufw など）より先に通る。`0.0.0.0` に開けたポートは「ファイアウォールで閉じた」では足りないので、セキュリティグループや別のホストから確認する
  - 同梱の PostGIS（`BUILTIN_DB_PORT`。既定 5433）も既定でホストの `127.0.0.1` にだけ開く（`BUILTIN_DB_BIND_ADDRESS`。セットアップ前は初期のパスワードのまま）。ほかのホストから繋ぐ人がいるときだけ開ける。本番は自分の DB で（`existing-db`）
- tile-server の管理の API（`/layers` など）も外に出さない。webui が転送するのは `/tiles/`・`/maps/`・`/cogs/`・`/pmtiles/` だけ
  - `/maps/` は地図の画像と属性の API（`GET /maps/{id}/{z}/{x}/{y}.png`・`GET /maps/{id}/features`）の口だが、webui は `/maps/` の下を丸ごと転送し、tile-server の地図の管理（`PUT`・`DELETE /maps/{uid}`・`/maps/{uid}/info`・`seed`・`export`・`jobs`）も同じ下にある。既定の `TILE_SERVER_AUTH=key` ならキーが無いと 401 を返す。キー無し（`TILE_SERVER_AUTH=none`）で動かすなら、WAF で `/maps/` は `GET`・`HEAD`・`OPTIONS` だけを通す（できれば `.png`・`.webp`・`/features` で終わるパスだけ）
- **`Host`・`Origin`・`Sec-Fetch-Site` のヘッダは変えずに転送する**。CSRF の確認（§1）がこれらを比べる。`Host` をオリジンの名前に書き換える CDN（CloudFront の既定）だと、`Sec-Fetch-Site` を送らないブラウザからの書き込みが 403 になる。CloudFront では、ビューアのヘッダをすべて転送するオリジンリクエストポリシー（`AllViewer` など）にし、`/api/` はキャッシュさせない

---

## 3. SQL・任意の文字列を運ぶパス

パスは WAF から見たもの（`/api` 付き）。

| パス（前方一致） | メソッド | リクエストの中身 | 誤検知するルール |
|---|---|---|---|
| `/api/queries/` | POST | `run`・`layer`：利用者が書いた SQL | SQLi・大きさ |
| `/api/layers` | POST・PUT | クエリのレイヤの SQL・スタイルの JSON・絞り込み | SQLi・XSS・大きさ |
| `/api/maps` | POST・PUT | マップの中身（レイヤ・表示範囲） | 大きさ |
| `/api/imports` | POST・PATCH・HEAD・DELETE | 取り込みの Plan（1 MB までの JSON。transform SQL・コード表を含む）／tus で送るファイルそのもの（`PATCH /api/imports/uploads/:id`。50 MB ずつ。`Content-Type: application/offset+octet-stream`）／取りに行く URL（`inspect`・`sample`）／ジオコーディングする住所 | SQLi・XSS・LFI/RFI・大きさ・Content-Type |
| `/api/tables/` | POST・PUT | `:uid/rows`：編集したセルの値（任意の文字列・1 万頂点までの形。8 MB まで）／`:uid/layer`：絞り込みの値／`:uid/geometry` | SQLi・XSS・大きさ |
| `/api/tables/` | GET | `:uid/rows` の `?filter=`（グリッドの絞り込みの JSON。値は任意の文字列） | クエリ引数の SQLi・クエリ文字列の大きさ |
| `/tiles/` | GET | パラメータを取るレイヤのクエリ引数（値として渡し、SQL に埋め込まない） | クエリ引数の SQLi |

それ以外（`/api/auth/*`（ログイン）・`/api/setup*`・`/api/users`・`/api/user`・`/api/system`・`/api/scenarios`・`/api/rasters`・`/maps/`・`/cogs/`・`/pmtiles/`・静的ファイル）は**ルールをすべて掛けたまま**にする。

注意：

- 引用符を含むパスワードは `/api/auth/signin` で SQLi のルールに当たることがある。そのためにここを緩めない。利用者に別のパスワードにしてもらうか、WAF のログを見てその件だけ許す
- `/api/setup` は DB のパスワードと設定を運ぶ。**セットアップを終えてから外に公開する**（セットアップの間は自分の IP にだけ開く）。セットアップの後は admin だけが使える
- `GET /api/tables/:uid/rows/:pk` は行のキー（キーの値の JSON を URL エンコードしたもの）をパスに入れる。SQL やパスに見えるキーの値（`'`・`../`）は `_URIPATH` のルールに当たりうる。雛形では緩めていない。キーが任意の文字列なら WAF のログを見る（§7）
- メソッド：kazamap は GET・POST・PUT・DELETE と、アップロードで HEAD・PATCH を使う。PUT・PATCH・DELETE を全体で止めない

---

## 4. AWS WAF の雛形

### 4.1 組み立て方

AWS のマネージドルールグループは、ルールごとに「このパスを除く」と絞れないので、雛形は**ラベル**を使う（一部の URI でルールを外すための、AWS の文書にあるやり方）：

1. マネージドルールグループを追加し、**誤検知するルールだけ**（§3）を **Count** にする。Count にしたルールも、リクエストにラベルは付ける
2. その後ろに、それらのラベルが付いたリクエストを**止める**独自のルールを置く。ただし**パスが §3 のどれかで始まるときは除く**

これで、ほかのパスは既定と同じように止まり、§3 のパスで外れるのはそのルールだけになる（グループのほかのルール（Log4j・既知の悪い入力・IP の評判など）はどこでも止める）。

本文を調べる上限は **ALB では 8 KB**（固定）、**CloudFront では既定 16 KB**（64 KB まで上げられる。追加の料金）。本文のルールはそこまでしか見ず、超えた分は残りの評価へ進め（「Continue」）、`SizeRestrictions_BODY` がそれに当たる。大きさのルールも除外に入れているのはそのため。

### 4.2 ルール

web ACL の `Rules` にこのまま使う（`aws wafv2 create-web-acl … --rules file://kazamap-waf-rules.json --cli-binary-format raw-in-base64-out`。この指定が無いと、AWS CLI v2 は `SearchString` を base64 として読み、`Invalid base64` で失敗する）。何も作らずに確認するなら `aws wafv2 check-capacity --scope REGIONAL --rules file://kazamap-waf-rules.json --cli-binary-format raw-in-base64-out`（CloudFront は `--scope CLOUDFRONT --region us-east-1`）。雛形は 1,172 WCU（`check-capacity` で REGIONAL・CLOUDFRONT とも確認）で、web ACL が追加の料金なしで使える 1,500 WCU に収まる。マネージドルールグループをさらに追加すると超えうる。メトリクスの名前は好みで変えてよい。優先度（Priority）は大事で、独自のルールはマネージドルールグループの**後ろ**に置く（ラベルは後のルールからしか見えない）。

```json
[
  {
    "Name": "aws-ip-reputation",
    "Priority": 0,
    "Statement": { "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesAmazonIpReputationList" } },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-ip-reputation" }
  },
  {
    "Name": "aws-common",
    "Priority": 1,
    "Statement": {
      "ManagedRuleGroupStatement": {
        "VendorName": "AWS",
        "Name": "AWSManagedRulesCommonRuleSet",
        "RuleActionOverrides": [
          { "Name": "SizeRestrictions_BODY", "ActionToUse": { "Count": {} } },
          { "Name": "SizeRestrictions_QUERYSTRING", "ActionToUse": { "Count": {} } },
          { "Name": "CrossSiteScripting_BODY", "ActionToUse": { "Count": {} } },
          { "Name": "GenericLFI_BODY", "ActionToUse": { "Count": {} } },
          { "Name": "GenericRFI_BODY", "ActionToUse": { "Count": {} } }
        ]
      }
    },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-common" }
  },
  {
    "Name": "aws-known-bad-inputs",
    "Priority": 2,
    "Statement": { "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesKnownBadInputsRuleSet" } },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-known-bad-inputs" }
  },
  {
    "Name": "aws-sqli",
    "Priority": 3,
    "Statement": {
      "ManagedRuleGroupStatement": {
        "VendorName": "AWS",
        "Name": "AWSManagedRulesSQLiRuleSet",
        "RuleActionOverrides": [
          { "Name": "SQLi_BODY", "ActionToUse": { "Count": {} } },
          { "Name": "SQLiExtendedPatterns_BODY", "ActionToUse": { "Count": {} } },
          { "Name": "SQLi_QUERYARGUMENTS", "ActionToUse": { "Count": {} } },
          { "Name": "SQLiExtendedPatterns_QUERYARGUMENTS", "ActionToUse": { "Count": {} } }
        ]
      }
    },
    "OverrideAction": { "None": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "aws-sqli" }
  },
  {
    "Name": "kazamap-body-rules-outside-content-paths",
    "Priority": 10,
    "Statement": {
      "AndStatement": {
        "Statements": [
          {
            "OrStatement": {
              "Statements": [
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:core-rule-set:SizeRestrictions_Body" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:core-rule-set:CrossSiteScripting_Body" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:core-rule-set:GenericLFI_Body" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:core-rule-set:GenericRFI_Body" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:sql-database:SQLi_Body" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:sql-database:SQLiExtendedPatterns_Body" } }
              ]
            }
          },
          {
            "NotStatement": {
              "Statement": {
                "OrStatement": {
                  "Statements": [
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/queries/", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } },
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/layers", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } },
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/maps", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } },
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/imports", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } },
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/tables/", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } }
                  ]
                }
              }
            }
          }
        ]
      }
    },
    "Action": { "Block": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "kazamap-body-rules" }
  },
  {
    "Name": "kazamap-query-rules-outside-filter-paths",
    "Priority": 11,
    "Statement": {
      "AndStatement": {
        "Statements": [
          {
            "OrStatement": {
              "Statements": [
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:core-rule-set:SizeRestrictions_QueryString" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:sql-database:SQLi_QueryArguments" } },
                { "LabelMatchStatement": { "Scope": "LABEL", "Key": "awswaf:managed:aws:sql-database:SQLiExtendedPatterns_QueryArguments" } }
              ]
            }
          },
          {
            "NotStatement": {
              "Statement": {
                "OrStatement": {
                  "Statements": [
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/tables/", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } },
                    { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/tiles/", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } }
                  ]
                }
              }
            }
          }
        ]
      }
    },
    "Action": { "Block": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "kazamap-query-rules" }
  },
  {
    "Name": "kazamap-login-rate",
    "Priority": 20,
    "Statement": {
      "RateBasedStatement": {
        "Limit": 100,
        "EvaluationWindowSec": 300,
        "AggregateKeyType": "IP",
        "ScopeDownStatement": { "ByteMatchStatement": { "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH", "SearchString": "/api/auth/", "TextTransformations": [{ "Priority": 0, "Type": "URL_DECODE" }, { "Priority": 1, "Type": "NORMALIZE_PATH" }] } }
      }
    },
    "Action": { "Block": {} },
    "VisibilityConfig": { "SampledRequestsEnabled": true, "CloudWatchMetricsEnabled": true, "MetricName": "kazamap-login-rate" }
  }
]
```

- `UriPath` は `URL_DECODE` と `NORMALIZE_PATH` を掛けてから比べる（webui の nginx から見えるパスと同じにする）。nginx はパスをデコードし、`..` と `//` を解決してから振り分けるので、生の前方一致で比べると `/api/queries/../auth/signin`（`%2e%2e` でも）が除外を受けたまま `/api/auth/signin` に届く。ログインの回数のルールも同じ理由で同じ変換にしている。`LOWERCASE` は追加しない（nginx は大文字と小文字を区別して振り分け、kazamap のパスは小文字。api も区別するので `/api/AUTH/signin` は 404 になる）
- Count にするルールとラベルの名前は、AWS の一覧（`aws wafv2 describe-managed-rule-group`）と照らしてある。`SQLiExtendedPatterns_BODY` は `AWSManagedRulesSQLiRuleSet` の既定のバージョン（1.3）には無く、2.0 以降にある。雛形はどちらのバージョンでも使えるように入れてある（無いバージョンでは何もしない）。バージョンを上げたときは、追加されたルールの名前を同じコマンドで見る
- 本文のルールを持つほかのグループ（`AWSManagedRulesLinuxRuleSet`・`AWSManagedRulesUnixRuleSet` など）を追加するときは、その `_BODY` のルールも同じ扱いにする（グループで Count・ラベルを 1 つ目の独自のルールに追加する）
- 雛形からわざと外したもの：Admin protection のグループ（kazamap の管理画面は SPA のルートで、admin の判定は API がサーバで行う）

### 4.3 回数の制限

- **ログイン**（上の `kazamap-login-rate`）：kazamap はログインの失敗を**アカウントごと**に数える（15 分で 10 回）ので、第三者が本人を締め出せる。**IP ごと**に数えるのは WAF の仕事。1 つの IP から 5 分で 100 回を出発点にする。`/api/auth/` は `me` や OIDC のコールバックも配信するので、ログを見ずにこれより大きく下げない
- **タイル**：kazamap は `/tiles/`（と `/maps/` の地図の画像）を絞らない。キャッシュに無いタイルは頼まれるたびに DB で作り、画像のタイルはさらに描く。地図を公開するなら、`/tiles/`・`/maps/` に絞った回数のルールを追加し、前に CDN のキャッシュを置く（タイルの URL には `?v=` が付いていて、キャッシュしてよい）。地図の 1 画面で数十〜数百枚を読み、動かせばさらに読むので、数を決める前に測り、最初は Count で始める

### 4.4 当てはめ方

1. まず **すべてのルールを Count にして**web ACL を作り（または検証用の環境に付け）、しばらく普段どおりに kazamap を使う
2. WAF のログ・サンプルのリクエストで、止まるはずだった kazamap のリクエストを探す（`terminatingRuleId` かラベル）。確認する操作の例：
   - SQL のタブで `UNION`・`--`・`'…'` を含む SQL を実行し、レイヤとして保存する
   - テーブルの行を `<b>x</b>` や `../a` のような文字列で編集し、頂点の多い多角形を保存する
   - 数百 MB のファイル（tus のアップロード）と、transform SQL のある取り込みを実行する
   - テーブルのグリッドを、引用符を含む値で絞り込む
3. 正当なものが出てこなくなったら、ルールを本来の動き（雛形の `Action`・`None` の上書き）に戻す

---

## 5. ほかの WAF（ModSecurity＋OWASP CRS・アプライアンスなど）

§3 を手元の WAF の言葉に置き換える：

| 気にすること | やること | CRS 4 |
|---|---|---|
| §3 のパスの本文の SQL・任意の文字列 | それらのパスだけで注入系のルールを外す | パスが §3 で始まるときに `ctl:ruleRemoveByTag` で `attack-sqli`（942xxx）・`attack-xss`（941xxx）・`attack-lfi`・`attack-rfi`・`attack-rce`（930xxx〜932xxx） |
| `/api/tables/`・`/tiles/` のクエリ文字列の絞り込み | 同じことをクエリ引数だけに | それらのパスで `ctl:ruleRemoveTargetByTag=attack-sqli;ARGS_GET` |
| 本文の大きさ | `/api/imports`（アップロード）は大きく、`/api/tables/` は 8 MB、ほかは 1 MB で足りる | `SecRequestBodyLimit`・`SecRequestBodyNoFilesLimit`、または `PATCH /api/imports/uploads/` だけ本文を見ない |
| メソッド | GET・HEAD・POST・PUT・PATCH・DELETE を許す | `tx.allowed_methods`（CRS の既定は `GET HEAD POST OPTIONS` だけ。ルール 911100） |
| Content-Type | `application/json`・`multipart/form-data`・`application/offset+octet-stream`（tus）を許す | `tx.allowed_request_content_type`（ルール 920420） |
| ログインの回数 | `/api/auth/` を IP ごとに | WAF の回数制限で（CRS はやらない） |

ModSecurity v3＋CRS 4 の例（CRS のルールを読み込む**前**に置く。`REQUEST-900-EXCLUSION-RULES-BEFORE-CRS.conf` など。タグは手元の CRS のバージョンで確認する）：

```apache
# kazamap：中身のパスの SQL・任意の文字列（front-waf §3）
SecRule REQUEST_FILENAME "@rx ^/api/(queries/|layers|maps|imports|tables/)" \
    "id:10001,phase:1,pass,nolog,t:none,t:urlDecodeUni,t:normalizePath,\
    ctl:ruleRemoveByTag=attack-sqli,\
    ctl:ruleRemoveByTag=attack-xss,\
    ctl:ruleRemoveByTag=attack-lfi,\
    ctl:ruleRemoveByTag=attack-rfi,\
    ctl:ruleRemoveByTag=attack-rce"

# kazamap：クエリ文字列のグリッドの絞り込みとタイルのパラメータ
SecRule REQUEST_FILENAME "@rx ^/(api/tables/|tiles/)" \
    "id:10002,phase:1,pass,nolog,t:none,t:urlDecodeUni,t:normalizePath,\
    ctl:ruleRemoveTargetByTag=attack-sqli;ARGS_GET"

# kazamap：tus のアップロード（ファイルそのもの。大きさは kazamap が見る）
SecRule REQUEST_FILENAME "@beginsWith /api/imports/uploads" \
    "id:10003,phase:1,pass,nolog,t:none,t:urlDecodeUni,t:normalizePath,chain"
    SecRule REQUEST_METHOD "@streq PATCH" "ctl:requestBodyAccess=Off"

# kazamap：メソッドと Content-Type
SecAction "id:10004,phase:1,pass,nolog,\
    setvar:'tx.allowed_methods=GET HEAD POST PUT PATCH DELETE OPTIONS',\
    setvar:'tx.allowed_request_content_type=|application/x-www-form-urlencoded| |multipart/form-data| |application/json| |application/offset+octet-stream|'"
```

paranoia level を上げる（2〜3）と、同じタグのルールが増え、任意の文字列での誤検知も増える。上のパスで絞った除外はそれらにも効く。セットアップ画面に予定している WAF の低・中・高は、paranoia level 1・2・3 にコピーする想定。

---

## 6. 送り元の IP と前段の段数

- webui の nginx は `X-Forwarded-For` に追加し（`$proxy_add_x_forwarded_for`）、`X-Real-IP` には nginx から見えた相手を入れる。前に WAF・LB があれば、それは LB で、利用者ではない
- **api はいま、送り元の IP で何も判断していない**（`trust proxy` を持たない。ログインの制限はアカウントで数える）。IP が要るのはログだけ
- 前段の段数（CDN → LB → webui など）が分かれば、本当の送り元は `X-Forwarded-For` の右からその数だけ戻ったところ。ログにはそこ（または WAF のログ）を使い、`X-Real-IP` を使わない。kazamap が IP で数えるようになったら、この段数を設定（`trusted_proxies`）で受け取る。それまでは、IP ごとの制限は WAF の仕事（§4.3）

---

## 7. 動かなくなったとき

| 見えること | ありそうな原因 | 直し方 |
|---|---|---|
| SQL のタブや「レイヤとして保存」が 403 で失敗する（kazamap の JSON ではなく WAF の HTML が返る） | `/api/queries/` に SQLi のルール | §4.2・§5 の除外が無いか、パスの頭が違う（kazamap の前にサブパスがある？） |
| 行やスタイルの保存が、大きいときだけ 403 になる | `SizeRestrictions_BODY`（8 KB 超） | 大きさのラベルを 1 つ目の独自のルールに入れる |
| ファイルのアップロードが 0 % や最初の塊で止まる | 本文の大きさ・PATCH・`application/offset+octet-stream` が止められている | §5 のメソッド・Content-Type。AWS なら大きさのラベル |
| テーブルのグリッドの絞り込みが、値によって 403 になる | クエリ引数の SQLi | 2 つ目の独自のルール（`/api/tables/`） |
| テーブルのグリッドの絞り込みが、`<b>`・`../a`・`http://…`・`x.bak` のような値で 403 になる | クエリ引数の XSS・LFI・RFI・拡張子のルール（`CrossSiteScripting_QUERYARGUMENTS`・`GenericLFI_QUERYARGUMENTS`・`GenericRFI_QUERYARGUMENTS`・`RestrictedExtensions_QUERYARGUMENTS`。CRS では `ARGS_GET` への 941xxx・930xxx・931xxx）。雛形はこれらを緩めていない | そういう値が要るデータなら、WAF のログを見て、当たったルールだけを `/api/tables/` だけで緩める（そのラベルを 2 つ目の独自のルールに追加する。CRS は `ctl:ruleRemoveTargetByTag=…;ARGS_GET`） |
| 正しいパスワードでも 15 分ログインできない利用者がいる | 誰かが 1 つのアカウントにパスワードを試し続けている | `/api/auth/` に IP ごとの回数制限（§4.3）。すぐ入れたいときは app の Redis の `signin_attempts:*` を消す |
| WAF に通信がまったく見えないのに kazamap に届く | api・tile-server のポートへ直接届いている | §2：`API_PORT`・`TILE_PORT` を閉じる |
