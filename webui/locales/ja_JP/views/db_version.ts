import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

const DB_VERSION_JA_JP = {
    title: "データベースのバージョンが合いません",
    reasons: {
        db_version_too_new: "データベースが、このサーバより新しいバージョンで作られています。\n古いサーバでは使えません。管理者に、サーバを新しいバージョンに上げるよう伝えてください。",
        db_version_outdated: "データベースの更新（migrate）が済んでいません。\n管理者に、migrate を実行するよう伝えてください。",
        db_version_incomplete: "データベースの更新（migrate）が途中で止まっています。\n管理者に確認を依頼してください。",
        db_version_uninitialized: "接続先のデータベースに kazamap の管理用のテーブルがありません。\n管理者に、接続先の設定を確認するよう伝えてください。",
    } as Record<string, string>,
    /** 管理ユーザと普段のユーザを分けた構成でバージョンが古いとき（起動時には上がらない）。下にコマンドを出す */
    suUserUpgrade: "データベースの更新（migrate）が済んでいません。\nこの構成では起動時に自動では上がりません。管理者に、DB 管理ユーザで次のコマンドを実行するよう伝えてください。",
    suUserPlaceholder: "<DB 管理ユーザ>",
    versions: "データベース：{db} ／ サーバ：{api}",
    reload: "再読み込み",
    /** 起動中の待ち画面（views/startup.tsx）。普段は一瞬で過ぎる */
    startup: {
        phases: {
            session: "ログイン状態を確認しています",
            connecting: "サーバに接続しています",
            env: "設定を読み込んでいます",
        },
        /** 15 秒たっても進まないとき。裏では読み直しを続けている */
        timeout: {
            title: "サーバに接続できませんでした",
            body: "サーバが起動中か、ネットワークに問題があるかもしれません。\nこのまま接続を試み続けます。",
            reload: "再読み込み",
        },
    },
    /** DB の接続先の変更のあいだ（api の DbSwitchGateway の 503）。終われば自動で読み直す */
    switching: {
        title: "データベースの接続先を切り替えています",
        body: "管理者がデータベースの接続先を切り替えています。\n終わると自動で画面を読み直します。",
    },
} satisfies DeepPartial<UiTexts["views"]["dbVersion"]>

export default DB_VERSION_JA_JP
