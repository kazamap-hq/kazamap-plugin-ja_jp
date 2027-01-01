# 日本のパックの外への接続

> 対象：日本のパック（all_jp の jp）を入れた kazamap が、外のどのホストにつながるかを決める管理者。
> jp パックが本体の手引き「外への接続」（network）に追加するもの。英語版は jp パックの `guides/en_US/jp-network.md`。**節の番号は英語版と揃えること**。パックのバージョンごとの全部の一覧は `plugin-api/check.ts plugins/all_jp/jp` が出す。

---

## 1. ブラウザから（背景地図）

| 背景地図 | ホスト |
|---|---|
| 地理院地図（淡色・写真・ベクトル） | `cyberjapandata.gsi.go.jp`・`gsi-cyberjapan.github.io` |

使う背景地図は、システム設定の「国・地域と地図」で絞れる（本体の手引き §2.1）。

## 2. api から（公開データの取得）

| 配布元 | ホスト |
|---|---|
| 国土数値情報（国土交通省） | `nlftp.mlit.go.jp` |
| アドレス・ベース・レジストリ（デジタル庁）。地図の検索の町字も | `data.address-br.digital.go.jp` |
| e-Stat | `www.e-stat.go.jp` |
| 気象庁 | `www.data.jma.go.jp` |
| 日本郵便（郵便番号） | `www.post.japanpost.jp` |
| 作成済みの白地図（[kazamap-basemaps](https://github.com/kazamap-hq/kazamap-basemaps) のリリース） | `github.com`・`release-assets.githubusercontent.com`・`objects.githubusercontent.com` |

取得は `import.scenario_fetch: false` で止まる（本体の手引き §3.1）。

## 3. 閉域網

インターネットにつながらない網（自治体の LGWAN など）では、本体の手引きの §6 に従う。公開データはファイルを渡して取り込み、白地図は作成済みの 2 つのファイルを取り込み、地図の検索の町字もファイルから作る（[日本の場所を探す](jp-search.md) §4）。
