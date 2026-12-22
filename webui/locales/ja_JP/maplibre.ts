import type { DeepPartial, UiTexts } from "kazamap-plugin-api"

/**
 * maplibre の部品の文言（Map の locale。キーは maplibre-gl の src/ui/default_locale.ts）。
 * 使っている部品（拡大・縮小・コンパス・縮尺・地図の読み上げ名）の分だけ。言語を替えたときに前の言語の文言が残らないよう、どの言語も同じキーを全部持つ
 */
const MAPLIBRE_JA_JP = {
    "Map.Title": "地図",
    "NavigationControl.ZoomIn": "拡大",
    "NavigationControl.ZoomOut": "縮小",
    "NavigationControl.ResetBearing": "ドラッグで回転・押すと北向き・真上からに戻す",
    "ScaleControl.Meters": "m",
    "ScaleControl.Kilometers": "km",
} satisfies DeepPartial<UiTexts["maplibre"]>

export default MAPLIBRE_JA_JP
