// Normalization of the reading (kana) used by the map search box.
// The api's name index (town blocks, masters) and the input check both use this through the core (shared/helpers/search_reading.ts).
//
// Steps: NFKC (half-width kana, combining voiced marks, full-width alphanumerics) -> hiragana -> katakana -> small kana to large kana
// (so prefix matching works on half-typed input) -> remove whitespace. The long vowel mark stays as is (not replaced by a vowel).
import type { SearchReadingDef } from "kazamap-plugin-api"

/** Small kana -> large kana (applied after unifying to katakana). */
const SMALL_KANA = new Map<string, string>([..."ァィゥェォッャュョヮヵヶ"].map((c, i) => [c, "アイウエオツヤユヨワカケ"[i]]))

/** Search key: full-width katakana, no whitespace. Non-kana characters stay as is (alphanumerics are NFKC-normalized and lowercased). */
const kanaKey = (s: string): string =>
    s.normalize("NFKC").toLowerCase().replace(/\s+/g, "")
        // Hiragana (U+3041 to U+3096) -> katakana (the code point shifts by 0x60).
        .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
        .replace(/[ァィゥェォッャュョヮヵヶ]/g, c => SMALL_KANA.get(c) ?? c)

export const JA_JP_READING: SearchReadingDef = {
    key: kanaKey,
    /** Whether the input is written only in reading characters (kana, long vowel mark, whitespace). If kanji or alphanumerics are mixed, only the name is searched. */
    isReading: s => /^[ァ-ヴー]+$/.test(kanaKey(s)),
}
