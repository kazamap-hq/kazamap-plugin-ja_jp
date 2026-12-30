# 画像タイルと属性の API

> 対象：kazamap のレイヤ・地図を、MapLibre やベクトルタイルを使わずに Leaflet・OpenLayers・QGIS・ArcGIS・別のサイトに出したい人。kazamap に画像を描かせるかを決める管理者も。
> 本体（英語）の手引き `docs/guide/raster-tiles.md` の日本語訳。**節の番号は英語版と揃える。**

---

## 1. できること

kazamap は、保存した見た目のとおりにベクトルタイルをサーバで PNG・WebP の画像に描きます。XYZ の画像の URL はほとんどの地図のツールで使えます。URL を貼るだけでレイヤが出て、スタイル・フォント・スプライトを渡す必要はありません。

- **レイヤ**：1 つのレイヤを透過の画像で
- **地図**：地図に置いたレイヤ全部（並び・表示・不透明度のまま。背景地図は除く）を透過の 1 枚で
- **属性**：点を送ると、そこに描かれた地物の属性が返ります（WMS の GetFeatureInfo に当たるもの）
- **先に作る・ファイルで配信する**：画像を先に描いてキャッシュ・S3・ディレクトリに置く（seed）、または 1 つの PMTiles のファイルにして配信する

画像を描くのは `render` のコンテナです。起動しない構成（構成の組み立てページで「ラスタタイル」を描かないにした）では、画像の URL は 501 を返し、画面にも画像の選択肢は出ません。ベクトルタイルはどちらでも動きます。

## 2. URL を出す

レイヤのメニューか、地図の一覧の地図のメニューから **共有** → **画像タイルの URL** を選びます。形式・解像度・色数を選んでコピーします。

```
https://map.example.org/tiles/<layer_id>/{z}/{x}/{y}.png
https://map.example.org/maps/<地図の id>/{z}/{x}/{y}@2x.webp
https://map.example.org/tiles/<layer_id>/{z}/{x}/{y}.png?colors=64
```

| 選ぶもの | 値 | 補足 |
|---|---|---|
| 形式 | `.png`・`.webp` | JPEG はありません（画像の背景が透過のため） |
| 解像度 | なし（256px）・`@2x`〜`@4x` | 高精細の画面向け。Leaflet の `{r}` は高精細の画面で `@2x` になります |
| 色数 | `?colors=2`〜`256`（PNG だけ） | 色を減らすとファイルが小さくなります |

- **URL を知っていれば、ログインしなくても誰でも画像を見られます**（ベクトルタイルの URL と同じ）。見せる相手を絞るときは、kazamap の前に置く認証やネットワークの設定で絞ってください
- URL の地図の id は地図そのものの id とは別のものなので、kazamap で地図を開ける人でも推測できません（※設定により変更可能）。**URL を作り直す** で新しい id にでき、前の URL は使えなくなります
- **地図の画像は、レイヤを直しても自動では変わりません。** レイヤのデータを変えても、地図を保存し直すか、同じダイアログの **画像を更新** を押すまで前のままです。レイヤの画像はレイヤに合わせてすぐ変わります
- 厳格モードでは、配信できない DB ロールのレイヤは 403 を返します。そのレイヤを置いた地図も 403 です（欠けた画像をキャッシュに残さないため、地図ごと返しません）

## 3. ほかのツールに貼る

**Leaflet**

```js
L.tileLayer("https://map.example.org/maps/<地図の id>/{z}/{x}/{y}{r}.png", {
  attribution: "…",   // §6
}).addTo(map)
```

**OpenLayers**

```js
new ol.layer.Tile({
  source: new ol.source.XYZ({
    url: "https://map.example.org/maps/<地図の id>/{z}/{x}/{y}.png",
    crossOrigin: "anonymous",
  }),
})
```

**QGIS**：ブラウザパネルの **XYZ Tiles** を右クリックして **新しい接続**、URL を貼ってプロジェクトに追加します。

**ArcGIS**：Web タイルレイヤとして追加します。ArcGIS では置き換えの文字を `{level}/{col}/{row}` と書くので、`{z}/{x}/{y}` をそれに替えます。

**MapLibre GL JS**：`raster` のソースに `tiles: [url]`・`tileSize: 256`。ベクトルタイルを使えるなら、ベクトルタイルの URL と書き出したスタイル（[レイヤ](layers.md) §7）のほうがきれいに出ます。

タイルサーバは画像と属性の URL に `Access-Control-Allow-Origin: *` を付けるので、別のサイトのページからも読めます（OpenLayers の `crossOrigin`・`fetch`）。

## 4. 属性の API

```
GET /tiles/<layer_id>/features?lng=&lat=&z=      レイヤ
GET /maps/<地図の id>/features?lng=&lat=&z=      地図（画像の URL と同じ id）
GET /tiles/<layer_id>/<z>/<x>/<y>/features       タイル 1 枚の地物を全部
GET /maps/<地図の id>/<z>/<x>/<y>/features
```

```json
{ "result": true, "features": [ { "layer_id": "my-trees", "properties": { "name": "…" }, "geometry": null } ] }
```

| パラメータ | 既定 | 意味 |
|---|---|---|
| `lng`・`lat` | 必須 | 押した点。±180 を越える経度は折り返します（日付変更線をまたいで動かした地図） |
| `z` | 必須 | 地図のズーム（小数も可）。256px のタイルで数えます（Leaflet・OpenLayers のズームはそのまま。**MapLibre のズームは 1 を足す**） |
| `radius` | `5` | 点からどこまでを当たりにするか。画面の画素（0〜16）。円・線は描いた大きさをさらに足します |
| `geometry` | なし | `true` で形（GeoJSON・経緯度）も返します。タイルで切った・簡略化した形です |
| `distance` | なし | `true` か `m` でメートル、`px` で画面の画素の距離を追加します。面の中は `-1` |
| `all` | なし | `true` で、見た目で隠している地物（表示・ズームの範囲・filter）も返します |
| `q_xxx` | — | レイヤのクエリのパラメータ（タイルの URL と同じ） |

- 画素は CSS の画素なので、スマホの画面の倍率で当たりが極端に小さくなることはありません
- 既定では、画像に描かれている地物だけを返します
- 地図は上のレイヤから並べます。レイヤの中は近い順で、点が中にある面がいちばん先です
- 属性はベクトルタイルにもともと載っているものだけで、新しく外に出る情報はありません。形と距離は簡略化したタイルから求めるので、低いズームほど粗くなります
- パラメータが外れていると 422 `invalid_parameter`。まだ画像の作られていない地図は 404 `no_style`

Leaflet の例：

```js
map.on("click", async e => {
  const u = new URL("https://map.example.org/maps/<地図の id>/features")
  u.search = new URLSearchParams({ lng: e.latlng.lng, lat: e.latlng.lat, z: map.getZoom() })
  const { features } = await (await fetch(u)).json()
  if (features.length) { L.popup().setLatLng(e.latlng).setContent(features[0].properties.name ?? "").openOn(map) }
})
```

## 5. 先に描く・ファイルで配信する

- **seed**（レイヤ・地図の seed のダイアログで形式を PNG か WebP に）：範囲とズームを決めて先に描きます。キャッシュに置けば、上の画像の URL がすぐ返ります。S3・ディレクトリに置くと、実行ごとに別のフォルダに置き、固定の `latest….json`（TileJSON）がいちばん新しいものを指します（`q_xxx` のパラメータを付けた seed では置きません）。kazamap が無くても CDN から配信できます
- **PMTiles**（書き出しのダイアログで形式を PNG か WebP に）：ズームの範囲の画像を 1 ファイルに。PMTiles を読めるツールならどこでも開けます
- **自動**：レイヤは、キャッシュを作り直すたび・見た目を変えるたびに、画像の seed や画像の PMTiles の書き出しを自動でできます
- 画像はベクトルタイルのように拡大で補えません。ズームが 1 上がるとタイルは 4 倍になります。見られるズームまで seed し、それより上は頼まれたときに描きます

## 6. 知っておくこと

- **出典は画像に描きません。** 出典はご自身で出してください（Leaflet などの `attribution`）。kazamap は seed の `tiles.json` と `ATTRIBUTION.txt` に書きます
- 画像は保存した見た目で描きます。見た目を変えると、画像の URL はすぐ新しい見た目になり、自動の seed・書き出しも走り直します。手で S3・ディレクトリ・PMTiles に生成した・書き出したファイルは前のままなので、生成し直すか自動にしてください
- **`localhost` やプライベートアドレスで開いているときは、設定を 1 つ追加するまで、文字のラベルがある画像が 502 になります。** タイルサーバは、ラベルのフォントを、kazamap を開いているアドレスから取得します。安全のため、`localhost` やプライベートアドレス（`192.168.x.x`・`10.x.x.x` など）からは取得しません。`stack/.env` に「開いているアドレス=Docker の中のアドレス」の形で書き、`stack/` で `docker compose up -d` を実行してください。複数あるときはカンマで区切ります

  ```
  RENDER_ASSET_ORIGINS=http://localhost:8080=http://webui:80
  ```

  ベクトルタイルと画面の地図は、この設定が無くても動きます
- タイルの境目の文字は、まれに切れることがあります
- kazamap は WMS・WMTS を配信しません。範囲を指定した 1 枚の画像（スナップショット）もまだ作れません
- 描くにはメモリが要ります。`render` のコンテナは 1 スレッドあたり約 300〜700 MB を使います
