import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// 画像（ラスタ）タイル（views/main/raster_tiles.tsx と、seed・PMTiles・自動のダイアログの画像の部分）
const RASTER_JA_JP = {
    // 形の選択（seed・PMTiles・自動・画像タイルの URL で共用）
    format: "形式",
    formats: {
        pbf: "ベクタ（MVT）",
        png: "PNG",
        webp: "WebP",
    },
    ratio: "解像度",
    ratio_standard: "標準",
    ratio_n: "@{n}x",
    colors: "色数",
    colors_full: "フルカラー",
    colors_n: "{n} 色",
    colors_hint: "色を減らすとファイルが小さくなります",
    raster_hint: "画像は保存したスタイルで描きます。スタイルを変えたら生成し直してください",
    // 一覧の列
    history_format: "形式",
    // 画像タイルの URL のダイアログ（レイヤのメニュー・地図の一覧のメニュー）
    url: {
        action: "画像タイルの URL",
        title: "画像タイルの URL：{name}",
        intro_layer: "XYZ の URL です。Leaflet・OpenLayers・QGIS などに貼ると、このレイヤを画像で重ねられます。認証なしで誰でも見られます。",
        intro_map: "この地図に重ねたレイヤ（背景地図を除く）を 1 枚にした画像の XYZ の URL です。認証なしで誰でも見られます。",
        copy: "コピー",
        copied: "コピーしました",
        loading: "読み込んでいます…",
        no_style: "この地図の画像はまだ作られていません。地図を保存すると作られます。",
        map_stale: "レイヤのデータを変えても、地図の画像は地図を保存するか「画像を更新」を押すまで前のままです。",
        refresh: "画像を更新",
        refreshed: "画像を更新しました。（URL はそのままです）",
        regenerate: "URL を作り直す",
        regenerate_confirm: "今の URL は使えなくなります。貼った先はすべて新しい URL に貼り替えが要ります。作り直しますか？",
        regenerated: "URL を作り直しました。",
        close: "閉じる",
    },
    // 地図の seed・書き出し（レイヤのダイアログを地図に使うときに差し替える文）
    map: {
        seed_intro: "地図「{name}」の画像タイルを、決めた範囲とズームで先に作っておきます。どのレイヤにも行の無いタイルは、その下のズームごと飛ばします。",
        whole: "地図全体",
        whole_hint: "置いたレイヤのデータの範囲を合わせた範囲です。（タイルサーバが始めるときに取得します）",
        seed_history: "この地図の seed",
        pmtiles_intro: "地図「{name}」の画像タイルを、決めたズームで PMTiles（1 ファイル）に書き出します。範囲は置いたレイヤのデータの範囲を合わせたものです。",
        pmtiles_history: "この地図の書き出し",
    },
    // ベクタを書き出せないレイヤ（テーブルのレイヤ）の PMTiles の書き出し
    pmtiles_intro_raster: "「{name}」の画像タイルを、決めたズームで PMTiles（1 ファイル）に書き出します。範囲はデータ全体です。",
    // 自動 seed・自動の書き出し
    auto_seed_raster: "画像も生成する",
    auto_seed_raster_hint: "キャッシュを作り直すときとスタイルを変えたときに、同じズームまで画像も生成します",
    auto_pmtiles_raster: "画像の PMTiles も書き出す",
    auto_pmtiles_raster_hint: "同じズーム・出力先に画像の PMTiles も書き出します。スタイルを変えたときは画像だけ書き出し直します",
    raster_latest: "最新の画像",
    // seed・書き出しの失敗（レイヤのダイアログの文に無いもの）
    errors: {
        no_style: "画像を描くためのスタイルがまだありません。（レイヤ・地図を保存すると作られます）",
        raster_disabled: "タイルサーバが画像を描けない構成です。",
        export_stale: "途中でスタイルかデータが変わりました。もう一度始めてください。",
        export_empty: "書き出すタイルがありませんでした。",
        export_too_large: "タイルの数が上限を超えます。ズームを狭めてください。",
        seed_empty: "置いたレイヤに行がありません。",
        not_owner: "地図の所有者か admin だけができます。",
        no_raster_style: "この地図の画像を作れません。（見えるレイヤが置かれていません）",
        raster_url_fixed: "URL に地図の uid を使う設定なので、作り直せません。",
        tile_server_unavailable: "タイルサーバに接続できません。",
        tile_server_error: "タイルサーバが受け付けませんでした。",
        failed: "できませんでした。",
    },
} satisfies DeepPartial<UiTexts["views"]["main"]["raster"]>

export default RASTER_JA_JP
