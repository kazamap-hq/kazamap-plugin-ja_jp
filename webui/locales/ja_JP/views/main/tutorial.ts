import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// 初回チュートリアル（views/main/tutorial）。歩の文言は steps の id をキーにする。
// 用語の説明はしない（先生をしない）。どこを押せば何が始まるかだけを書く
const TUTORIAL_JA_JP = {
    menu: "チュートリアル",
    next: "次へ",
    back: "戻る",
    skip: "スキップ",
    done: "おわる",
    progress: "{n} / {total}",
    /** タブの名前（レールと同じ） */
    sections: { data: "データ", layers: "レイヤ", map: "地図", sql: "SQL" },
    /** 吹き出しの上の帯に出す、何の説明か（広い画面だけ）。section は {section}＝タブの名前 */
    groups: { intro: "はじめに", section: "「{section}」の画面", header: "右上のボタン" },
    ask_section: {
        title: "{section}の画面",
        body: "いま開いている「{section}」の画面の説明を見ますか？",
        yes: "見る",
        no: "飛ばす",
    },
    /** 見直しのとき、全体の説明から今のタブの説明へ飛ぶボタン */
    this_screen: "{section}の説明へ",
    more: {
        title: "ほかの画面",
        body: "ほかの画面の説明も続けて見ますか？",
        yes: "見る",
        no: "おわる",
    },
    steps: {
        welcome: {
            title: "kazamap へようこそ",
            body: "画面の使い方をひととおり案内します。Esc でいつでも抜けられます。",
        },
        about: {
            title: "kazamap でできること",
            body: "PostgreSQL（PostGIS）のテーブルを、そのまま地図にします。ファイルの取り込み・SQL・見た目の調整から、地図の共有・印刷・データの書き出しまで、ブラウザだけでできます。",
        },
        rail: {
            title: "画面の切り替え",
            body: "データ → レイヤ → 地図の順に並んでいます。テーブルに見た目を付けたものがレイヤ、レイヤを重ねて保存したものが地図です。",
        },
        data: {
            title: "データ",
            body: "DB のテーブルが並びます。行を押すと、中身をリストと地図で見られます。長押しで選ぶと、ほかのテーブルと地図に重ねて比べられます。",
        },
        scan: {
            title: "DB を読み直す",
            body: "PostgreSQL にあるテーブルをここに並べます。DB の側でテーブルや列を変えたときもこれを押します。",
        },
        import: {
            title: "ファイルや公開データからテーブルを作る",
            body: "CSV・Excel・Shapefile・GeoJSON などのファイルや URL のデータ、一覧から選ぶ公開データをテーブルにします。",
        },
        filter: {
            title: "テーブルを探す",
            body: "名前で絞り込み、スキーマごと・グループごとに並べ替えます。",
        },
        preview: {
            title: "地図で見る",
            body: "行にマウスを乗せると、その形がここに出ます。ヘッダの「地図を隠す」でリストを広く使えます。",
        },
        layers: {
            title: "レイヤ",
            body: "テーブルの地図や SQL で「レイヤとして保存」したものが並びます。人から共有されたレイヤもここです。押すと右の地図で見られます。長押しでいくつも選び、下の「地図にする」から地図に入れます。",
        },
        map: {
            title: "地図",
            body: "保存した地図が並びます。開くと、レイヤを重ねたり見た目を変えたりできます。",
        },
        new_map: {
            title: "新しい地図",
            body: "レイヤを重ねて名前を付けて保存します。リンクで共有したり、印刷したりできます。",
        },
        map_scope: {
            title: "地図の一覧",
            body: "自分の地図と、人から共有された地図を切り替えます。",
        },
        basemap: {
            title: "背景地図",
            body: "背景地図はここで切り替えます。向き・傾きはこの上のボタンで変えられます。",
        },
        sql: {
            title: "SQL",
            body: "SQL を書いて実行し、結果を「レイヤとして保存」でそのままレイヤにできます。",
        },
        ai: {
            title: "AI に頼む",
            body: "テーブルを探す・SQL を書く・取り込みの下書きなどを AI に頼めます。",
        },
        language: {
            title: "表示の言語",
            body: "画面の言語はここで切り替えます。",
        },
        finish: {
            title: "もう一度見るときは",
            body: "このアイコンのメニューの「チュートリアル」から、いつでも見直せます。マイページ（表示の設定・取り込みや書き出しの履歴・API キー）もここです。",
        },
    },
} satisfies DeepPartial<UiTexts["views"]["main"]["tutorial"]>

export default TUTORIAL_JA_JP
