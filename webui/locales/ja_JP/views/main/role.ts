import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// いまのロール（画面の上の切り替え。Snowflake の USE ROLE と同じ）
const ROLE_JA_JP = {
    label: "ロール",
    none: "ロールなし",
    default_mark: "既定",
    // 厳格モードで db.yaml の roles にログイン接続が無いロール（メニューの行）
    not_configured_mark: "ログイン接続が未設定",
    use_default: "既定のロールに戻す",
    switch_confirm: "ロールを「{role}」に切り替えますか？ 見えるテーブル・地図が変わるので、開いている画面を読み直します。（保存していない変更は消えます）",
    switch_ai_running: "AI との会話が実行中です。中止して、実行しているツールが終わってから切り替えます。",
    switch_ok: "切り替える",
    switch_failed: "ロールを切り替えられませんでした。",
    hint: "いまのロールの権限でテーブル・地図・SQL を使います。",
    hint_strict: "厳格モードです。いまのロールの権限でテーブル・地図・SQL・取り込みを使います。",
    required: "ロールを選んでください。厳格モードでは、ロールが無いとテーブル・地図・SQL・取り込みを使えません。（管理者も）",
    required_unchosen: "ロールを選んでください。選ぶまでテーブル・地図・SQL・取り込みを使えません。",
    required_none: "使えるロールがありません。厳格モードでは、ロールが無いとテーブル・地図・SQL・取り込みを使えません。管理者にロールを付けてもらってください。",
    not_configured: "いまのロール「{role}」のログイン接続が設定されていないので、テーブル・地図・SQL・取り込みを使えません。管理者に伝えてください。",
    not_configured_admin: "いまのロール「{role}」のログイン接続が設定されていないので、テーブル・地図・SQL・取り込みを使えません。（管理者も）\napi と tile-server の db.yaml の roles に、このロールのログイン接続を追加してください。",
    not_configured_other: "ほかのロールに切り替えると使えます。（画面の上の「ロール」）",
    required_none_admin: "使えるロールがありません。厳格モードでは、ロールが無いとテーブル・地図・SQL・取り込みを使えません。（管理者も）\nユーザの管理の「使える DB ロールを変更」で自分にロールを付けて、画面の上で選んでください。",
} satisfies DeepPartial<UiTexts["views"]["main"]["role"]>

export default ROLE_JA_JP
