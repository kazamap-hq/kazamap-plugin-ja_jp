// Japanese translations of core definitions (world-wide layer, built-in basemaps, fonts, SRIDs, datum groups).
// Shape is PackTexts.defs: kind -> definition id -> same shape as the definition, with only translatable fields as strings.
// Arrays are keyed by element id (scopes) or value, or follow the same order (notices, guide.steps).
// Not included: texts identical to English (Microsoft, GADM, ...), country names (countries.ts) and years such as 2020.
import type { PackDefTexts } from "kazamap-plugin-api"

export const JA_JP_DEF_TEXTS: PackDefTexts = {
    packs: {
        global: {
            name: "全世界",
        },
    },
    basemaps: {
        openfreemap_positron: {
            label: "OpenFreeMap（淡色）",
        },
        openfreemap_liberty: {
            label: "OpenFreeMap（標準）",
        },
        openfreemap_bright: {
            label: "OpenFreeMap（ブライト）",
        },
        openfreemap_dark: {
            label: "OpenFreeMap（ダーク）",
        },
        openfreemap_fiord: {
            label: "OpenFreeMap（フィヨルド）",
        },
        osm_dark: {
            label: "OpenStreetMap（ダーク）",
        },
        s2cloudless_2016: {
            label: "衛星写真（Sentinel-2 cloudless 2016）",
        },
    },
    fonts: {
        noto_sans: {
            label: "Noto Sans（多言語。漢字は繁体字の字形）",
        },
    },
    srids: {
        "4326": {
            label: "WGS84 緯度経度",
        },
        "3857": {
            label: "Web メルカトル",
        },
    },
    datumFamilies: {
        wgs84: {
            hint: "GPS や Web の地図の緯度経度。日本の世界測地系（JGD）の緯度経度とも、ほぼ同じ位置です。",
        },
    },
    codeKeys: {
        "global.iso3166_1": {
            label: "国の符号（ISO 3166-1）",
        },
    },
    grids: {
        "global.world_mesh": {
            label: "世界メッシュコード",
            hint: "世界メッシュコード（1 次〜6 次。6〜13 桁）からポリゴンを作ります。日本の標準地域メッシュの先頭に 2 桁を追加して世界に広げたものです。SRID は 4326 です。出典：ISO 24108-1 Annex B。",
        },
    },
    references: {
        "global.country": {
            label: "国",
        },
    },
    scenarioGroups: {
        "global.geoboundaries": {
            label: "geoBoundaries（William & Mary）",
        },
        "global.hdx": {
            label: "HDX（国連人道問題調整事務所）",
        },
        "global.worldpop": {
            label: "WorldPop（サウサンプトン大学）",
        },
    },
    scenarios: {
        "global.ne.admin0": {
            title: "国（1:1000 万）",
            hint: "国・属領の境界です（258 地物）。人口・GDP の推計、ISO の符号、国連の地域区分の列があります。",
            publisher: "Natural Earth（NACIS）",
            boundaryPolicy: "実効支配の線（その土地を実際に治めている側で引く）。係争地は Natural Earth の別の層（disputed areas）にあります",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "全世界で 1 つのファイルを取り、選んだ国の行だけを取り込みます。",
                    },
                },
            },
        },
        "global.ne.admin1": {
            title: "州・県（1:1000 万）",
            hint: "国の下の行政区画（州・県・省など。約 4,600 地物）です。ISO 3166-2・HASC の符号があります。区画の無い小さな国もあります。",
            publisher: "Natural Earth（NACIS）",
            boundaryPolicy: "実効支配の線（その土地を実際に治めている側で引く）。係争地は Natural Earth の別の層（disputed areas）にあります",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "全世界で 1 つのファイルを取り、選んだ国の行だけを取り込みます。",
                    },
                },
            },
        },
        "global.ne.places": {
            title: "都市（1:1000 万）",
            hint: "首都・主な都市・町の点です（約 7,300 地物）。人口の推計があります。",
            publisher: "Natural Earth（NACIS）",
            boundaryPolicy: "実効支配の線（その土地を実際に治めている側で引く）。係争地は Natural Earth の別の層（disputed areas）にあります",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "全世界で 1 つのファイルを取り、選んだ国の行だけを取り込みます。",
                    },
                },
            },
        },
        "global.gb.adm0": {
            title: "国の境界（ADM0・国ごと）",
            hint: "国ごとの詳しい国境です（Natural Earth より細かい）。",
            publisher: "geoBoundaries（William & Mary geoLab）",
            boundaryPolicy: "国ごとの元の出典の線（OpenStreetMap・各国の統計局・OCHA など）。係争地の扱いは出典ごとに違います",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典とライセンスが違います（! の印は条件を読む必要があるもの）。",
                    },
                },
            },
        },
        "global.gb.adm1": {
            title: "第 1 級の行政区画（ADM1：州・県など）",
            hint: "州・県・省などの境界です。",
            publisher: "geoBoundaries（William & Mary geoLab）",
            boundaryPolicy: "国ごとの元の出典の線（OpenStreetMap・各国の統計局・OCHA など）。係争地の扱いは出典ごとに違います",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典とライセンスが違います（! の印は条件を読む必要があるもの）。",
                    },
                },
            },
        },
        "global.gb.adm2": {
            title: "第 2 級の行政区画（ADM2：郡・市など）",
            hint: "郡・市などの境界です（国によって何に当たるかが違います）。",
            publisher: "geoBoundaries（William & Mary geoLab）",
            boundaryPolicy: "国ごとの元の出典の線（OpenStreetMap・各国の統計局・OCHA など）。係争地の扱いは出典ごとに違います",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典とライセンスが違います（! の印は条件を読む必要があるもの）。",
                    },
                },
            },
        },
        "global.gb.adm3": {
            title: "第 3 級の行政区画（ADM3）",
            hint: "国によって何に当たるかが違います。持っている国は限られます。",
            publisher: "geoBoundaries（William & Mary geoLab）",
            boundaryPolicy: "国ごとの元の出典の線（OpenStreetMap・各国の統計局・OCHA など）。係争地の扱いは出典ごとに違います",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典とライセンスが違います（! の印は条件を読む必要があるもの）。",
                    },
                },
            },
        },
        "global.gb.adm4": {
            title: "第 4 級の行政区画（ADM4）",
            hint: "持っている国は限られます。",
            publisher: "geoBoundaries（William & Mary geoLab）",
            boundaryPolicy: "国ごとの元の出典の線（OpenStreetMap・各国の統計局・OCHA など）。係争地の扱いは出典ごとに違います",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典とライセンスが違います（! の印は条件を読む必要があるもの）。",
                    },
                },
            },
        },
        "global.cod.adm0": {
            title: "COD-AB 国の境界（admin0・国ごと）",
            hint: "国ごとの国境です。",
            publisher: "国連人道問題調整事務所（OCHA）・各国の機関",
            boundaryPolicy: "国ごとに各国の政府などから OCHA が集めた線（人道支援の現場で国連の機関が共通に使うもの）",
            notices: [
                "境界・名前と地図上の表記は、国連による公式の承認・受け入れを意味しません（OCHA の注記）",
            ],
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典が違います（! の印は条件を読む必要があるもの）。大きさは国の全部の段の zip のものです。",
                    },
                },
            },
        },
        "global.cod.adm1": {
            title: "COD-AB 第 1 級の行政区画（admin1：州・県など）",
            hint: "州・県・省などの境界と P-code です。",
            publisher: "国連人道問題調整事務所（OCHA）・各国の機関",
            boundaryPolicy: "国ごとに各国の政府などから OCHA が集めた線（人道支援の現場で国連の機関が共通に使うもの）",
            notices: [
                "境界・名前と地図上の表記は、国連による公式の承認・受け入れを意味しません（OCHA の注記）",
            ],
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典が違います（! の印は条件を読む必要があるもの）。大きさは国の全部の段の zip のものです。",
                    },
                },
            },
        },
        "global.cod.adm2": {
            title: "COD-AB 第 2 級の行政区画（admin2：郡・市など）",
            hint: "郡・市などの境界と P-code です（国によって何に当たるかが違います）。",
            publisher: "国連人道問題調整事務所（OCHA）・各国の機関",
            boundaryPolicy: "国ごとに各国の政府などから OCHA が集めた線（人道支援の現場で国連の機関が共通に使うもの）",
            notices: [
                "境界・名前と地図上の表記は、国連による公式の承認・受け入れを意味しません（OCHA の注記）",
            ],
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典が違います（! の印は条件を読む必要があるもの）。大きさは国の全部の段の zip のものです。",
                    },
                },
            },
        },
        "global.cod.adm3": {
            title: "COD-AB 第 3 級の行政区画（admin3）",
            hint: "国によって何に当たるかが違います。持っている国は限られます。",
            publisher: "国連人道問題調整事務所（OCHA）・各国の機関",
            boundaryPolicy: "国ごとに各国の政府などから OCHA が集めた線（人道支援の現場で国連の機関が共通に使うもの）",
            notices: [
                "境界・名前と地図上の表記は、国連による公式の承認・受け入れを意味しません（OCHA の注記）",
            ],
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典が違います（! の印は条件を読む必要があるもの）。大きさは国の全部の段の zip のものです。",
                    },
                },
            },
        },
        "global.cod.adm4": {
            title: "COD-AB 第 4 級の行政区画（admin4）",
            hint: "持っている国は限られます。",
            publisher: "国連人道問題調整事務所（OCHA）・各国の機関",
            boundaryPolicy: "国ごとに各国の政府などから OCHA が集めた線（人道支援の現場で国連の機関が共通に使うもの）",
            notices: [
                "境界・名前と地図上の表記は、国連による公式の承認・受け入れを意味しません（OCHA の注記）",
            ],
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                        hint: "国ごとに元の出典が違います（! の印は条件を読む必要があるもの）。大きさは国の全部の段の zip のものです。",
                    },
                },
            },
        },
        "global.gadm.boundaries": {
            title: "行政区画（国ごと・全部の段）",
            hint: "全世界の国の行政区画（国〜第 5 級）です。非商用に限るので、ほかの用途は geoBoundaries・COD-AB を使ってください。",
            boundaryPolicy: "GADM の独自の線（国の境界は 1 本に決めている。係争地の扱いは GADM の判断）",
            guide: {
                steps: [
                    "https://gadm.org/download_country.html を開き、国を選ぶ",
                    "「Shapefile」を押して zip をダウンロードする（全部の段が入っています）",
                    "ダウンロードした zip をそのまま取り込み、段（gadm41_<国>_1.shp など）を選ぶ",
                ],
                file: "gadm41_<国の alpha-3>_shp.zip（展開しないで取り込む）",
                notes: [
                    "非商用の利用に限ります。許可なく再配布できません。kazamap のタイル・API で組織の外に出すと再配布にあたるおそれがあります",
                ],
            },
        },
        "global.worldpop.pop100m": {
            publisher: "WorldPop（サウサンプトン大学）",
            title: "人口（100 m・国ごと）",
            hint: "格子（約 100 m）ごとの推計人口（人）の画像です。人の住む建物の近くにだけ人口を配っています。",
            acquire: {
                scopes: {
                    country: {
                        label: "国・地域",
                    },
                    year: {
                        label: "年",
                        hint: "推計した年です（先の年は予測です）。",
                    },
                },
            },
        },
        "global.worldpop.pop1km": {
            publisher: "WorldPop（サウサンプトン大学）",
            title: "人口（1 km・全世界）",
            hint: "全世界の格子（約 1 km）ごとの推計人口（人）の画像です。国連の推計に合わせてあります。",
            acquire: {
                scopes: {
                    year: {
                        label: "年",
                        hint: "推計した年です（先の年は予測です）。",
                    },
                },
            },
        },
        "global.microsoft.buildings": {
            title: "建物の外形（全世界）",
            hint: "衛星画像から機械学習で抜き出した建物の外形です。高さ・確からしさは一部の建物だけにあります。",
            acquire: {
                scopes: {
                    tile: {
                        label: "タイル",
                        hint: "地図で取り込む場所のタイルを選んでください。",
                    },
                },
            },
        },
        "global.google.buildings": {
            title: "建物の外形（Open Buildings）",
            hint: "衛星画像から機械学習で抜き出した建物の外形です。アフリカ・南アジア・東南アジア・中南米・カリブだけです。",
            acquire: {
                scopes: {
                    tile: {
                        label: "タイル",
                        hint: "地図で取り込む場所のタイルを選んでください。",
                    },
                    license: {
                        label: "ライセンス",
                        hint: "どちらのライセンスで使うかを選んでください。",
                    },
                },
            },
        },
    },
}
