import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// 設定の項目の「？」（components/help_tip.tsx）。文は「選ぶと何が変わるか」だけを 1〜2 文で。用語の説明はしない（手引きへ回す）
const HELP_JA_JP = {
    /** 「？」のボタンの aria-label（{label} は項目名） */
    aria: "{label}の説明",
    /** 手引きの節を開くリンク */
    more: "詳細",
    texts: {
        "display.start_view": "ログインした直後と、左上のロゴを押したときに開く画面です。",
        "display.map_click": "「周囲も含める」にすると、細い線や小さな点も押しやすくなります。",
        "display.main_region": "地図を開いたときに初めに表示する範囲です。開いた後は自由に動かせます。",
        "my.display": "画面の見た目と、地図を開いたときの動きの設定です。",
        "my.security": "自分のログインのパスワードと、二段階認証の設定です。",
        "display.hints": "画面のあちこちに出る案内を、種類ごとに出すかどうかを選びます。切り替えると「次回から表示しない」にしたものも元に戻ります。",
    },
} satisfies DeepPartial<UiTexts["help"]>

export default HELP_JA_JP
