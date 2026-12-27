# VESPER

A local-first digital planner: week, day, month and year pages you write on, in six languages. The app name is undecided; change it in Settings.

## اجرا روی ویندوز با VS Code

1. نسخهٔ LTS نود (22 یا بالاتر) را از nodejs.org نصب کن.
2. پوشه را در VS Code باز کن: **File > Open Folder**.
3. ترمینال را باز کن: **Terminal > New Terminal**.
4. این‌ها را به ترتیب بزن:

```
npm ci
npm run build
npm start
```

5. آدرس http://localhost:3000 را باز کن. حساب کاربری و کلید لازم نیست.

اگر PowerShell اجرای `npm` را به‌خاطر execution policy رد کرد، از فلش کنار `+` در ترمینال، **Command Prompt** را انتخاب کن.

برای کدنویسی `npm run dev` را بزن. نسخهٔ آفلاین فقط در حالت build و start فعال است.

**داده‌ها کجاست؟** فقط در همین مرورگر و همین آدرس. اگر پورت یا مرورگر را عوض کنی، دفتر خالی می‌بینی. پس از **Settings > Backup file** مرتب خروجی بگیر.

## English

Node 22+. `npm ci && npm run build && npm start`, then open http://localhost:3000.

| Command | Does |
|---|---|
| `npm run dev` | development server, no offline cache |
| `npm run typecheck`, `npm run lint`, `npm test` | static checks and unit tests |
| `npm run build` then `npm run e2e` | browser tests on the production build; needs Playwright (`npm i -D playwright` and `npx playwright install chromium`) |
| `npm run e2e -- 05` | only tests whose name contains `05` |

Shortcuts: `Ctrl+K` command, `/` search, `T` this week, `D W M Y` views, `P` pen, `V` hand, `Ctrl+Z` undo.

- `docs/FEATURES.csv`: every requirement with its real status
- `docs/CAPABILITIES.md`: what is connected and what is not
- `docs/VERIFICATION.md`: what was run and its result
- `docs/PROGRESS.md`: where to continue
- `docs/ARCHITECTURE.md`: data model and deviations from the brief
