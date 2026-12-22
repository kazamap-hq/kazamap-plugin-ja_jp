// Normalizer for Japanese values (NormalizerDef).
// Runs as DuckDB SQL macros (the same SQL in the server's read.ts and the web UI preview). The JS version is used for web UI guessing, sample display and golden tests.
// - ja_jp.date_ja: wareki / year-month-day -> YYYY-MM-DD. Old IDs date_ja and jp.date_ja are read as aliases.
import type { NormalizerDef } from "kazamap-plugin-api"
import { JA_JP_ERAS } from "./eras"

/** DuckDB string literal (as in standard SQL, backslash is not special). */
const lit = (s: string) => `'${s.replaceAll("'", "''")}'`

/** Full-width -> half-width (same table as the core half_width: U+FF01..FF5E -> ASCII, U+3000 -> space). Packs do not import core functions, so it is duplicated here. */
const FULL_WIDTH = Array.from({ length: 94 }, (_v, i) => String.fromCharCode(0xff01 + i)).join("") + "　"
const HALF_WIDTH = Array.from({ length: 94 }, (_v, i) => String.fromCharCode(0x21 + i)).join("") + " "
const halfWidth = (s: string) => s.replace(/[！-～　]/g, c => HALF_WIDTH[FULL_WIDTH.indexOf(c)])

/**
 * The year before an era's first year (Reiwa 1 = 2019). Built from the era table (eras.ts, shared with date formats): short form (g) and full name (ggg).
 * date_ja does not validate era ranges (Heisei 32 -> 2020).
 */
const ERA_BASES: Record<string, number> = Object.fromEntries(JA_JP_ERAS.flatMap(e => [e.names[2], e.names[0]].map(n => [n, Number(e.start.slice(0, 4)) - 1])))
/** Wareki (era name or letter, year or the first-year word, month, day; e.g. R5.4.1, H31/4/30). Written so that RE2 and JS give the same meaning. */
const ERA_RE_SRC = "(明治|大正|昭和|平成|令和|[MTSHRmtshr])\\s*(元|[0-9]{1,2})\\s*[年./-]\\s*([0-9]{1,2})\\s*[月./-]\\s*([0-9]{1,2})\\s*日?"
/** Gregorian year-month-day (e.g. 2023/4/1, 2023.4.1, with or without kanji units). */
const YMD_RE_SRC = "([0-9]{4})\\s*[年./-]\\s*([0-9]{1,2})\\s*[月./-]\\s*([0-9]{1,2})\\s*日?"
/**
 * Time after the date (hour, minute, second with kanji units or colons, e.g. 13:30:05; the gap after the date is whitespace, T or nothing). Matched against the rest of the date part with whitespace removed.
 * Captures hour, minute and second (empty when missing). An empty rest means date only. AM/PM words are not read.
 * One regex for date and time would risk ReDoS through adjacent \s*, so the date is taken first, and the time is matched after removing whitespace, without \s or *.
 */
const TIME_RE_SRC = "(?:T?([0-9]{1,2})[時:]([0-9]{1,2})?[分:]?([0-9]{1,2})?秒?)?"
const ERA_RE = new RegExp(`^${ERA_RE_SRC}`)
const YMD_RE = new RegExp(`^${YMD_RE_SRC}`)
const TIME_RE = new RegExp(`^${TIME_RE_SRC}$`)

/** The time left after the date part (m). null if it does not match (date only gives empty hour, minute and second). */
const timeAfter = (t: string, m: RegExpExecArray | null) => m ? TIME_RE.exec(t.slice(m[0].length).replace(/\s/g, "")) : null

const pad = (n: number, w: number) => String(n).padStart(w, "0")

/** Time part (hour, minute, second; empty hour means date only) -> " HH:MM:SS". */
const timePart = (h: string | undefined, mi: string | undefined, sec: string | undefined) =>
    h ? ` ${pad(Number(h), 2)}:${pad(Number(mi || 0), 2)}:${pad(Number(sec || 0), 2)}` : ""

/**
 * Wareki / year-month-day -> YYYY-MM-DD, or YYYY-MM-DD HH:MM:SS when a time is present (input that fits no form is returned with whitespace removed; empty gives null; convertibility is known from the cast).
 * A value with a time put into a date column keeps only the date (DuckDB CAST AS DATE).
 */
export const NormalizeDateJa = (s: string): string | null => {
    const t = halfWidth(s).trim()
    if (t === "") { return null }
    const era = ERA_RE.exec(t)
    const eraTime = timeAfter(t, era)
    if (era && eraTime) {
        const y = ERA_BASES[era[1].toUpperCase()] + (era[2] === "元" ? 1 : Number(era[2]))
        return `${pad(y, 4)}-${pad(Number(era[3]), 2)}-${pad(Number(era[4]), 2)}${timePart(eraTime[1], eraTime[2], eraTime[3])}`
    }
    const ymd = YMD_RE.exec(t)
    const ymdTime = timeAfter(t, ymd)
    return ymd && ymdTime ? `${ymd[1]}-${pad(Number(ymd[2]), 2)}-${pad(Number(ymd[3]), 2)}${timePart(ymdTime[1], ymdTime[2], ymdTime[3])}` : t
}

/** Whether the string is in the wareki form. */
export const LooksLikeDateJa = (s: string) => {
    const t = halfWidth(s).trim()
    return !!timeAfter(t, ERA_RE.exec(t)) || !!timeAfter(t, YMD_RE.exec(t))
}

export const DATE_JA: NormalizerDef = {
    id: "ja_jp.date_ja",
    aliases: ["date_ja", "jp.date_ja"],
    label: { ja_JP: "和暦・年月日を日付に", en_US: "Japanese era / Y年M月D日 to date" },
    hint: {
        ja_JP: "令和5年4月1日・R5.4.1・2023年4月1日 → 2023-04-01（型は日付に）・2023年4月1日 13時30分 → 2023-04-01 13:30:00（型は日時に）",
        en_US: "令和5年4月1日, R5.4.1, 2023年4月1日 → 2023-04-01 (date type), 2023年4月1日 13時30分 → 2023-04-01 13:30:00 (timestamp type)",
    },
    types: ["date", "timestamp", "timestamptz"],
    guessType: "date",
    looksLike: LooksLikeDateJa,
    apply: NormalizeDateJa,
    macros: [
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_half_width(s) AS translate(s, ${lit(FULL_WIDTH)}, ${lit(HALF_WIDTH)})`,
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_era_base(e) AS CASE upper(e) ${Object.entries(ERA_BASES).map(([k, v]) => `WHEN ${lit(k)} THEN ${v}`).join(" ")} END`,
        // Time (h, mi, s; empty string when missing). Without an hour it is date only.
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_time(p) AS CASE WHEN struct_extract(p, 'h') = '' THEN '' ELSE printf(' %02d:%02d:%02d',
            CAST(struct_extract(p, 'h') AS INTEGER), CAST(COALESCE(NULLIF(struct_extract(p, 'mi'), ''), '0') AS INTEGER),
            CAST(COALESCE(NULLIF(struct_extract(p, 's'), ''), '0') AS INTEGER)) END`,
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_era(p, q) AS printf('%04d-%02d-%02d',
            kz_ja_jp_era_base(struct_extract(p, 'e')) + CASE WHEN struct_extract(p, 'y') = '元' THEN 1 ELSE CAST(struct_extract(p, 'y') AS INTEGER) END,
            CAST(struct_extract(p, 'm') AS INTEGER), CAST(struct_extract(p, 'd') AS INTEGER)) || kz_ja_jp_date_ja_time(q)`,
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_ymd(p, q) AS printf('%s-%02d-%02d',
            struct_extract(p, 'y'), CAST(struct_extract(p, 'm') AS INTEGER), CAST(struct_extract(p, 'd') AS INTEGER)) || kz_ja_jp_date_ja_time(q)`,
        // The rest of the date part (whitespace removed; same as JS timeAfter). NULL if the input is not in a date form.
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_era_rest(t) AS CASE WHEN regexp_matches(t, ${lit(`^${ERA_RE_SRC}`)})
            THEN regexp_replace(substr(t, length(regexp_extract(t, ${lit(`^${ERA_RE_SRC}`)}, 0)) + 1), '\\s', '', 'g') END`,
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_ymd_rest(t) AS CASE WHEN regexp_matches(t, ${lit(`^${YMD_RE_SRC}`)})
            THEN regexp_replace(substr(t, length(regexp_extract(t, ${lit(`^${YMD_RE_SRC}`)}, 0)) + 1), '\\s', '', 'g') END`,
        `CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja_of(t) AS CASE
            WHEN t = '' THEN NULL
            WHEN regexp_full_match(kz_ja_jp_date_ja_era_rest(t), ${lit(TIME_RE_SRC)}) THEN kz_ja_jp_date_ja_era(
                regexp_extract(t, ${lit(`^${ERA_RE_SRC}`)}, ['e', 'y', 'm', 'd']), regexp_extract(kz_ja_jp_date_ja_era_rest(t), ${lit(TIME_RE_SRC)}, ['h', 'mi', 's']))
            WHEN regexp_full_match(kz_ja_jp_date_ja_ymd_rest(t), ${lit(TIME_RE_SRC)}) THEN kz_ja_jp_date_ja_ymd(
                regexp_extract(t, ${lit(`^${YMD_RE_SRC}`)}, ['y', 'm', 'd']), regexp_extract(kz_ja_jp_date_ja_ymd_rest(t), ${lit(TIME_RE_SRC)}, ['h', 'mi', 's']))
            ELSE t END`,
        "CREATE OR REPLACE TEMP MACRO kz_ja_jp_date_ja(s) AS kz_ja_jp_date_ja_of(trim(kz_ja_jp_half_width(s)))",
    ],
    sql: "kz_ja_jp_date_ja({value})",
    ai: "\"ja_jp.date_ja\" for Japanese era dates such as 令和5年4月1日 or R5.4.1, also with a time such as 2026年3月2日 13時30分 (date/timestamp types only; use a timestamp type when the values have a time; dates it cannot read (no year such as 4月1日, 2-digit years such as 23年4月1日) go to date_format instead)",
}

export const JA_JP_NORMALIZERS: NormalizerDef[] = [DATE_JA]
