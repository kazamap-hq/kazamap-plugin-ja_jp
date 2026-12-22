// Parses Japanese-style coordinates typed in the map search box. Returns null when it cannot read the input,
// so the core parser (decimal degrees, N/S/E/W, deg-min-sec symbols) handles it instead.
//
// Accepted forms (full-width and half-width alike, normalized with NFKC), in addition to the core forms:
// - Hemisphere words: "north latitude 35.68 east longitude 139.76" or just "north 35.68 east 139.76" written in kanji (south and west are negative)
// - Degrees/minutes/seconds written with the kanji units (minutes and seconds below 60)
// - The Japanese comma as a separator
// Input with no Japanese character is left to the core (null). Also null: out of range (lat +-90, lng +-180), not exactly two numbers, or unreadable characters.
import type { CoordinateParser } from "kazamap-plugin-api"

type Hemi = "N" | "S" | "E" | "W"
type Unit = "°" | "'" | "\"" | ""
type Token =
    | { t: "n", v: number, unit: Unit }
    | { t: "h", v: Hemi }
    | { t: "sep" }
interface Group { hemi: Hemi | null, parts: { v: number, unit: Unit }[] }

/** Characters of the Japanese notation (without any of them, the core parser is used). */
const JA_RE = /[北南東西緯経度分秒、]/

/** Input -> canonical symbols (degree sign, ' minute, " second; hemisphere as N S E W). */
const normalize = (raw: string): string => raw.normalize("NFKC").trim()
    .replace(/北緯/g, "N").replace(/南緯/g, "S").replace(/東経/g, "E").replace(/西経/g, "W")
    .replace(/北/g, "N").replace(/南/g, "S").replace(/東/g, "E").replace(/西/g, "W")
    .replace(/度|°|º|˚/g, "°")
    .replace(/′′|''|″|”|“|秒/g, "\"")
    .replace(/′|’|‘|`|´|分/g, "'")
    .replace(/_/g, " ")

// Whitespace is read only before each token: reading it on both sides would add match attempts on long runs of spaces (ReDoS risk).
const TOKEN_RE = /\s*(?:([NSEW])|(-?\d+(?:\.\d+)?)(?:\s*(°|'|"))?|([,、/;]))/iy

const tokenize = (s: string): Token[] | null => {
    const out: Token[] = []
    TOKEN_RE.lastIndex = 0
    while (TOKEN_RE.lastIndex < s.length) {
        const m = TOKEN_RE.exec(s)
        if (!m || m[0] === "") { return null }
        if (m[1]) { out.push({ t: "h", v: m[1].toUpperCase() as Hemi }) } else if (m[2] !== undefined) { out.push({ t: "n", v: Number(m[2]), unit: (m[3] ?? "") as Unit }) } else { out.push({ t: "sep" }) }
    }
    return out
}

/** Tokens -> one coordinate's groups (null unless there are exactly two). */
const group = (tokens: Token[]): Group[] | null => {
    const marked = tokens.some(t => t.t === "h" || (t.t === "n" && t.unit !== ""))
    const groups: Group[] = []
    if (!marked) {
        const nums: { v: number }[] = []
        for (const t of tokens) {
            if (t.t === "n") { nums.push({ v: t.v }) }
        }
        if (nums.length !== 2) { return null }
        return nums.map(n => ({ hemi: null, parts: [{ v: n.v, unit: "" as Unit }] }))
    }
    let cur: Group | null = null
    for (const t of tokens) {
        if (t.t === "sep") { cur = null; continue }
        if (t.t === "h") {
            if (cur && cur.parts.length > 0 && !cur.hemi) { cur.hemi = t.v; cur = null; continue }
            cur = { hemi: t.v, parts: [] }
            groups.push(cur)
            continue
        }
        // A number with a degree sign starts a new group if the previous group already has a number.
        if (!cur || (t.unit === "°" && cur.parts.length > 0) || cur.parts.length >= 3) {
            cur = { hemi: null, parts: [] }
            groups.push(cur)
        }
        cur.parts.push({ v: t.v, unit: t.unit })
    }
    return groups.length === 2 && groups.every(g => g.parts.length > 0) ? groups : null
}

/** Degrees/minutes/seconds group -> signed degrees. Minutes and seconds are below 60 and positive; south and west are negative when a hemisphere is given. */
const degrees = (g: Group): number | null => {
    let slot = 0
    const v: number[] = [0, 0, 0]
    const seen = new Set<number>()
    for (const p of g.parts) {
        const at = p.unit === "°" ? 0 : p.unit === "'" ? 1 : p.unit === "\"" ? 2 : slot
        if (at > 2 || seen.has(at) || (at > 0 && (p.v < 0 || p.v >= 60))) { return null }
        // The fraction is allowed only on the last unit (no minutes after a fractional degree).
        if (!Number.isInteger(p.v) && at < 2 && g.parts.length > at + 1) { return null }
        seen.add(at)
        v[at] = p.v
        slot = at + 1
    }
    if (!seen.has(0)) { return null }
    const sign = v[0] < 0 ? -1 : 1
    const deg = sign * (Math.abs(v[0]) + v[1] / 60 + v[2] / 3600)
    if (g.hemi) {
        if (v[0] < 0) { return null }
        return g.hemi === "S" || g.hemi === "W" ? -deg : deg
    }
    return deg
}

const axisOf = (g: Group): "lat" | "lng" | null => g.hemi === "N" || g.hemi === "S" ? "lat" : g.hemi === "E" || g.hemi === "W" ? "lng" : null

export const JA_JP_PARSE_COORDINATE: CoordinateParser = raw => {
    if (typeof raw !== "string" || raw.length > 128 || !JA_RE.test(raw.normalize("NFKC"))) { return null }
    const text = normalize(raw)
    // Postal codes and lot numbers (e.g. 100-0001, 1-2-3) are not coordinates.
    if (/\d-\d/.test(text)) { return null }
    const tokens = tokenize(text)
    if (!tokens) { return null }
    const groups = group(tokens)
    if (!groups) { return null }
    const values: number[] = []
    for (const g of groups) {
        const d = degrees(g)
        if (d === null || !Number.isFinite(d)) { return null }
        values.push(d)
    }
    const a = axisOf(groups[0])
    const b = axisOf(groups[1])
    let latIndex: number
    if (a && b) {
        if (a === b) { return null }
        latIndex = a === "lat" ? 0 : 1
    } else if (a || b) {
        latIndex = (a ?? b) === "lat" ? (a ? 0 : 1) : (a ? 1 : 0)
    } else {
        // No hemisphere: latitude comes first. If the first is beyond +-90 and the second is within +-90, longitude comes first.
        latIndex = Math.abs(values[0]) > 90 && Math.abs(values[1]) <= 90 ? 1 : 0
    }
    const lat = values[latIndex]
    const lng = values[1 - latIndex]
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) { return null }
    return { lng, lat }
}
