// Japanese translations of the texts the api sends or generates (mail, notifications, generated names, xlsx date formats).
// Keys and {...} placeholders are the same as MAIL_TEXTS, NOTIFY_TEXTS and NAME_TEXTS in api/src/manager/mail_texts.ts; keys not defined there are never used.

/** Mail texts: invitation, password reset, temporary password, test send. */
export const JA_JP_MAIL_TEXTS: Record<string, string> = {
    invite_subject: "[kazamap] 招待のお知らせ",
    invite_body: [
        "kazamap に招待されました。",
        "下のリンクを開いてパスワードを決めると、使い始められます。",
        "",
        "{url}",
        "",
        "リンクの期限は {days} 日で、1 回だけ使えます。",
        "心当たりが無ければ、このメールは無視してください。",
    ].join("\n"),
    reset_subject: "[kazamap] パスワードの再設定",
    reset_body: [
        "kazamap のパスワードの再設定を受け付けました。",
        "下のリンクを開いて、新しいパスワードを決めてください。",
        "",
        "{url}",
        "",
        "リンクの期限は {minutes} 分で、1 回だけ使えます。",
        "心当たりが無ければ、このメールは無視してください（パスワードは変わりません）。",
    ].join("\n"),
    temp_password_subject: "[kazamap] アカウントを作りました",
    temp_password_body: [
        "kazamap のアカウントを作りました。",
        "下の仮のパスワードでログインしてください。",
        "",
        "{url}",
        "メールアドレス：{email}",
        "仮のパスワード：{password}",
        "",
        "初めてログインしたときに、パスワードを変えてもらいます。",
        "ログインしたら、このメールは消してください。",
        "心当たりが無ければ、このメールは無視してください。",
    ].join("\n"),
    test_subject: "[kazamap] メールのテスト送信",
    test_body: "kazamap のメールの送信方法を確認するための送信です（{uid} が送りました）。",
}

/** Notification texts: scheduled import failed / disabled / recovered / routing changed, and the notification test send. */
export const JA_JP_NOTIFY_TEXTS: Record<string, string> = {
    test_title: "通知のテスト送信",
    test_text: "kazamap の通知の設定を確認するための送信です（{uid} が送りました）。",
    failed_title: "定期実行が失敗しました：{target}",
    disabled_title: "定期実行を止めました：{target}",
    recovered_title: "定期実行が回復しました：{target}",
    changed_title: "定期実行の振り分けが変わりました：{target}",
    target_whole: "{schema}（全体：{count} テーブル）",
    label_table: "テーブル",
    label_destination: "取り込み先",
    line_target: "{label}：{target}",
    line_source: "取り込み元：{source}",
    source_url: "URL（{host}）",
    line_reason: "理由：{error}",
    line_last_reason: "最後の理由：{error}",
    line_failures: "続けての失敗：{count} 回",
    line_failures_max: "続けての失敗：{count} 回（{max} 回で止めます）",
    line_import: "取り込み：{uid}",
    line_run: "実行：{uid}",
    line_failed_table: "失敗したテーブル：{table}（{error}）",
    line_new_table: "新しいテーブル：{table}（{files}）",
    line_unmatched: "取り込まなかったファイル：{files}（{reason}）",
    unmatched_no_table: "シナリオの読み込み設定に一致しない",
    unmatched_no_plan: "読み込み設定で取り込みを組めない：{message}",
    list_separator: "、",
    files_more: "{files} ほか {count}",
    disabled_failures: "{count} 回続けて失敗したので止めました。直したら画面から再開してください。",
    disabled_scenario_deleted: "参照していたシナリオ「{title}」が消されたので止めました。定期実行を作り直すか、API で別のシナリオを選び直すと再開できます。",
}

/** Generated names and headings: duplicate name, coordinate column names in data export, description of the public-link card. */
export const JA_JP_NAME_TEXTS: Record<string, string> = {
    copy_name: "{name}のコピー",
    latitude: "緯度",
    longitude: "経度",
    og_description_map: "kazamap で共有された地図",
    og_description_layer: "kazamap で共有されたレイヤ",
}

/** xlsx date formats in data export (Excel formatCode). Keys are the api's XLSX_DATE_TEXTS; the order is the one Japanese spreadsheet users expect. */
export const JA_JP_XLSX_DATES: Record<string, string> = {
    date: "yyyy/mm/dd",
    datetime: "yyyy/mm/dd\\ hh:mm:ss",
    datetime_ms: "yyyy/mm/dd\\ hh:mm:ss.000",
}
