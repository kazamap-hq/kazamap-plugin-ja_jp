import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// API キー（views/main/api_keys.tsx）
const API_KEYS_JA_JP = {
    title: "API キー",
    description: "スクリプトや cURL から kazamap の API を使うための鍵です。Authorization: Bearer で送ります。できることはあなたと同じです。（あなたの権限＝管理者／ユーザが変わればキーにもすぐに反映されます）\nDB のロールは、キーを作るときに選んだロール（選ばなければいまのロール）に固定されます。（一覧の「ロール」。後から切り替えてもキーは変わりません）\nただし、書き込みができるのは、キーを作るときに許可したキーだけです。（簡易モードでは「SQL」タブの書き込みクエリ、厳格モードでは行の編集・テーブルやレイヤの変更・取り込みなど）",
    /** 手引き docs/guide/mcp.md へのリンク */
    mcp_guide: "AI のクライアント（MCP）からこのキーで使う",
    load_failed: "API キーの一覧を読み込めませんでした。",
    empty: "API キーはまだありません。",
    /** システム設定の api_key.access で本人のロールが外れているとき */
    stopped: "管理者が API キーを止めています。新しいキーは作れず、作ってあるキーも使えません。（設定が戻ればまた使えます）\n作ってあるキーは下の一覧から失効できます。",
    columns: {
        label: "ラベル",
        prefix: "キー",
        role: "DB ロール",
        sql_write: "クエリでの書き込み",
        /** 厳格モード */
        write: "書き込み",
        created_at: "作成日",
        expires_at: "有効期限",
    },
    no_expiry: "無期限",
    role_default: "既定のロール",
    sql_write_on: "許可",
    sql_write_off: "—",
    sql_write_on_hint: "このキーでは SQL タブの書き込みを許可しています。（実際に書けるのは所有者も書けるときだけ）\n後から外せないので、止めるときはキーを失効してください。",
    write_on_hint: "このキーでは書き込みを許可しています。（行の編集・テーブルやレイヤの変更・取り込みなど。実際に書けるのはキーのロールで書けるものだけ）\n後から外せないので、止めるときはキーを失効してください。",
    revoke: "失効",
    revoke_confirm: "「{name}」を失効しますか？ このキーを使っているスクリプトは動かなくなります。元に戻せません。",
    revoke_ok: "失効する",
    form: {
        title: "新しいキー",
        label: "ラベル",
        label_hint: "何に使うキーか（例：seed のバッチ）",
        expires: "有効期限",
        expires_options: {
            "30m": "30 分",
            "6h": "6 時間",
            "1d": "1 日",
            "30d": "30 日",
            "90d": "90 日",
            "6mo": "6 か月",
            "1y": "1 年",
            none: "無期限",
        },
        role: "DB ロール",
        /** いまのロールが無い（簡易モード）とき、選ばない選択肢 */
        role_none: "なし（接続ロール）",
        submit: "発行",
        sql_write: "このキーで SQL タブの書き込みを許可",
        sql_write_hint: "INSERT・UPDATE・CREATE TABLE などを COMMIT できるキーになります。漏れると、kazamap のシステムの表まで書き換えられます。（admin にも上がれます）\n要るときだけ付けてください。この許可は後から外せません。止めるときはキーを失効してください。（失効するまで許可のままです）",
        write: "このキーで書き込みを許可",
        write_hint: "行の編集・テーブルやレイヤ・地図の変更・取り込みなどができるキーになります。（書けるのはキーのロールで書けるものだけ）\n許さないキーは読むことと下書きを置くことだけです。AI のクライアント（MCP）に渡すキーは、要るときだけ許可してください。この許可は後から外せません。止めるときはキーを失効してください。",
        limit: "持てるキーは {max} 本までです。使っていないキーを失効してください。",
    },
    issued: {
        title: "発行したキー",
        warning: "このキーはいま一度だけ表示します。閉じると、もう表示できません。安全な場所に控えてください。",
        copy: "コピー",
        copied: "コピーしました",
        example: "使い方の例（環境変数 {env} に入れたとき）",
    },
    owner: {
        title: "API キー：{name}",
        description: "この人の API キーです。ここでは失効だけできます。（発行は本人がマイページから）",
    },
    close: "閉じる",
    errors: {
        invalid_label: "ラベルが長すぎます。",
        invalid_role: "そのロールは使えません。",
        role_required: "いまのロールが無いのでキーを作れません。ロールの欄か画面の上でロールを選んでください。",
        invalid_expires_at: "有効期限が正しくありません。",
        invalid_sql_write: "書き込みの指定が正しくありません。",
        sql_write_not_allowed: "いま SQL タブで書き込めないので、書き込みを許可するキーは作れません。",
        too_many_keys: "持てるキーの数を超えています。使っていないキーを失効してください。",
        not_found: "キーが見つかりません。（もう失効しているかもしれません）",
        forbidden: "権限がありません。",
        api_key_not_allowed: "いまは API キーを作れません。（管理者が API キーを止めているか、API キーでログインしています）",
        local_admin_not_allowed: "サーバ管理用アカウント（local-admin）はキーを持てません。",
        system_error: "エラーが発生しました。",
    },
} satisfies DeepPartial<UiTexts["views"]["main"]["api_keys"]>

export default API_KEYS_JA_JP
