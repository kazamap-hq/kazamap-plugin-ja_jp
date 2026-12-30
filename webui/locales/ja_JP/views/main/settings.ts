import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// 個人の表示の設定（views/main/settings.tsx）。保存はこの端末のブラウザだけ
const SETTINGS_JA_JP = {
    theme: {
        label: "テーマ",
        system: "OS に合わせる",
        light: "ライト",
        dark: "ダーク",
    },
    language: {
        label: "言語",
    },
    // 初期画面（ログインした直後・ロゴで開くセクション）
    start_view: {
        label: "初めに開く画面",
        data: "データ",
        map: "地図",
    },
    // 地図で地物をクリックしたときの当たり判定（manager/map_click.ts）
    map_click: {
        label: "地物をクリックできる範囲",
        point: "クリックした点だけ",
        around: "周囲も含める",
    },
    // 主の地域（地図の初めの表示の範囲。有効な地域が 2 つ以上のときだけ出す）
    region: {
        label: "メインの地域",
        default: "既定（管理者の設定。無ければ全世界）",
        global: "全世界",
    },
    hints: {
        label: "案内の表示",
        hint: "ヒント",
        constraint: "制約",
        dismiss: "次回から表示しない",
    },
} satisfies DeepPartial<UiTexts["views"]["main"]["settings"]>

export default SETTINGS_JA_JP
