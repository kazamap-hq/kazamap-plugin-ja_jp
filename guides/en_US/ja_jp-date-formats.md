# Japanese dates in imports

> For: anyone who imports files with Japanese dates (Japanese eras, `年月日`, `午後`, weekdays in kanji).
> What the Japanese language pack (ja_jp in the all_jp bundle) adds to the core guide "Date and time formats in imports" (date-formats). The Japanese version is in the same pack (`guides/ja_JP/ja_jp-date-formats.md`). **Keep the section numbers the same in every translation.**

---

## 1. Words for the date format symbols

| Symbol | What ja_jp adds | Example |
|---|---|---|
| `g` / `gg` / `ggg` | the Japanese eras, short to long: Meiji `M`・`明`・`明治`, Taishō `T`・`大`・`大正`, Shōwa `S`・`昭`・`昭和`, Heisei `H`・`平`・`平成`, Reiwa `R`・`令`・`令和` | `R`, `令`, `令和` |
| `e` | the year of the era. `元` is the first year | `5`, `元` |
| `a` | `午前` (AM), `午後` (PM) | `午後` |
| `E` … `EEEE` | weekdays `水`, `水曜`, `水曜日` (any number of letters reads all three) | `水` |

- A long-vowel mark between digits (`2023ー4ー1`) is read as `-`
- An era date outside its era does not match (`平成32年`, `平成31年5月1日`, `令和元年4月30日`). A pattern with only an era year (`ggge年`) is checked by year
- Numbers written in kanji (`四月一日`, `令和五年`) are not read; the only exception is `元`
- Dates up to Meiji 5 used the old lunar calendar; they are read as if they were Gregorian

## 2. Candidates offered on the import screen

The import screen offers these patterns for a column that looks like a Japanese date (you can still write your own):

- `yyyy年M月d日`, `yyyy年M月d日 H時m分`, `yyyy年M月d日 H:mm`, `yyyy年M月`, `M月d日`, `yy年M月d日`, `yy/M/d`
- `ggge年M月d日`, `ggge年M月d日 H時m分`, `ggge年M月`, `ggge年`, `ge.M.d`, `ge/M/d`, `ge-M-d`
- `yyyy/M/d a h:mm`, `yyyy年M月d日 ah時m分`, `yyyy年M月d日(E)`, `yyyy年M月d日(E) H:mm`

## 3. The value reading "Japanese era / Y年M月D日 to date"

Instead of a date format, a column can use the value reading `ja_jp.date_ja` (older plans call it `date_ja` or `jp.date_ja`). It reads `令和5年4月1日`, `R5.4.1`, `H31/4/30`, `令和元年5月1日` and `2023年4月1日` (with a time, `2023年4月1日 13時30分`) without a pattern. It does not check the range of an era (`平成32年` becomes 2020). It cannot be combined with a date format in the same column.
