import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

const COMMON_JA_JP = {
    dialog: {
        title: {
            default: "確認",
            error: "エラー",
            prompt: "入力",
            progress: "処理中",
        },
        buttons: {
            ok: "OK",
            cancel: "キャンセル",
        }
    },
    /** 手引き（docs/guide。webui/src/guides）。画面からのリンクと、開いたダイアログ */
    guide: {
        review_word: "レビュー",
        link: "ガイド",
        link_section: "ガイド §{section}",
        titles: {
            "existing-db": "既存の PostgreSQL に入れる",
            "map-search": "地図で場所を検索する",
            mcp: "AI のクライアント（MCP）から kazamap を使う",
            "personal-settings": "マイページ（自分の設定）",
            "system-settings": "システム設定",
            "table-display-names": "テーブル・列の表示名とグループ",
        } as Record<string, string>,
        loading: "読み込んでいます…",
        failed: "ガイドを読み込めませんでした。",
        close: "閉じる",
        /** 前の章へ（手引きの中のリンクで移った後） */
        back: "戻る",
        /** アカウントメニューの項目（今の画面の章を開く） */
        menu: "ガイド",
    },
    /** 一覧の検索欄（components/search_field.tsx） */
    search: {
        clear: "検索をクリア",
    },
    /** webui と api のバージョンが合わない（components/build_mismatch.tsx） */
    build: {
        mismatch: "新しいバージョンが入りました。再読み込みしてください。",
        deployMismatch: "画面（{webui}）とサーバ（{api}）のバージョンが合いません。管理者に、同じバージョンのイメージにそろえるよう伝えてください。",
        reload: "再読み込み",
    },
    /** 言語の切り替え（components/languageSelector.tsx）の aria-label */
    language: "言語",
    /** 長い文を省く（components/clamp_text.tsx） */
    clamp: { more: "全部を見る", less: "省略表示" },
    /** エラーの報告（components/error_report.tsx） */
    errorReport: {
        area_failed: "表示できませんでした",
        area_hint: "この部分でエラーが起きました。ほかの部分はそのまま使えます。",
        retry: "再試行",
        close: "閉じる",
        number: "報告番号：{uid}",
        number_hint: "問題が続く場合は、この番号を管理者に伝えてください。",
        // 開発者に送る
        send: "開発者に送る",
        send_title: "エラーを開発者に送る",
        send_intro: "下の中身を kazamap の開発者に送ります。データの中身・名前・場所などは ‹…› に伏せてあります。送る前に確認してください。",
        loading: "送る中身を作っています…",
        payload_label: "送る中身",
        comment_label: "コメント（任意）",
        comment_hint: "何をしていたときに起きたか。個人情報やデータの中身は書かないでください。（このまま送られます）",
        // 取り込みの失敗だけ（どちらも既定オフ）
        with_origin: "出どころ（URL）を含める",
        with_origin_hint: "ホストとパスだけを送ります。（クエリは落とします。組織内のアドレスは送りません）",
        with_raw_message: "エラーメッセージをそのまま含める",
        with_raw_message_hint: "伏せずに、列名・値を含む文がそのまま送られます。",
        // AI にひとことの下書きを書かせる（送り先は会話と同じ＝最後に選んだもの → 組織のキー。1 回ごとに同意）
        ai_draft: "AI に下書きを書かせる",
        ai_draft_raw: "エラーメッセージ（列名・値を含む）も AI に渡す",
        ai_draft_consent_title: "AI に送る",
        ai_draft_consent: "送る中身（伏せた後のもの）とエラーメッセージ（伏せていません。列名・値を含みます）を「{target}」に送り、コメントの下書き（英語）を作成します。作成された文は、ここで編集してから送れます。",
        ai_draft_consent_masked: "送る中身（伏せた後のもの）を「{target}」に送り、コメントの下書き（英語）を作成します。作成された文は、ここで編集してから送れます。",
        ai_draft_consent_ok: "送る",
        ai_draft_running: "AI が書いています…",
        ai_draft_replace: "現在のコメントを AI の下書きで置き換えますか？",
        ai_draft_done: "AI の下書きを入れました。読んで直してから送ってください。",
        ai_draft_failed: "下書きを書けませんでした。{reason}",
        submit: "送る",
        sending: "送っています…",
        cancel: "キャンセル",
        sent: "送りました。受付番号：{receipt}",
        failed: "送れませんでした。中身をコピーして管理者に渡すか、GitHub の issue に貼ってください。",
        disabled: "管理者が、開発者に送ることを止めています。",
        expired: "送れる時間が過ぎました。報告番号を管理者に伝えてください。",
        changed: "中身が変わりました。もう一度確認してから送ってください。",
        copy: "中身をコピー",
        copied: "コピーしました",
        open_issue: "GitHub で issue を作る",
        issue_long: "（中身が長いので、コピーした中身をここに貼ってください）",
    },
    punct: {
        list: "・",
        paren: "（{text}）",
        label: "：",
        bullet: "・",
        range: "〜",
    },
    /** アプリ全体のエラーの画面（components/errorBoundary.tsx） */
    crash: {
        title: "予期しないエラーが発生しました",
        hint: "画面の再読み込みで復帰できる場合があります。問題が続く場合は管理者にお問い合わせください。",
        report: "問題が続く場合は、この番号を管理者に伝えてください。",
        number: "報告番号：",
        retry: "再試行",
        reload: "再読み込み",
        send: "開発者に送る",
        send_intro: "下の中身を kazamap の開発者に送ります。データの中身・名前・場所などは ‹…› に伏せてあります。送る前に確認してください。",
        comment: "コメント（任意）。個人情報やデータの中身は書かないでください。（このまま送られます）",
        loading: "送る中身を作っています…",
        submit: "送る",
        sending: "送っています…",
        sent: "送りました。受付番号：",
        failed: "送れませんでした。中身をコピーして管理者に渡すか、GitHub の issue に貼ってください。",
        disabled: "管理者が、開発者に送ることを止めています。",
        expired: "送れる時間が過ぎました。報告番号を管理者に伝えてください。",
        changed: "中身が変わりました。もう一度確認してから送ってください。",
        copy: "中身をコピー",
        copied: "コピーしました",
        open_issue: "GitHub で issue を作る",
        issue_long: "（中身が長いので、コピーした中身をここに貼ってください）",
    },
} satisfies DeepPartial<UiTexts>

export default COMMON_JA_JP
