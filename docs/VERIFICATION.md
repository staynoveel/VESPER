# Verification log

Run on 2026-12-27 on a clean copy (`npm ci`), Linux, Node 22, Chromium. Windows was not tested.

| Check | Result |
|---|---|
| npm audit, production packages | 0 known vulnerabilities |
| typecheck, lint, production build | passed |
| unit tests | 46 passed (46) |
| browser tests on the production build | 32 passed, 0 failed (two full runs) |

## Browser tests

- PASS 01 write once, find in week, day and month after reload and offline
- PASS 02 ink and entries survive all six layouts, undo and rotation
- PASS 03 counselor plan imported twice makes no duplicates; undo restores
- PASS 04 cancel only this Tuesday; the series and real study time stay
- PASS 05 late return: 60 usable minutes, 30 short, break kept, nothing auto-applied
- PASS 06 pasted text to cards: grounded, editable, reviewed offline, source link
- PASS 07 PDF pages 3 to 6 only; scan page reported
- PASS 08 wheel: four mixed entries, winner matches, cancel leaves plan alone
- PASS 09 focus: five planned, three attempted, one wrong, partial everywhere
- PASS 10 six languages keep date, id and status; no page errors
- PASS 11 sticker over a task: readable and tickable in Live; switching decoration off keeps the entry
- PASS 12 page theme override survives a notebook theme change
- PASS 13 transfer is not spending; budget uses expenses only
- PASS 14 undated pages and structure copies create no dated items
- PASS 15 one memory opens from calendar, album and jar; letter stays sealed
- PASS 16 backup restores into an emptied notebook
- PASS 17 planning guard shows one next action and keeps drafts
- PASS 18 no sideways overflow or unnamed controls at 1180x820
- PASS 18 no sideways overflow or unnamed controls at 1440x900
- PASS 18 no sideways overflow or unnamed controls at 360x780
- PASS 18 no sideways overflow or unnamed controls at 390x844
- PASS 18 no sideways overflow or unnamed controls at 768x1024
- PASS 19 moving a class by command: window stays a window
- PASS 20 tracker drafted from one sentence; blank days stay unknown
- PASS 21 stale preview is refreshed instead of overwriting
- PASS 22 kinds of day and tracker presets are drafts until saved
- PASS 23 multiple choice and true/false cards
- PASS 24 print keeps decoration once, hides tools and keeps RTL
- PASS 25 clash with a private calendar shows busy time, never the title
- PASS 26 theme from words previews first
- PASS 27 two-page view on a laptop: both pages keep readable columns
- PASS 28 on a phone a sticker stays in its own area while scrolling

Test 06 failed at first about half the time: it counted the highlighted source before the database read had finished. The test now waits for it. The app was not changed.

## Not tested

Windows, Safari, Firefox, real phones and tablets, a stylus, a microphone, installing the app, notifications, access from Iran, screen readers, and two devices. Arabic, Chinese, Japanese and Russian text has not been read by a native speaker. Visual comparison with the reference pages was by eye.
