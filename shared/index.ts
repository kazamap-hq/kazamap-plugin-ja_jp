// Japanese language pack: value normalizers (wareki), word lists, encoding candidates, era table and date format candidates,
// guide translations (guides/ja_JP), and translations of code-example comments, core definitions, mail and notifications (texts).
// Formerly part of the jp region pack (inside the all_jp bundle).
import type { RegionPack } from "kazamap-plugin-api"
import { JA_JP_MAIL_TEXTS, JA_JP_NAME_TEXTS, JA_JP_NOTIFY_TEXTS, JA_JP_XLSX_DATES } from "./api_texts"
import { JA_JP_COUNTRIES, JA_JP_REGIONS } from "./countries"
import { JA_JP_DEF_TEXTS } from "./def_texts"
import { JA_JP_PARSE_COORDINATE } from "./coordinate"
import { JA_JP_ERAS } from "./eras"
import { JA_JP_NORMALIZERS } from "./normalize"
import { JA_JP_READING } from "./reading"

const pack: RegionPack = {
    normalizers: JA_JP_NORMALIZERS,
    words: {
        // Total rows and note rows (spreadsheets formatted for humans).
        totalRow: ["合計", "総計", "総合計", "計", "小計", "総数"],
        noteRowPatterns: ["[※＊]", "[(（]?\\s*注", "出典", "資料", "備考", "注記"],
        // Minus signs used in Japanese statistics and accounting.
        minusSigns: ["▲", "△"],
        // Code and number columns stay text even when they look numeric. Postal code, grid square, jis and mesh columns belong to the jp region pack.
        codeColumn: { substrings: ["コード", "番号", "ＩＤ"] },
        // Matches when the word is contained in a header such as "longitude (world geodetic system)" or "latitude of location".
        axis: {
            lon: { tokens: ["経度", "東経"], substrings: ["経度"] },
            lat: { tokens: ["緯度", "北緯"], substrings: ["緯度"] },
            x: { tokens: ["x座標"] },
            y: { tokens: ["y座標"] },
        },
        // Date format letter a (AM/PM).
        ampm: { am: ["午前"], pm: ["午後"] },
        // Date format letter E (weekdays, starting from Sunday).
        weekdays: ["日", "月", "火", "水", "木", "金", "土"].map(c => [c, `${c}曜`, `${c}曜日`]),
        // The year-one word for date format letter e.
        eraFirstYear: ["元"],
        // A long vowel mark between digits is read as a hyphen (normalizer hyphen and date formats).
        digitDashes: ["ー", "ｰ"],
        // Variants made equal when comparing an address with a municipality name (three spellings of "ga" in Kasumigaseki).
        addressVariants: [["ケ", "ヶ", "が"]],
    },
    // Reading (kana) and coordinate notation for the map search box (hemisphere words, degree-minute-second).
    reading: JA_JP_READING,
    parseCoordinate: JA_JP_PARSE_COORDINATE,
    // UI font for Japanese (woff2 files in data/ui_fonts/ come from @fontsource/m-plus-rounded-1c 5.3.0, OFL-1.1).
    uiFonts: [{ family: "M PLUS Rounded 1c", file: "data/ui_fonts/m-plus-rounded-1c.json", fallbacks: ["Hiragino Sans"] }],
    // Shapefiles without .cpg and CSVs that are not valid UTF-8 are Shift_JIS: the most common trap.
    encodings: ["shift_jis", "euc-jp"],
    // Era names for date formats (g, gg, ggg, e).
    eras: JA_JP_ERAS,
    // Date format candidates (kanji numerals are not offered).
    dateFormats: [
        "yyyy年M月d日", "yyyy年M月d日 H時m分", "yyyy年M月d日H時m分", "yyyy年M月d日 H:mm", "yyyy年M月",
        "ggge年M月d日", "ggge年M月d日 H時m分", "ggge年M月", "ggge年", "ge.M.d", "ge/M/d", "ge-M-d",
        "M月d日", "yy年M月d日", "yy/M/d", "yyyy/M/d a h:mm", "yyyy年M月d日 ah時m分",
        "yyyy年M月d日(E)", "yyyy年M月d日(E) H:mm", "yyyy年M月d日(E) H:mm:ss",
    ],
    texts: {
        ja_JP: {
            // Display names of core definitions, country and region names (the core itself is English only).
            defs: JA_JP_DEF_TEXTS,
            countries: JA_JP_COUNTRIES,
            regions: JA_JP_REGIONS,
            // Mail, notification and generated names of the api (the core itself is English only).
            mail: JA_JP_MAIL_TEXTS,
            notify: JA_JP_NOTIFY_TEXTS,
            names: JA_JP_NAME_TEXTS,
            // xlsx date formats in data export.
            xlsxDates: JA_JP_XLSX_DATES,
            // Comments in style export code examples (keys and {...} are CODE_TEXTS in shared/style/export/code.ts).
            styleExportCode: {
                title: "kazamap のスタイルの書き出し：{name}",
                title_unnamed: "kazamap のスタイルの書き出し",
                headers: "リクエストのヘッダ（タイルサーバの前段の認証など）：{api}",
                no_headers: "このパッケージにはリクエストのヘッダを付ける API がありません（タイルに要るなら maplibre_gl を使ってください）。",
                style_inline: "書き出した style（{kind} の style JSON）。別のファイルに分けることもできます。",
                style_file: "書き出した style（{kind} の style JSON）は {file} にあります。",
                flutter_asset: "{file} をアプリに置き、pubspec.yaml の flutter: assets: に書いてください。",
                rn_file: "{file} をこのファイルと同じ場所に置いてください。",
                token_setup: "runApp の前に 1 回呼んでください（アクセストークンは書き出しに入れていません）。",
                token: "アクセストークンは書き出しに入れていません。",
                older: "古いバージョン：{code}",
                rn_v10: "v10：{code}",
                carto_title: "{name}：kazamap から CartoCSS に書き出したもの（MapLibre の style の損失ありの近似）。Mapnik {version}",
                carto_sublayer: "{name} · サブレイヤ {n}（{id}）",
                carto_dropped: "外した {property}：{value}",
                carto_filter_removed: "filter から外した条件（描く地物が増えます）：{filter}",
            },
        },
    },
}

export default pack
