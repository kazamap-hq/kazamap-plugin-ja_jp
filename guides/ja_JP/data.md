# 公開データの一覧

> 対象：kazamap で取り込める公開データと、そのライセンスを知りたい人。
> 英語版はコアの [`docs/guide/data.md`](../../../../../docs/guide/data.md)。どちらも全世界の層（`shared/plugin/global`）から `api/test/golden/guide_data.ts` が作る。直接編集せず、全世界の層を変えたら `api/` で `UPDATE_GOLDEN=1 npx tsx test/golden/guide_data.ts` を実行すること。

---

## 1. この一覧について

取り込みの画面の「公開データを取り込む」で選べるデータの一覧です。出てくるのは、システム設定で選んだ国・地域のデータです（全世界のデータはいつも出ます）。このページは全世界のデータだけで、地域のパックのデータはそれぞれのパックの手引きにあります（§3）。

- **取得**：取り込むときに、kazamap が配布元から取ってきます（管理者は `import.scenario_fetch` で止められます）
- **ダウンロード**：配布元からファイルを自分でダウンロードして、kazamap に渡します。手順は取り込みの画面に出ます
- **登録**：ダウンロードの前に、配布元での登録が要ります

使う前・公開する前に、配布元の利用条件を確認してください。ライセンスの区分は目安です。条件の全文は取り込みの画面と配布元のページ（データの名前のリンク）にあり、配布元の条件が優先します。

## 2. 全世界

18 件。

| データ | 配布元 | ライセンスの区分 | 取り方 |
|---|---|---|---|
| [Natural Earth › 国（1:1000 万）](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) | Natural Earth（NACIS） | パブリックドメイン | 取得 |
| [Natural Earth › 州・県（1:1000 万）](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) | Natural Earth（NACIS） | パブリックドメイン | 取得 |
| [Natural Earth › 都市（1:1000 万）](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) | Natural Earth（NACIS） | パブリックドメイン | 取得 |
| [geoBoundaries（William & Mary） › 国の境界（ADM0・国ごと）](https://www.geoboundaries.org/) | geoBoundaries（William & Mary geoLab） | オープンデータ | 取得 |
| [geoBoundaries（William & Mary） › 第 1 級の行政区画（ADM1：州・県など）](https://www.geoboundaries.org/) | geoBoundaries（William & Mary geoLab） | オープンデータ | 取得 |
| [geoBoundaries（William & Mary） › 第 2 級の行政区画（ADM2：郡・市など）](https://www.geoboundaries.org/) | geoBoundaries（William & Mary geoLab） | オープンデータ | 取得 |
| [geoBoundaries（William & Mary） › 第 3 級の行政区画（ADM3）](https://www.geoboundaries.org/) | geoBoundaries（William & Mary geoLab） | オープンデータ | 取得 |
| [geoBoundaries（William & Mary） › 第 4 級の行政区画（ADM4）](https://www.geoboundaries.org/) | geoBoundaries（William & Mary geoLab） | オープンデータ | 取得 |
| [HDX（国連人道問題調整事務所） › COD-AB 国の境界（admin0・国ごと）](https://data.humdata.org/dashboards/cod) | 国連人道問題調整事務所（OCHA）・各国の機関 | オープンデータ | 取得 |
| [HDX（国連人道問題調整事務所） › COD-AB 第 1 級の行政区画（admin1：州・県など）](https://data.humdata.org/dashboards/cod) | 国連人道問題調整事務所（OCHA）・各国の機関 | オープンデータ | 取得 |
| [HDX（国連人道問題調整事務所） › COD-AB 第 2 級の行政区画（admin2：郡・市など）](https://data.humdata.org/dashboards/cod) | 国連人道問題調整事務所（OCHA）・各国の機関 | オープンデータ | 取得 |
| [HDX（国連人道問題調整事務所） › COD-AB 第 3 級の行政区画（admin3）](https://data.humdata.org/dashboards/cod) | 国連人道問題調整事務所（OCHA）・各国の機関 | オープンデータ | 取得 |
| [HDX（国連人道問題調整事務所） › COD-AB 第 4 級の行政区画（admin4）](https://data.humdata.org/dashboards/cod) | 国連人道問題調整事務所（OCHA）・各国の機関 | オープンデータ | 取得 |
| [GADM › 行政区画（国ごと・全部の段）](https://gadm.org/) | GADM | 非商用のみ | ダウンロード |
| [WorldPop（サウサンプトン大学） › 人口（100 m・国ごと）](https://hub.worldpop.org/project/categories?id=3) | WorldPop（サウサンプトン大学） | オープンデータ | 取得 |
| [WorldPop（サウサンプトン大学） › 人口（1 km・全世界）](https://hub.worldpop.org/project/categories?id=3) | WorldPop（サウサンプトン大学） | オープンデータ | 取得 |
| [Microsoft › 建物の外形（全世界）](https://github.com/microsoft/GlobalMLBuildingFootprints) | Microsoft | オープンデータ | 取得 |
| [Google › 建物の外形（Open Buildings）](https://sites.research.google/gr/open-buildings/) | Google | オープンデータ | 取得 |

## 3. 地域のパック

地域のパックの公開データは、それぞれのパックの手引きにあります。この kazamap に入っているパックの手引きを下に並べます（入っていなければ何も出ません）：

<!-- kazamap:pack-guides data -->
