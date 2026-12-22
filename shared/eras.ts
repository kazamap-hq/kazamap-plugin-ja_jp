// Era table (gengo) for the date format letters g, gg, ggg and e in the core, and the source of ERA_BASES in the ja_jp.date_ja normalizer.
// - names are in the order g, gg, ggg (e.g. R, short kanji, full kanji). start is the first day of the era (Gregorian); the previous era ends the day before.
// - Meiji starts at 1868-01-01 so that Meiji dates that can appear in real data are importable. Dates up to Meiji 5 are on the old lunisolar calendar, so reading month and day as-is shifts the day.
import type { PackEra } from "kazamap-plugin-api"

export const JA_JP_ERAS: PackEra[] = [
    { names: ["M", "明", "明治"], start: "1868-01-01" },
    { names: ["T", "大", "大正"], start: "1912-07-30" },
    { names: ["S", "昭", "昭和"], start: "1926-12-25" },
    { names: ["H", "平", "平成"], start: "1989-01-08" },
    { names: ["R", "令", "令和"], start: "2019-05-01" },
]
