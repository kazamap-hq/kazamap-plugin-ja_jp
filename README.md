# kazamap-plugin-ja_jp

The Japanese language pack for [kazamap](https://github.com/kazamap-hq/kazamap), part of the bundle `kazamap-plugin-jp` (`plugins/all_jp/ja_jp`). The kazamap core is in English; this pack adds Japanese.

| What | Files |
|---|---|
| The screens in Japanese (`ja_JP`) | `webui/locales/ja_JP/` |
| The guides in Japanese, and `ja_jp-date-formats` (Japanese era and other date formats in imports, in English and Japanese) | `guides/ja_JP/`, `guides/en_US/` |
| Japanese names of the core's definitions (global layers, built-in basemaps, fonts, SRIDs), of countries and regions, and the mail, notifications, names the server makes, xlsx date formats and the comments of style export code | `shared/def_texts.ts`, `shared/countries.ts`, `shared/api_texts.ts`, `shared/index.ts` |
| Value reading: Japanese era dates (`令和6年4月1日`, `R6.4.1`) to `YYYY-MM-DD` (`ja_jp.date_ja`), the era table and date format candidates | `shared/normalize.ts`, `shared/eras.ts`, `shared/index.ts` |
| Map search: readings in kana (hiragana, katakana, half-width) and coordinates written as `北緯・東経` or in degrees, minutes and seconds | `shared/reading.ts`, `shared/coordinate.ts` |
| Encoding candidates: Shift_JIS and EUC-JP (Shapefiles without `.cpg`, CSV that is not UTF-8) | `shared/index.ts` |
| Words in tables: total and note rows, minus signs (`▲`, `△`), code columns, axis names (`経度`, `緯度`), `午前`/`午後`, weekdays | `shared/index.ts` |
| The screen font M PLUS Rounded 1c (from `@fontsource/m-plus-rounded-1c`) | `data/ui_fonts/` |
| Japanese translations of the core's READMEs (installation, stack, plugin API, writing packs) | `installation/`, `stack/`, `plugin-api/`, `docs/plugins/` |

The value readings, encodings and words are offered in import only while the region `jp` of the same bundle is chosen in setup (`regions` in `app.yaml`).

## Use

Clone the bundle `kazamap-plugin-jp` into kazamap's `plugins/all_jp` (see its README). Each person picks the screen language from the language button in the header.

## Check

From kazamap's `api` folder (kazamap's `plugin-api/README.md`):

```bash
cd kazamap/api && npx tsx ../plugin-api/check.ts ../plugins/all_jp/ja_jp --official && npx tsx ../plugin-api/harness/run.ts ../plugins/all_jp/ja_jp
```

## License

Apache-2.0 (the pack's code and texts). The screen font M PLUS Rounded 1c is under the SIL Open Font License 1.1 (`data/ui_fonts/OFL.txt`).
