import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

// 地図とレイヤの共有のダイアログ（views/main/share_dialog.tsx）
const SHARE_JA_JP = {
    action: "共有…",
    title: {
        map: "地図の共有：{name}",
        layer: "レイヤの共有：{name}",
    },
    close: "閉じる",
    save: "共有を更新",
    saved: "共有を更新しました。",
    mode: {
        title: "共有する相手",
        none: "共有しない",
        all_view: "全員：閲覧",
        all_edit: "全員：編集",
        users: "選んで共有",
        all_help: "「全員」は、このサーバにログインしている人すべてです。",
        users_help: "相手ごとに閲覧か編集を決められます。",
    },
    all: {
        label: "ログインしている全員",
        help: "このサーバにログインしている人なら、だれでも開けます。",
    },
    access: {
        none: "共有しない",
        view: "閲覧",
        edit: "編集",
    },
    users: {
        title: "ユーザを選んで共有",
        add: "名前かメールアドレスで探す",
        recent: "最近共有した相手",
        min_length: "{n} 文字以上で探せます",
        none: "該当する人がいません",
        empty: "まだだれにも共有していません。",
        remove: "共有から削除",
        disabled: "停止中",
        unknown: "（見つかりません）",
        blocked_mark: "見られないレイヤがあります",
        role_required_mark: "ロールを選んでいないので見られません",
        // 厳格モードで使ってよいロールが 1 つも無い（本人は選べない）
        no_role_mark: "使えるロールが無いので見られません。（管理者がロールを割り当てると見られます）",
        // 簡易モード：いまは見えるが、選ぶロールによっては見られない
        role_required_mark_simple: "ロールを選んでいません。選ぶロールによっては見られません",
        unknown_mark: "共有できません。（利用停止中か、居ない人）\n外してください",
    },
    hide_sql: "SQL を見せない（複製もできません）",
    map_layers: "この地図に置いた所有者のレイヤ {n} 枚も閲覧で共有されます。（ほかの人のレイヤは、そのレイヤが共有されていない相手には見えません）",
    simple_mode: "相手には、あなたの権限で見えます。",
    role_required_users: "{n} 人は、ロールを選んでいないので見られません。（共有はできます。ロールを選ぶと見られます）",
    role_required_users_simple: "{n} 人は、ロールを選んでいません。選ぶロールによっては見られないことがあります。（共有はできます）",
    no_role_users: "{n} 人は、使えるロールが無いので見られません。（共有はできます。管理者がロールを割り当てると見られます）",
    blocked_users: "{n} 人は、いまのロールでは見られないレイヤがあります。（共有はできます。その人のロールを変えると見られます）",
    // 保存の前の確認（共有から削除する相手があるとき）
    removal_confirm_title: "共有から削除",
    removal_ok: "削除して保存",
    // 確認の本文は相手の名前だけ（タイルの URL の注意はダイアログの青い案内に出ている）
    removal_confirm: "{names} を共有から削除します。",
    removal_names_sep: "、",
    removal_more: "ほか {n} 人",
    removal: "共有から削除しても、すでに渡したタイルの URL は、レイヤを消すかキャッシュの期限まで読めます。",
    view_note: "閲覧：開く・保存した地図に置く・複製。編集：加えて名前・スタイル・タグを直せます。（地図では、置いたレイヤの構成も直せます）データは直せません。",
    // 一覧・開いた地図・レイヤの行
    shared: {
        owner: "{name} さんから",
        owner_unknown: "共有されたもの",
        // admin の一覧の「すべて」で、共有されていないほかの人のもの
        owned_by: "{name} さんの",
        owned_by_unknown: "ほかの人の",
        view: "閲覧のみ",
        edit: "編集できます",
    },
    scope: {
        map: { all: "すべて", mine: "保存した地図", shared: "共有された地図" },
        // 3 つ並ぶので短く
        layer: { all: "すべて", mine: "保存レイヤ", shared: "共有レイヤ" },
    },
    open_sql: "SQL を開く",
    open_sql_hint: "共有されたレイヤなので直せません。SQL を読み込み、保存するときは自分の新しいレイヤにします。",
    duplicate_failed: "複製できませんでした。",
    copy_save: "複製して保存",
    copy_save_hint: "閲覧だけで共有された地図です。保存するときは、保存した地図に複製します。",
    style_view_only: "閲覧だけで共有されたレイヤなので、スタイルは保存できません。地図に追加すると、その地図だけのスタイルにできます。",
    style_view_only_map: "閲覧だけで共有されたレイヤなので、元のレイヤには反映できません。",
    // 公開リンク（views/main/public_link_section.tsx・views/public_view）
    public_link: {
        title: "公開リンク",
        help: "リンクを知っている人は、ログインなしで見られます。（見るだけです）",
        create: "公開リンクを作る",
        copy: "コピー",
        copied: "コピーしました",
        copy_failed: "コピーできませんでした。",
        regenerate: "再作成",
        regenerate_confirm: "リンクを作り直すと、いまのリンクは開けなくなります。作り直しますか？",
        stop: "停止",
        stop_confirm: "公開リンクを停止すると、いまのリンクは開けなくなります。停止しますか？",
        // 止めるときのチェック（厳格モードだけ。48 F6d。既定は外れ）
        make_private_map: "この地図のレイヤのタイルを非公開に戻す（ほかの公開リンクで見せているものは除く）",
        make_private_layer: "このレイヤのタイルを非公開に戻す（ほかの公開リンクで見せているときは戻さない）",
        cancel: "キャンセル",
        another_origin: "ほかの URL から開く場合",
        disabled: "システム設定で公開リンクが止められています。新しく作れず、作ったリンクも開けません。",
        role_required: "厳格モードでは、システム設定で公開リンクに使うロールを決めると作れます。作ったリンクも、決めるまで開けません。",
        strict_note: "厳格モードでは、そのロールで読めるレイヤだけが見えます。",
        // リンクで見せるレイヤのタイルに載る列（48 F7c）
        readable_columns: "リンクを開いた人は、次の列の値を読めます。",
    },
    public_view: {
        loading: "読み込み中",
        not_found: "このリンクは開けません。止められたか、作り直されたかもしれません。",
        failed: "読み込めませんでした。しばらくしてからもう一度開いてください。",
        no_layers: "表示できるレイヤがありません。",
        layers: "レイヤ",
        legend: "凡例",
    },
    errors: {
        load_failed: "共有の状態を読めませんでした。",
        failed: "共有を更新できませんでした。",
        busy: "ほかで同時に共有が変わりました。もう一度開いてください。",
        unknown_user: "共有できない相手が含まれています。（利用停止中か、居ない人）\n赤く表示された相手を外してから、もう一度保存してください。",
        invalid_access: "権限の指定が正しくありません。",
        owner_as_user: "所有者は相手にできません。",
        public_link_disabled: "システム設定で公開リンクが止められています。",
        public_role_required: "厳格モードでは、システム設定で公開リンクに使うロールを決めてください。",
    },
} satisfies DeepPartial<UiTexts["views"]["main"]["share"]>

export default SHARE_JA_JP
