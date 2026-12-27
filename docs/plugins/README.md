# 地域パックの作り方（手順書）

> 英語版はコアの [docs/plugins/README.md](../../../../../docs/plugins/README.md)。中身は英語版と揃えること。

この手順書は、kazamap の地域パックを作る手順を書いたものです。地域パックは、国・地域ごとの公開データ・SRID・コードなどを kazamap に追加する受け口です。
**人にも AI にも、このまま渡せる形**にしてあります。AI に頼むなら、次のように渡せば足ります：

```
kazamap の docs/plugins/README.md を読んで、ケニアの地域パックを作って（id は ke）
```

- 雛形：[`plugin-api/template/`](../../../../../plugin-api/template/)。`kazamap-plugin.json`・空の `RegionPack`・コントラクトテストの枠・CI・`CONTRIBUTING.md` が入っている
- 取り込みのシナリオだけを配るなら、地域パックでなく**取り込みのパック**（末尾の「取り込みのパック」。雛形は [`plugin-api/template_import/`](../../../../../plugin-api/template_import/)）
- 調査の表の雛形：[調査の雛形.md](調査の雛形.md)
- コントラクト（型）：[`plugin-api/index.ts`](../../../../../plugin-api/index.ts)。判定とコントラクトテストの説明：[`plugin-api/README.md`](../../../../../plugin-api/README.md)
- 見本：
  - 雛形 [`plugin-api/template/`](../../../../../plugin-api/template/)：いちばん小さな形。まずここから始める
  - 米国 `us_all`：まとめのパック（`kind: "bundle"`）。別のリポジトリ `kazamap-hq/kazamap-plugin-us` で、手元では `plugins/us_all/` に置く。中のパックを役割で 3 つに分けている：
    - 地域 `us`（`plugins/us_all/us/`）：公開データのシナリオ・参照データ・コードのキー・ジオコーダ・地域のマスター・ベースマップ・州の区分（SRID の `subdivisions`）
    - 言語 `en_us`（`plugins/us_all/en_us/`）：値の読み方（MM/DD/YYYY の `en_us.date_mdy`）・既定の文字コード（`windows-1252`）・日付の書式の候補
    - 測地系 `us_crs`（`plugins/us_all/us_crs/`）：State Plane などの SRID の表と .prj のヒント
  - 全世界の層 [`shared/plugin/global/`](../../../../../shared/plugin/global/)：データだけのパックの見本（Natural Earth）。**コアの中にあるので、型を `../types` から読んでいる**。ふつうのパックは型を `kazamap-plugin-api` から `import type` で読む
  - ほかのまとめのパックの例：日本 `all_jp`（`kazamap-hq/kazamap-plugin-jp`。地域 `jp`・言語 `ja_jp`・測地系 `jp_crs`）

## 用語

### パックのディレクトリ

| 場所 | 中身 |
|---|---|
| `kazamap-plugin.json` | **マニフェスト**。パックの id・バージョン・名前・範囲・ライセンス・メンテナを書く（§4） |
| `shared/` | パックの本体（定義とコード）。kazamap の api（サーバ）と webui（ブラウザ）の**両方**が、同じファイルをそのまま読み込む。名前の shared は「両方で共有する」の意味。だから node の API もブラウザの API も使えず、判定が書き方を厳しく絞る（§0「守ること」） |
| `test/` | コントラクトテストの見本（`contract.json`）と、その期待値（`contract.golden.json`）（§6） |
| `data/` | 大きなデータのファイル。地域のマスター（`masters/*.jsonl`）・書体の宣言（`fonts.json`）・ベースマップのスタイル（`styles/`）など |
| `tools/` | `data/` のファイルを作り直す、メンテナ向けの道具（`tools/masters/build.mts` など）。kazamap の中では動かず、メンテナの手元で動く。判定の届かない所で動くので、外の人のプルリクエストでは受け付けない |
| `guides/` | 手引きの訳（言語のパックだけ。§5.4） |
| `docs/` | 調査の表（`research.md`）など。kazamap は読まない |

### kazamap の側

| 用語 | 意味 |
|---|---|
| コア | kazamap 本体（api・webui・tile-server・shared）。パックを読み込む側 |
| コントラクト | コアとパックの間の約束（型と定数）。[`plugin-api/index.ts`](../../../../../plugin-api/index.ts)（npm の名前は `kazamap-plugin-api`）。パックが import してよいのは、この型だけ |
| 判定 | `plugin-api/check.ts`。パックが「守ること」を守っているかを機械で確認し、落ちたもの・人が見るべきものを出す |
| 許可リスト | 判定が通す書き方の一覧。リストに無い関数・構文・SQL は落ちる（禁止のリストではない） |
| 抜け道の候補 | 判定では落とさないが、人が見るべきコードの書き方（`a[k]`・組み立てる正規表現など）。判定が一覧に出す |
| コントラクトテスト | パックの定義に見本を通し、結果が期待値（golden）と同じかを見るテスト。回すのは `plugin-api/harness/run.ts`（**ハーネス**） |
| golden | 期待値のファイル。`--update` で今の出力を書き込む。golden は「今の出力」でしかないので、中身を人が読む |
| `gen.mjs`・`plugins.gen.ts` | `plugin-api/gen.mjs` が `plugins/` のパックを集め、コアが読み込む一覧 `shared/plugins.gen.ts` を作る（ビルドの前に回す）。パック無しでビルドするなら `KAZAMAP_PLUGINS=none` |
| `app.yaml` の `regions` | kazamap の設定で、使う国・地域のパックの id を並べる所。セットアップの画面の「使う国・地域」で選んだものが入る |

### パックの中身

| 用語 | 意味 |
|---|---|
| パックの種類 | 地域（`region`）・言語（`language`）・測地系（`crs`）・取り込み（`import`）・まとめ（`bundle`）。まとめは中のパックを並べるだけ（`us_all`） |
| シナリオ | 公開データ 1 つの取り方と取り込み方の定義（§5.1）。画面の公開データの一覧に 1 行で出る |
| 配布元 | シナリオをまとめる機関（`scenarioGroups`）。一覧の 1 段目 |
| 参照データ | 境界などのテーブルで、ほかのデータをコードで結ぶ先になるもの（§5.2） |
| コードのキー | 行政区域のコード・郵便番号などの値を、結べる形（鍵）に直す定義（§5.5）。JS 版と PG の式の 2 つを持つ |
| code_join | 表のコードの列を、参照データの境界に結んで地図に出す取り込み |
| 正規化 | 値の読み方（MM/DD/YYYY の日付を年月日に・桁区切りのカンマを外す など）。JS 版と DuckDB のマクロの 2 つを持つ |
| 格子 | メッシュコードなど、コードから四角い範囲を作る定義 |
| ジオコーダ | 住所から座標を引く定義 |
| 読み手 | その国・地域の独自の形式のファイルを読む定義 |
| 範囲 | シナリオの取り方を州・県などで分けるもの（`scopes`）。利用者が画面で選ぶ |
| SRID・測地系 | SRID は座標の系の番号（EPSG）。測地系はその土台になる地球の形と基準（NAD83・ETRS89 など） |
| ひな形（SQL） | 値の入る所に `{value}` を 1 回書いた SQL の式。コアが `{value}` に値の式を入れて使う |
| 地域のマスター | 州・郡・市区町村の名前・親・有効期間・範囲の表（`data/masters/`）。`tools/` が作る |
| ベースマップ・書体 | 背景の地図のタイルと、地図の文字の書体（fontstack は書体の組の名前） |
| 語の辞書 | 合計行・注記行・列名の言葉（`words`） |

### レビューの側

| 用語 | 意味 |
|---|---|
| 公式のパック | kazamap の Org にあり、レビューを通ったバージョンに署名が出るパック。それ以外は**コミュニティのパック** |
| メンテナ | `kazamap-plugin.json` の `maintainers` に書いた人。そのパックのプルリクエストをマージする |
| コアのレビュー役 | kazamap のコアの側でセキュリティを見る人。L2 以上の変更を見る |
| 段（L0〜L4） | 変更の危険度。L0 文書・テスト／L1 データ／L2 宣言の追加／L3 コード／L4 特権。段で見る人が決まる（§7・雛形の `CONTRIBUTING.md`） |
| 写し | 判定がパックを読み込んで作る、中身の一覧（スナップショット）。`--base` は前のバージョンと今のバージョンの写しを比べる |
| 署名 | 公式のレビューを通ったバージョンの中身に、kazamap が付ける印（`kazamap-plugin.sig`。公式のパックのリリースに添付する）。署名の無いパックは、管理者が `KAZAMAP_PLUGINS_UNSIGNED` で名指ししたときだけ入り、画面に「未審査」と出る（公式の鍵ができるまでは、すべて未審査のまま入る） |

## 0. 先に知っておくこと

### パックに入れるもの・入れないもの

| パックに入れる（国・地域ごとに違うデータの解釈） | パックに入れない |
|---|---|
| その国・地域の機関の公開データ（境界・統計の区域・地名など）の取得と取り込みの定義 | **全世界の層にあるもの**（Natural Earth の国・州・都市はコアの `global` が持つ。パックで重ねて定義しない） |
| SRID の表（地元の測地系・UTM のゾーン・国・地域の平面座標系）と、.prj の名前の読み方 | 画面の文言（`webui/src/locales/` が持つ。言語はパックにしない） |
| コードのキー（行政区域のコード・郵便番号）と、その結合先の参照データの種類 | webui の画面の部品（React。コアの部品がデータから描く） |
| ベースマップ・書体・語の辞書（合計行・注記行・列名）・既定の文字コード | PG の関数・トリガ・テーブルを作るもの（原則 1・2） |

- パックと locale の境目は **「データの解釈は地域、人への見せ方は locale」** です。日付の書き方のように両方にまたがるものは、値を読む規則をパックが、表示の書式を locale が持つ
- パックは**データだけで済ませる**のが基本です。シナリオ・参照データの種類・SRID の表・ベースマップ・語の辞書はデータで書ける。コードが要るのは、正規化・コードのキー・ジオコーダ・形式の読み手だけ。これらは SQL を伴うので、**人のレビューが必須**
- **最初のバージョンは小さく作る**：境界のシナリオ（と参照データ）＋SRID の表から始める。正規化・ジオコーダは、それが要る実データが出てから追加する

### 守ること（判定 `plugin-api/check.ts` が落とす）

- パックが import してよいのは、`import type … from "kazamap-plugin-api"`（型だけ）と、パックの中のファイルだけ。npm の依存・`package.json` の dependencies は持たない
- `shared/` のコードが使えるのは、**許可したグローバルと構文だけ**（`plugin-api/check_code.ts` の `GLOBALS`：`Math`・`JSON`・`Number`・`String`・`Object.keys` など・`Map`・`Set`・`RegExp`・`Date`・`TextDecoder`・型付き配列など）。node の API・`fetch`・`document`・タイマー・`eval`・`Function`・動的な `import()`・`import.meta`・`process` は使えない（同じコードが webui のブラウザでも動くため）
  - コードは決定的であること：`Math.random()`・`Date.now()`・引数の無い `new Date()` は使わない
  - グローバルは `Math.floor(x)`・`new Map()` の形で使う。別名にしたり書き換えたりしない（`[...].map(Number)`・`.filter(Boolean)` は可）
  - `constructor`・`__proto__`・`prototype` などのプロパティは使わない。`this` はクラスのメソッドの中でだけ使う。`declare`・`namespace`・タグ付きテンプレート（`String.raw` は可）は使わない
  - ファイルは `.ts` のモジュール（import か export がある）にする。識別子は ASCII だけにする。双方向の制御文字・幅の無い文字は置かない。`*.gen.ts` には const のリテラルだけを書く
  - `string` のキーで引く `a[k]`・式から組み立てる正規表現・ReDoS の恐れのある正規表現は、判定では落ちずに「人のレビュー」の一覧に出る。`Map` か `Object.hasOwn` で守る形に書けば、一覧から減る
- ID は `<パックの id>.` で始める（`ke.knbs.counties`）。対象はシナリオ・配布元・参照データの種類・コードのキー・正規化・格子・読み手・ジオコーダ・精度の段。ベースマップ・書体・SRID の測地系（`datums`）の id には付けない（`usgs_topo`・`nad83`）。DuckDB のマクロの名前は `kz_<パックの id>_` で始める
- SQL（正規化・格子のマクロ・コードのキーの PG の式）に書けるのは**式とマクロだけ**。`;`・コメント・文・`FROM` のテーブル・ファイルを読む関数は書けない
- 取得のホストは、マニフェストに静的に書く（`acquire.hosts`）。URL のテンプレートのホストの部分に `{…}` は書けない。許可はそのシナリオの取得（とリダイレクトの行き先）だけに効き、ほかのシナリオや URL 取り込みには広がらない。`storage.googleapis.com` のように多くの持ち主が使う共有のホスト（パス形式のバケットなど）は、ホストの判定ではどの持ち主のものも通るので、URL のテンプレートのパスで持ち主（バケット）を固定する。レビューではテンプレートのパスの先頭を見る
- パックには `LICENSE` を置く。公式のパックには `maintainers` が要る（`--official` で確認する）。コントラクトテストの見本（`test/contract.json`）と golden（`test/contract.golden.json`）を置く

### 調査のときにやってはいけないこと

- ログイン・アカウントの作成・API キーの取得・フォームの送信・利用規約への同意をしない。データにそれが要るなら、調査の表に「登録が要る」と書いて、そこで止める
- データの本体を落とさない。URL は HEAD で、zip の中身は Range で末尾の目録だけを、.prj・.cpg・.dbf は先頭など数 KB〜1 MB だけを読む。大きな取得は、先に人に確認する
- 確認していないことを、確認したように書かない。**「未確認」と書く**（AI はもっともらしく間違う：SRID の番号・検査数字・URL の形・ライセンスの名前）

## 1. 一次情報を読む

1. 国・地域の統計局・測量の機関・地図の機関・オープンデータのポータルを挙げる。その国・地域の機関が GIS のデータを出していなければ、HDX（OCHA）の COD-AB・geoBoundaries を見る（ライセンスはデータごとに違う）
2. 配布ページ・規約のページを `curl -sL` で読む。ダウンロードの URL は `curl -sIL` で、200 が返ることと `Content-Length` を確認する。リダイレクト先のホストも記録する（`acquire.hosts` に要る）
3. zip は目録を見る。`curl -sr -65536 <url>` で末尾を取って中央ディレクトリを読むか、`unzip -l` に渡せる大きさなら落とす。中のファイル名・フォルダ・`.prj`（測地系 → SRID）・`.cpg`（文字コード）・DBF の列名と型を記録する
4. ライセンスは**規約の本文**で確認する。ページの見出しの「Open Data」だけで決めない。出典の表示の文言・商用の可否・改変の可否・再配布の条件・国外での扱いを読む
5. バージョン（年・日付）と、バージョンが URL・ファイル名・列名のどこに入るかを記録する。パックは**最新のバージョンだけを持つ**（古いバージョンは持たない。バージョンを上げるときは定義を直す）
   - ポータル（udata の data.public.lu・CKAN など）では、リソースの直リンクに日付が入ってバージョンごとに変わり、**安定 URL**（`/datasets/r/<id>` など）が今のバージョンへリダイレクトすることが多い。パックには直リンクを書かず、安定 URL を書く。リダイレクト先のホストも `acquire.hosts` に入れる。このときの `version` は「調べた日のバージョン」になるので、中身が先に進むことを `hint` か調査の表に書く
6. 境界のデータは、**線の流儀**（実効支配か・その国・地域の主張か・係争地を含むか）を確認する

## 2. 調査を表にする

[調査の雛形.md](調査の雛形.md) を写して、パックのリポジトリの `docs/research.md` に書く。写すのは手順 3 で雛形を写した後で、`mkdir -p plugins/<id>/docs && cp docs/plugins/research-template.md plugins/<id>/docs/research.md` で写す（英語の雛形。日本語で書くなら、この訳の `調査の雛形.md` を写す）。

- 最初に「共通の罠」を表にする：.prj に EPSG が無い・文字コード・コードの先頭の 0・列名が 10 文字で切れる・バージョンの出る順・1 ファイルの大きさ。取り込み側の挙動に効くものは、ここで分かる
- データごとに書くもの：入口・最新のバージョン・URL の形・中身（目録）・SRID・文字コード・列・大きさ・ライセンス・出典の文言・線の流儀
- 最後に書くもの：「シナリオにする優先順位」（コードで結べる境界が最優先。code_join の参照データになる）と「未確認のこと」

## 3. 雛形を写す

```bash
cp -R plugin-api/template plugins/<id>
```

- `<id>` は `^[a-z][a-z0-9_]{0,31}$` に合う名前にする。国・地域なら ISO 3166-1 alpha-2 の小文字にする。`global` は使えない。ディレクトリ名と同じにする
- 雛形の `template` を `<id>` に置き換える：`kazamap-plugin.json` の `id`・`README.md`・`CONTRIBUTING.md` の `<id>`。`test/contract.golden.json` の `pack` は、手順 7 の `--update` が書き直す
- 雛形の仮の値（`maintainers` の `Your Name`・全世界の `bbox`）は、`--official` の判定が落とす。必ず直す
- 別のリポジトリにするなら、写したディレクトリで `git init` する（kazamap の `.gitignore` は `plugins/*` を git から外している）

## 4. マニフェスト（`kazamap-plugin.json`）

| 欄 | 書き方 |
|---|---|
| `id`・`apiVersion` | ディレクトリ名と、`1`（`PLUGIN_API_VERSION`） |
| `version` | パックのバージョン（semver） |
| `kind` | パックの種類：`region`（省略時。地域）・`language`（言語。文字コード・語の辞書・値の読み方・手引きの訳）・`crs`（測地系。SRID の表）・`import`（取り込みだけ）・`bundle`（まとめ。`packs: [{ "path" }]` に中のパックを並べるだけ）。国・地域のパックを作るとき、その言語・測地系が kazamap に無ければ、地域のパックとは別のパックにする（us・en_us・us_crs を us_all でまとめた形） |
| `rank` | 任意。並びの順位（小さいほど先・省略は 0）。同じ SRID の番号・測地系・文字コード・ベースマップ・書体の id を別のパックも持つとき、先のパックのものが勝つ |
| `name` | ロケール → 国・地域の名前（`{ "en_US": "Kenya", "ja_JP": "ケニア" }`）。kazamap のロケールは `ja_JP`・`en_US` |
| `bbox` | `[west, south, east, north]`（4326）。地域と測地系のパックだけが持つ（言語のパックは持たない）。**国・地域の範囲**を書く（海外の領土・島を含めるかは作者が決める）。日付変更線をまたぐなら west > east（RFC 7946）。kazamap は SRID の採点と緯度経度の推定にこの範囲を使う |
| `license` | パックのコードのライセンス（SPDX）。データのライセンスはシナリオごとに書く |
| `maintainers` | `[{ "name", "github" }]`。公式のパックには必須。**その国・地域のことを確認できる人**を書く。AI が作るときは誰か分からないので、雛形の仮の値のままにして報告に書く（判定が落とすので、人が埋めるまで公式にならない） |
| `recommended` | セットアップで国・地域を選んだときの既定：`locale`（kazamap にあるもの）・`basemap`・`font`（パックかコアの id）・`view`（初めの地図の範囲。bbox が広すぎるときや、日付変更線をまたぐときに書く） |

## 5. 部品を埋める（`shared/`）

部品は `shared/index.ts` の `RegionPack` に追加していく。ファイルは部品ごとに分ける（`scenarios.ts`・`references.ts`・`srid.ts`）。型はすべて [`plugin-api/index.ts`](../../../../../plugin-api/index.ts) にあり、各欄の JSDoc が仕様になっている。

### 5.1 公開データ（`scenarioGroups`・`scenarios`）

見本：[`shared/plugin/global/natural_earth.ts`](../../../../../shared/plugin/global/natural_earth.ts)（全世界で 1 ファイル・行で絞る範囲）・`plugins/us_all/us/shared/scenarios.ts`（州ごとのファイル・値の一覧と pattern）

- `scenarioGroups`：配布元。公開データの画面の 1 段目に出る。`{ id: "<id>.<機関>", label }`
- `ScenarioDef` の必須の欄：`id`・`group`・`title`・`publisher`・`version`・`licenseClass`・`license`・`attribution`・`homepage`
  - `licenseClass`：`public_domain`・`open`（CC BY・ODbL など）・`commercial_ok`・`noncommercial`・`partial`・`usage_dependent` のどれか。迷ったら厳しいほうを選ぶ
  - `license`：規約の要約を英語で書く。条件・禁止を落とさない
  - `attribution`：規約が求める出典の文言。規約に無ければ「Source: <機関>, <データ名> <バージョン>」
  - `boundaryPolicy`：境界のデータには必ず書く（実効支配・その国・地域の主張など。§1 の 6）
- `acquire`（自動取得）：
  - `hosts`：ホスト名だけを書く（リダイレクト先も）。`files`：`{ url, entry }`（`entry` は zip の中で読むファイル）。URL は https で、ホストは固定にする
    - Shapefile なら `entry` に `*` を書ける。kazamap は当たる .shp をすべて取り込む（`d/shp_file/*.shp`。中がファイルに分かれていて、名前を並べられないもの）。`*` は `/` もまたぐ。位置参照（`part`）では使えない
  - 範囲（`scopes`）：州・県ごとのファイルなら、`values`（固定の一覧）か `pattern`（値全体の正規表現）を書き、`files` に `each: "<範囲の id>"`・`ifEmpty: "all"` を書く。1 ファイルを行で絞るなら `rows: { column }` を書く
    - 値から決まらない URL の部品（配布元の ID・小文字の符号など）は、値ごとに `parts: { 名前: 値 }` を書き、テンプレートに `{<範囲の id>.<名前>}` と書く。範囲のすべての値がその名前を持つこと。部品の値に `/` は書けない
    - each でない範囲も、必ず 1 つだけ選ぶもの（`required: true`・`max: 1`・固定の一覧）なら、テンプレートに `{<範囲の id>}` を書ける（年ごとのファイルの年など）
    - 値に場所の意味が無いもの（タイルの番号など）は、値ごとに `bbox`（経緯度の `[west, south, east, north]`。west > east は日付変更線をまたぐ）を書く。範囲の値が bbox を持てば、公開データの画面で地図から選べる
    - 固定の一覧が大きいもの（数百件を超えるもの・タイルの一覧など）は、`values` の代わりに `list: { data: "data/<名前>.json" }` と書き、一覧（`values` と同じ形の配列）をパックの `data/` に置く。一覧は webui の束に入らず、kazamap の api が読んで `values` と同じ検査を通す（読めなければパックを読み込まない）。画面は api から一覧を取る。見本は全世界の層の建物の外形（`shared/plugin/global/buildings.ts`。全世界の層の一覧は `shared/plugin/global/scope_data.ts`）
  - `approxBytes`：HEAD の `Content-Length`（範囲を全部選んだときの合計）。kazamap の既定の上限は 1 GiB（`import.max_upload_bytes`）。超えるなら範囲で分ける
- `raster`（ラスタの取り込みの初期値。`plan` の代わり）：`{ format: "geotiff", fileImportable }`（`srid`・`resampling` も書ける）。kazamap は地図用の COG を作る。1 回の取り込みで 1 ファイルなので、`files` は 1 つで、`each` の範囲は `required: true`・`max: 1` にする。見本は全世界の層の WorldPop（`shared/plugin/global/worldpop.ts`）
- `plan`（取り込みの初期値）：
  - `format`：`shapefile`・`geojson`・`gpkg`・`filegdb`・`csv` など（`shared/ingest/duckdb_types.ts`）
  - `columns`：元の列名 → 小文字の名前と型。コードの列は `text` にする。値に掛ける正規化は `normalize` に書く（コアの `half_width`・`hyphen`・`number` か、このパックの `normalizers` の id）。見本は us（`plugins/us_all/us/shared/scenarios.ts`）の ACS・GNIS
    - ファイルのテンプレートの `only` を使うと、範囲の値ごとに URL・中の名前を分けられる（バージョンの年が値ごとに違うものなど）
    - `columns` を省略すると、kazamap は元の列を名前・型のまま取り込む（列が多いもの・ファイルごとに列が違うもの）。英字を小文字にするなら `column_case: "lower"` を書く（`L01_001` → `l01_001`。大文字のままだと SQL で引用符が要る）。参照データ（`provides`）と `dissolve` では省略できない
  - `geometry`：`{ type: "native", column: "geom", srid }`。CSV の座標の列なら `{ type: "xy", x, y, srid, column }`。ジオメトリが無ければ `{ type: "none" }`。`srid` は .prj から決める
  - `defaultTable`・`fileImportable`・`indexes`
  - `transform`：`{ sql }`。DuckDB の SELECT 文 1 つで、読んだ結果を `source` として参照する。1 行を複数の行に開く・列を追加する・行を落とすときに使う。`columns`・`geometry` は transform の出力の列名で書く。値の読み方は `columns` の `normalize` に任せる。kazamap は取り込みのときに、利用者の transform と同じ検査をこれに掛ける。見本は us の ADDRFEAT（左右の 2 行に開く）
- 1 つの zip に複数の層がある配布物は、層ごとにシナリオを分け、同じ URL を `entry` だけ変えて書く（取得はシナリオごとに行われる）
- 自動では取れないもの（ログイン・アンケートが要る）には、`acquire` の代わりに `guide`（手で落とす案内）を書く：
  - `url`（配布元の入口・https）・`steps`（番号付きの手順。ボタン名・選ぶ項目・落ちてくるファイル名まで細かく）・`file`（渡すファイル）・`notes`（注意）
  - ログインが要るなら `registration` も書く（`url`・`summary`＝折りたたみの見出し・`steps`・`notes`。`guide` と組で使う）
  - 文の中の http(s) の URL は、画面でリンクになる。落としたファイルの読み取りはコアの判定に任せるので、`plan` は無くてよい。見本は all_jp の jp の `shared/guides.ts`（基盤地図情報・筆ポリゴン）
- `notices`：ライセンスの区分とは別に、使う人まで伝えてもらう注記（データの性質を伝える義務・測量に関する法令・法的な根拠に使えない、など）。画面は、利用者がシナリオを選んだときに目立つ形で出す
- `columnLabels`：テーブル参照画面の列の表示名（取り込んだ後の列名 → 文）。画面は見出しに表示名を、その下に列名を小さく出す
  - 書かない列には `columnPreset` の `label` が使われる。`label` の末尾の括弧は説明とみなされ、見出しでは落ちる。落とすと別の列と同じになる語・区別に要る語は、括弧に入れない。単位は括弧に書かず `unit` に書く。`label` も無ければ列名だけが出る
  - `columnGroups` の中の列には、上の段と重ならない短い文を書く
- `columnGroups`：テーブル参照画面の列の見出しを 2 段にする（`{ label, columns }` の並び。`columns` は取り込んだ後の列名）。同じ項目が区分・年ごとに繰り返す表に書く。テーブルの中で隣り合う列だけが 1 つにまとまる（列の順は変わらず、下の段は列名のまま）
- `detect`：利用者が同じファイルを手で渡したときに、kazamap がこのシナリオを当てるための条件（列名・ジオメトリの有無・値の正規表現）。似た列の層があれば、値の桁などで分ける
- `provides: { reference: "<id>.<種類>" }`：このシナリオが参照データ（下の 5.2）を作るときに書く

### 5.2 参照データの種類（`references`）

見本：[`shared/plugin/global/index.ts`](../../../../../shared/plugin/global/index.ts) の `global.country`・`plugins/us_all/us/shared/references.ts`

- 形は `{ id, label, use: "boundary", columns: { code: "<コードの列>", geometry: "geom" } }`。列名には、シナリオの `plan.columns` の `name`（ジオメトリは `plan.geometry.column`）を書く。外れていると判定が落とす
- `use` は `boundary`（コード → ポリゴン）・`code_map`（コード → 別のコード。郵便番号 → 自治体）・`geocode`（ジオコーダの辞書）のどれか
- `sameTableAs: "<id>.<種類>"`：ほかの種類と同じテーブルを使うときに書く（境界のテーブルをジオコーダの粗い段にも使う、など。見本は us の `us.zcta_point`）
  - app.yaml にこの種類のキーが無ければ、kazamap は先の種類のテーブルを使い、取り込むシナリオも先の種類のものになる
  - 条件：列が先のシナリオの `plan.columns` にあること・先の種類が `sameTableAs` を持たないこと。この種類は `provides` にできない
- 参照データを code_join（表のコードの列 → 境界）で使うには、コードのキー（5.5。コード）が要る。データだけのパックなら参照データまでにしておき、コードのキーは次のバージョンで追加してもよい

### 5.3 SRID（`srid`）

見本：`plugins/us_all/us_crs/shared/srid.ts`（表）・`plugins/us_all/us/shared/srid.ts`（区分と locateReference だけ）

- 表（`srids`・`candidates`・`datumVariants`・`datums`・`datumGroups`・`hints`・`ai`）は測地系のパックに置き、区分（`subdivisions`）と `locateReference` は地域のパックに置く。地域のパック 1 つに全部を書いてもよい
- `srids`：その国・地域で使う SRID（地理座標・UTM のゾーン・国・地域の平面座標系）。欄は `kind`・`datum`（`datums` の id。WGS84 はコアの `wgs84`）・`zone`・`label`・`bbox`（EPSG の area of use）
- `candidates`：kazamap が採点する候補（`srids` の中から選ぶ。`swap` は緯度経度の取り違えや、測量の X = 北のときに使う）
- `datumVariants`：同じ位置に落ちる別の測地系。`datums`：新しい順に並べ、`factor` を書く
- `datums[].shortLabel`・`datums[].hint`・`datumGroups`（任意）：取り込みの地図で、SRID の候補の上の「測地系」のドロップダウンに出るもの
  - 変換の結果がほぼ同じで、利用者に違いが分かりにくい測地系は、`datumGroups` で 1 つにまとめる。まとまりの中は `shortLabel`（「2011」）で切り替える
  - `hint` は、分からない人向けの 1 行（どんなデータがその測地系か・迷ったときの選び方）
  - まとまりに入らない測地系は 1 つずつ出る（all_jp の jp_crs：「世界測地系（JGD）」の 2011／2000 と「日本測地系」）
- **SRID の番号は EPSG で確認する**（`https://epsg.io/<番号>` か `projinfo EPSG:<番号>` で、名前と範囲が合うか）。コントラクトテストは、PROJ で引けない番号を落とす
- **軸の順に気をつける**：EPSG の定義で北・東の順になっている SRID がある（`projinfo EPSG:<番号>` の WKT2 で、`AXIS` の 1 つ目が northing のもの。LUREF 2169・多くの国・地域の TM）
  - `cs2cs` は、入力も出力も EPSG の軸の順で扱う（4326 なら緯度・経度）。その出力をそのまま写すと、x と y が入れ替わる
  - 見本の点は `gdaltransform -s_srs EPSG:4326 -t_srs EPSG:<番号>` で作る（常に東・北の順で出る）。kazamap の見本の `x` は**常に東**、`y` は北
  - 値を北・東の順で書く慣習のデータがあるなら、`candidates` に `swap: true` の候補も追加する
- コアの表に入っているのは、WGS84（4326）と Web メルカトル（3857）だけ。国・地域をまたぐ測地系（ETRS89 の 4258・258xx、UTM の WGS84 の 326xx）は、今は使う国・地域のパックがそれぞれ持つ（重なってよい）
- `.prj` に EPSG が無く、ESRI の名前だけがあるものは、`hints`（関数）で SRID・系に当てる。関数なのでコードの扱いになり、見本が要る

### 5.4 ベースマップ・書体・語の辞書・文字コード

- `basemaps`：その国・地域の機関のタイル（`{ id, label, type: "raster", tiles, tileSize, maxzoom, attribution }`。見本は us の `usgs_topo`）。**`attribution` は必須**。タイルの利用規約を確認する。`{z}/{y}/{x}` の順を写し間違えない
  - ベクタの自前のスタイルは `data/styles/<名前>.json`（MapLibre の style JSON。それが読む GeoJSON は `.geojson`）に置き、定義は `{ type: "style", url: "/basemaps/<パックの id>/<名前>.json" }`。webui のビルドが検査を通ったものだけを同じオリジンの `/basemaps/<パックの id>/` に写す（見本は all_jp の jp の `data/styles`）
  - スタイルが取りに行く先（source・glyphs・sprite と、式の中も含めて URL に見える文字すべて）は `https://`（`pmtiles://https://` も可。IP アドレス・localhost は不可）か、同じパックの `data/styles` のファイルだけ。image・video の source は使えない。ホストは人がレビューし、差分のモードでは新しいホストが L2
  - `tone`：地図の明るさ（`"dark"` 暗い／`"light"` 淡い／`"imagery"` 写真。省略は淡い）。写真・暗い地図には必ず付ける。プレビュー・選んだものの強調の色は、この区分ごとの kazamap の既定で描く
  - `colors`：任意（`{ active?, palette?, halo?, fill_opacity? }`。色は `#rrggbb`・`palette` は 2〜10 色・`fill_opacity` は 0〜1）。区分の既定で見づらい地図だけに書く（書かないのが基本）
- `fonts`：その国・地域の文字の書体（Noto など）。原本は `data/fonts.json` に宣言する（見本は all_jp の jp の `data/fonts.json`）
  - `sources`：fontstack・バージョンを固定した URL（.otf / .ttf。作った pbf の .zip なら、中のディレクトリ `dir` も）・sha256
  - `license`：SPDX の識別子・全文の URL・sha256
  - 取得と pbf の生成はコアの `webui/fonts/build_all.sh` が行う。パックはシェルを持たない
- `words`：合計行（`totalRow`）・注記行（`noteRowPatterns`）・負号・コードの列名（`codeColumn`）・座標の列名（`axis`）。その言語の語は言語のパックに置く。地域の慣習の列名（us の `geoid`・`intptlon` など）は地域のパックに置く
- `encodings`：UTF-8 で読めないときの既定（`.cpg` の無い Shapefile・古い CSV。`windows-1252`・`cp932` など）。見本は en_us の `windows-1252`
- 手引きの訳（任意）：コアの手引き（英語。`docs/guide/<id>.md`）をその言語に訳し、`guides/<locale>/<id>.md` に置く。画面の言語がその locale のとき、画面から訳が開く（ja_jp の `guides/ja_JP/existing-db.md`。言語のパックに置く）
  - **節の番号（見出しの先頭の「3.2」など）は英語版と揃える**。画面のリンクが番号で飛ぶため
  - 生の HTML は文字として出る。相対のリンクは文字だけになる

### 5.5 コード（要るときだけ。人のレビュー必須）

見本：`plugins/us_all/us/shared/code_keys.ts`・`normalize.ts`・`street.ts`・`geocoder.ts`・`plugins/us_all/en_us/shared/normalize.ts`（MM/DD/YYYY）。格子と読み手の見本は all_jp の jp の `mesh.ts`・`fgd.ts`

- `codeKeys`：コードの値 → 鍵（JS の `normalize`）と、同じことをする **PG の式のひな形**（`keySql`）・`looksLike`・`reference`。JS と PG が同じ鍵を返すかを、コントラクトテストが比べる
- `normalizers`・`grids`：JS 版と、**DuckDB のマクロ**（`CREATE OR REPLACE TEMP MACRO kz_<id>_…(引数) AS 式`）と、式のひな形（`sql`）。同じ結果になるかを、コントラクトテストが比べる
- SQL は関数ではなく、文字列のひな形で書く。値の式が入る所に `{value}` をちょうど 1 回書く（例：`"kz_us_street_name({value})"`）
  - 使える関数・構文は、`plugin-api/sql_allow.ts` の許可リストにあるものだけ（テーブル・テーブル関数・設定を読む関数は使えない）。`check.ts` が構文木で確認する。追加したい関数があれば、コアへ issue で頼む
  - コアのマクロ（`kz_half_width`・`kz_hyphen`・`kz_number`・全世界の層の `kz_global_…`）も呼べる
  - コードのキーの `keySql` には、api も起動のときに同じ検査を掛け、落ちたパックを読み込まない
- 定義（正規化・コードのキー・格子）は、オブジェクトの直書きで書く。クラスのインスタンスのプロトタイプのメソッドは、読み込みのときに写らない
- `geocoders`：住所の分解（JS）と、座標を引く段の宣言。SQL はコアが組む
  - 段の点は `first`（1 行）・`centroid`（合う行の重心）・`surface`（1 行の区域の中の点。境界のポリゴンを指す粗い段）・`range`（番地範囲の内挿）
  - `references` には取り込む参照データ（`{ kind, required }`）のほか、地域のマスター（`{ master, levels, required }`）も書ける。マスターは利用者が取り込まなくても在るので、先頭（必須）に置けば、何も取り込んでいなくても粗い段までは引ける。マスターの段は `point: "first"`（代表点）だけで、`match` の列は `code` と `extra.<キー>`。見本は us の `shared/geocoder.ts`
  - 分解に参照データの行が要らないジオコーダは `dictionary` を省く（コントラクトテストの見本にも `dictionary` を書かない）
  - 照合できた住所（段の `address`）には、分解の欄（`{ field }`）・文字列のほか、当たった参照データの行の列（`{ column: "<役割>" }`）も書ける。正規化した欄でなく元の名前を出すときに使う（us の通り名）。マスターの段には書けない
  - `missingHints`（`{ field, hint }`）：分解でその欄が空になった住所に、取り込み画面の見本の照合で件数と案内を出す（us の ZIP の無い住所）
- `readers`：その国・地域の独自の形式の読み手

## 6. コントラクトテストを書く（`test/contract.json`）

形は [`plugin-api/harness/cases.ts`](../../../../../plugin-api/harness/cases.ts) にある。**定義を 1 つ追加したら、見本を 1 つ追加する**（見本が無いと、ハーネスが落とす）。

| 部品 | 見本 | 確認すること |
|---|---|---|
| `scenarios` | `{ "<シナリオの id>": { "scopes": [{}, { "<範囲>": ["値"] }], "files": [...] } }` | `acquire` があれば `scopes`（範囲を選ばない `{}`・選んだもの・**だめな値**）。`detect` があれば `files`（当たる列・当たらない列） |
| `srid` | `{ "points": [{ "srid", "x", "y", "lon", "lat" }], "hints": [...] }` | 各 SRID について、国・地域の中の点 1 つ（首都など）。**`lon`・`lat`（期待する位置）を必ず書く**：小さな国・地域では、x と y を取り違えても bbox に入ってしまうので、bbox だけでは取り違えが見つからない。`hints` は `srid.hints`（関数）を定義したときだけ要る |
| `codeKeys`・`normalizers`・`grids` | `{ "values": [...], "columns": [...] }` | 正しい値・先頭の 0 が落ちた値・空・`null`・だめな値。列の見本には、当たるものと当たらないものを入れる |
| `words` | `{ "rows": [[...]] }` | 普通の行・合計行・注記行。パックが `words` を持てば（`codeColumn` だけでも）要る |

- **だめな値の見本を必ず入れる**。範囲の値の pattern・コードの検査数字が、通すべきでないものを落とすかを見るため。範囲を持たないシナリオには、無い範囲を渡す見本を入れる（`{ "state": ["01"] }` → `not_applicable`）
- golden（`test/contract.golden.json`）を作ったら、**中身を読む**：展開した URL・範囲の検査の結果・鍵が、調査の表と合っているか。特に `downloads` の `entry` を、zip の目録と 1 字ずつ突き合わせる（綴りの間違いは、判定もハーネスも落とさない）。golden は「今の出力」でしかない

## 7. 判定とコントラクトテストを回す

コマンドは kazamap の `api` で回す（DuckDB・PG は api のものを使う。先に `npm ci` しておく）。

```bash
cd api && npx tsx ../plugin-api/check.ts ../plugins/<id> --official
```

```bash
cd api && npx tsx ../plugin-api/harness/run.ts ../plugins/<id> --update
```

```bash
cd api && npx tsx ../plugin-api/harness/run.ts ../plugins/<id>
```

```bash
cd api && npm run plugin:typecheck && KAZAMAP_PLUGINS=<id> node ../plugin-api/gen.mjs && npx tsc --noEmit -p .
```

- `check.ts`：§0 の「守ること」を確認する。「人のレビューが要るもの」（SQL・取得のホスト・境界の線）の一覧も出る
- `harness/run.ts`：`--update` で golden を書き、もう一度 `--update` 無しで回して通ることを確認する。パックがコードのキーを持てば、PG（`KAZAMAP_CONTRACT_PG_URL`）に繋いで JS の結果と比べる
- 型検査：パックの型がコントラクトと合うかを見る。`gen.mjs` で `shared/plugins.gen.ts` にこのパックを入れてから、api の `tsc` を回す。パックを `plugins/` の外に置いているなら `node ../plugin-api/gen.mjs --plugins <パックの親のディレクトリ>`。終わったら `node ../plugin-api/gen.mjs` で元に戻す
- **取得の URL を HEAD で確認する**：golden の `downloads` の URL を何本か（範囲の端・全部を選んだとき）`curl -sIL` に掛け、200 が返るかを見る。ハーネスは取りに行かない

### 前のバージョンとの差分を見る（`--base`）

すでにあるパックを直すときは、`--base` に前のバージョンを渡す。`check.ts` は、前のバージョンと今のバージョンの写しを比べ、変わったものだけを危険度の段（L0〜L4）と一緒に出す。パックのリポジトリの CI がプルリクエストに付ける段のラベル（`risk/L0`〜`risk/L4`）も、これと同じ判定で決まる（段と、段ごとに誰が見るかは雛形の `CONTRIBUTING.md`）。

```bash
cd api && npx tsx ../plugin-api/check.ts ../plugins/<id> --official --base origin/main
```

- `--base` には、パックの git の ref（`origin/main`・`HEAD~1`・タグ）か、前のバージョンのパックのディレクトリを渡す。ref を渡すと、`check.ts` は `git archive` で前のバージョンを一時ディレクトリに出して読む。パックが git の直下にあっても（パックのリポジトリ）、リポジトリの中の 1 ディレクトリでも（`plugins/us_all/us`）動く
- fork から出すなら、元のリポジトリをリモートに追加して `git fetch` し、その `main` を渡す（`--base upstream/main`）。CI もプルリクエストの向き先の `main` と比べる
- 前のバージョンにそのパックが無ければ、すべてを「追加した」として出す（新しいパック）
- 前のバージョンを読めないとき（コアのコントラクトが変わった直後など）や、コードの検査に落ちるときは、全体が L4 になり、全文の一覧が出る
- 全文の一覧も見たいときは `--full` を付ける。`--json <file>` を付けると、段・変わったもの・今のバージョンの写しを JSON で書く（CI が使う）
- L4（`shared/`・`test/` の外のコード・ビルドと CI で動くもの・道具の設定・`kazamap-plugin.json` の `apiVersion`／`kind`／`packs` など）の変更は、外の人のプルリクエストでは受け付けない。issue に書いてもらい、メンテナが直す

## 8. 画面で確認する（任意・人が見るとき）

- 手元の kazamap の `plugins/<id>` にパックを置き、`app.yaml` の `regions` に `<id>` を入れる（セットアップの「使う国・地域」でも選べる）
- 公開データの画面にシナリオが出ること・範囲を選んで取り込めること・地図に出ること・SRID の候補に出ることを見る

## 9. 出す

- `README.md`：中身の表・使い方・確認のしかた・ライセンスを書く（雛形の README を書き換える）
- `CONTRIBUTING.md`：雛形のものの `<id>` を置き換える。必要なら現地の言語の訳を追加する
- 公式のパックにするなら、プルリクエストに**レビュー依頼**を書く：取得のホスト・SQL の式（あれば）・境界の線の流儀・ライセンスの区分の判断。これらは AI の判定だけではマージしない
- すでにある公式のパックを直すプルリクエストなら、§7 の `--base` の結果（段と変わったもの）を本文に貼る。それぞれの事実をどこで読んだか（機関のページ・仕様書）も書く。コミットには sign-off（`git commit -s`）を付ける
- パックのリポジトリでは、メンテナも含めて fork からプルリクエストを出す（リポジトリの中にブランチ・タグを作れない。段の判定を偽れないようにするため）。段が L2 以上なら、コアのレビュー役が最後のコミットを承認するまでマージできない（push し直すと承認もやり直し）
- 公式の署名：メンテナが `kazamap-plugin.json` の `version` を上げ（コアのレビュー役の承認が要る）、それが `main` に入ると、CI が署名 `kazamap-plugin.sig` をリリース `v<バージョン>` に添付する。署名はコミットしない。流れと設定は [plugin-api/ci/README.md](../../../../../plugin-api/ci/README.md)
- 調査の表（`docs/research.md`）も一緒に出す。配布元のページ・URL・規約は変わるので、変わったら表と定義を直す

## 完了の条件（チェックリスト）

- [ ] 調査の表がある（確認していないことは「未確認」と書いてある）
- [ ] `kazamap-plugin.json` の `id`・`name`・`bbox`・`license`・`maintainers`・`recommended` が埋まっている
- [ ] シナリオごとに `license`・`attribution`・`homepage`・`version`・`licenseClass` があり、境界のシナリオには `boundaryPolicy` がある
- [ ] 取得の URL を HEAD で確認した（`approxBytes` は HEAD の値）
- [ ] SRID の番号と軸の順を EPSG で確認した。変換の見本に `lon`・`lat` を書いた
- [ ] `check.ts --official` が「落ちたもの：なし」を出す（メンテナが分からず仮の値のままなら、それだけが落ちることを報告に書く）
- [ ] 直したパックなら、`check.ts --base` の段と変わったものを見た
- [ ] `harness/run.ts` が `ok` を出す。golden の中身を読んだ
- [ ] `plugin:typecheck` と api の `tsc` が通る
- [ ] 全世界の層（`global`）と同じものを、重ねて定義していない
- [ ] `README.md`・`CONTRIBUTING.md` の `template`・`<id>` を置き換えた

## 取り込みのパック（`kind: "import"`）

地域を持たず、取り込みのシナリオ（決まったファイルを決まった読み方で取り込む宣言）だけを配るパック。ある配布元のデータの読み方を広めたい・社内で同じ形のファイルを何度も取り込む、といったときに使う。

- 雛形：[`plugin-api/template_import/`](../../../../../plugin-api/template_import/)（見本のシナリオ 1 つ・`detect` の見本・CI）。`cp -R plugin-api/template_import plugins/<id>` で写し、`template_import` を `<id>` に置き換える
- **持てる欄は `scenarioGroups`・`scenarios`・`references`・`texts` だけ**。ほかの欄（`normalizers`・`codeKeys`・`grids`・`readers`・`geocoders`・`basemaps`・`srid` など）を書くと、起動時にそのパックだけ読み込まれない。コードを持つ部品は地域パックで作る（信頼の扱い＝人のレビューが要るため）
- マニフェストに `bbox` は書かない（書くと読み込まれない）。`regions` にも書かない。ビルドに入っていれば有効（まとめのパックの中なら、同じまとめの地域のパックに従う）
- シナリオの形は地域パックの §5.1 と同じ。取り込み画面の「シナリオとして残す」で保存したシナリオを書き出した JSON（手引き `docs/guide/import-scenarios.md` §5）の `plan`・`seriesRules` をそのまま写し、空欄の配布元・ライセンス・出典・バージョン・`homepage` を埋めれば、パックのシナリオになる
- 列の正規化（`normalize`）に書けるのはコアのものだけ（取り込みのパックは値の読み方を持てない）。座標をコードで結ぶ・ジオコーディングは、地域パックのコードのキー・ジオコーダの id を名指しする（その地域パックを外したビルドでは Plan が通らない）
- `acquire`（自動取得）も書ける。取得のホストは地域パックと同じく判定（§7）で人がレビューし、同じ実行時の守りもかかる
- 確認は地域パックと同じ（§6・§7）。`detect` を書いたら `test/contract.json` に当たるファイル・当たらないファイルの見本を書く
- 取り込みのパックの完了の条件：上のチェックリストのうち、`bbox`・`recommended`・SRID・境界・全世界の層の項目は除く
