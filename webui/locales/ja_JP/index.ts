import MAPLIBRE_JA_JP from "./maplibre"
import COMMON_JA_JP from "./common"
import MAIN_JA_JP from "./views/main"
import LOGIN_JA_JP from "./views/login"
import DB_VERSION_JA_JP from "./views/db_version"
import SETUP_JA_JP from "./views/setup"
import HELP_JA_JP from "./help"
import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

/**
 * 画面の文言の日本語訳（本体の英語 webui/src/locales/en_US に重ねる。欠けたキーは英語で出る）。
 * 文字列（と文字列の配列）だけを書く（plugin-api/check.ts が判定する）。言語の名前・文字の向き・部品（MUI・grid・draw）の文言は本体が持つ
 */
const LOCALE_JA_JP = {
    /** maplibre の部品の文言（views/main/map_view.tsx） */
    maplibre: MAPLIBRE_JA_JP,
    /** 設定の項目の「？」（components/help_tip.tsx） */
    help: HELP_JA_JP,
    views: {
        main: MAIN_JA_JP,
        login: LOGIN_JA_JP,
        dbVersion: DB_VERSION_JA_JP,
        setup: SETUP_JA_JP,
    },
    ...COMMON_JA_JP,
} satisfies DeepPartial<UiTexts>

export default LOCALE_JA_JP
