# Translating Sifty

Sifty ships in 11 languages with English as the source. This guide is for
translators filling in a locale and for developers adding copy.

| Code | Language | Direction | Status |
| --- | --- | --- | --- |
| `en` | English (source) | ltr | source |
| `es` | Español | ltr | complete |
| `zh-CN` | 简体中文 | ltr | in progress |
| `hi` | हिन्दी | ltr | in progress |
| `fr` | Français | ltr | in progress |
| `ar` | العربية (Modern Standard Arabic) | **rtl** | in progress |
| `bn` | বাংলা | ltr | in progress |
| `pt-BR` | Português (Brasil) | ltr | in progress |
| `ru` | Русский | ltr | in progress |
| `ur` | اردو | **rtl** | in progress |
| `id` | Bahasa Indonesia | ltr | in progress |

The live status is in each locale's `meta.json`; `pnpm i18n:check` prints a
progress table.

## How the language is chosen

Sifty uses [next-intl](https://next-intl.dev) without locale routing: URLs
don't change with the language. Per request, `lib/i18n/request.ts` picks the
first of:

1. `?lang=xx` on any URL (the middleware also stores it in the cookie, so a
   shared link opens in the language it names),
2. the `NEXT_LOCALE` cookie (set by the language switcher),
3. the account's saved language (`users.locale`, set by the switcher when
   signed in, so other devices and emails follow it),
4. the browser's `Accept-Language`,
5. English.

The language switcher is in the marketing header and footer, on every auth
page, in the app's top bar, on the 404 page, and under Settings → Language.
Emails and push notifications use the account's saved language (or the
language of the request that triggered them, e.g. sign-up).

## Where the catalogs live

```
messages/
  terms.json            brand and product terms that stay in English everywhere
  index.ts              generated registry (do not edit)
  en/<namespace>.json   English source of truth
  <locale>/
    <namespace>.json    your translations: exactly the English keys
    meta.json           status + per-locale allowlist (see below)
    glossary.md         agreed translations of product terms
    index.ts            generated (do not edit)
```

**Translators only edit files under `messages/<their-locale>/`.** Every
locale is independent, so translation PRs never conflict with each other.

Every `<locale>/<namespace>.json` starts as a copy of English. A value still
equal to English is untranslated; English is also the runtime fallback for
any key that's missing or empty, so a half-translated locale still renders.

| Namespace | What it covers |
| --- | --- |
| `common` | Shared actions, states, status and list names, plan tiers, dates, the language menu |
| `shell` | Sidebar, bottom nav, top bar, command palette, shortcuts, sync notice, 404 |
| `tasks` | Today / Focus / Inbox / Waiting / Someday / Done lists, board, empty states, welcome and plan cards |
| `taskDetail` | Capture dialog, task detail sheet, recurrence editor, pills |
| `decisions` | `/decisions`, decision links opened from email |
| `memory` | `/memory` |
| `settings` | `/settings`, sessions |
| `account` | Billing, notifications, invite redemption, admin costs, payment banner |
| `auth` | Sign in / up, password reset, auth errors |
| `marketing` | Landing, pricing, privacy, terms, site header/footer, share image, page titles |
| `emails` | Every email, the unsubscribe page, push notifications |
| `errors` | Error messages returned by the API (shown in toasts and forms) |
| `onboarding` | The three example tasks a new account starts with |

## Before you translate: the glossary

Open `messages/<locale>/glossary.md` and fill in the column for your
language first: one agreed word for task, capture, sift, each list name
(Today, Focus, Inbox…), and so on. Then use exactly those words everywhere.
`messages/es/glossary.md` is a filled-in example. Add rows whenever you
translate the same term twice.

## ICU message syntax

Messages use [ICU MessageFormat](https://next-intl.dev/docs/usage/messages).
Translate the words; keep everything in `{…}` and `<…>` structurally intact.

**Placeholders**: keep the name, move it wherever your grammar needs it.

```json
"greeting": "Hi {name},"            // en
"greeting": "Привет, {name}!"       // ru
"greeting": "مرحبًا {name}،"         // ar
```

**Rich-text tags**: translate the text inside, keep the tag names.

```json
"tips": "Press <b>C</b> anywhere to capture"
"tips": "Pulsa <b>C</b> en cualquier lugar para capturar"
```

**Plurals**: write every category your language uses. The check fails if
one is missing.

| Language | Categories you must write |
| --- | --- |
| en, es, fr, pt-BR, hi, bn, ur | `one`, `other` |
| ru | `one`, `few`, `many`, `other` |
| ar | `zero`, `one`, `two`, `few`, `many`, `other` |
| zh-CN, id | `other` |

```json
// en
"overdue": "{count, plural, one {# task is overdue} other {# tasks are overdue}}"
// ru: 1 задача, 3 задачи, 5 задач, 21 задача
"overdue": "{count, plural, one {# задача просрочена} few {# задачи просрочены} many {# задач просрочено} other {# задачи просрочены}}"
// ar: 0, 1, 2, 3–10, 11–99, 100+
"overdue": "{count, plural, zero {لا توجد مهام متأخرة} one {مهمة واحدة متأخرة} two {مهمتان متأخرتان} few {# مهام متأخرة} many {# مهمة متأخرة} other {# مهمة متأخرة}}"
// zh-CN
"overdue": "{count, plural, other {# 个任务已逾期}}"
```

`#` is the formatted number. Exact matches such as `=0 {Nothing}` are
optional extras and do **not** replace a category. You may also drop an
English `=0` branch if your language doesn't need it.

**Select** (`{tier, select, pro {…} other {…}}`): translate each branch;
don't rename the branch keys.

Never translate: placeholder names, tag names, branch keys, URLs, and the
terms in `messages/terms.json` (Sifty, Sifty Pro, Pro, Google, Stripe,
key names such as Esc and Shift…).

Dates, times, numbers, currency, lists ("a, b and c"), and relative times
("2 days ago") are formatted by `Intl` for your locale. You never write
them in a message, so there's nothing to translate there.

## Checking your locale

```bash
pnpm i18n:check --locale ru        # strict check of one locale
pnpm i18n:check --locale ar,ur     # several
pnpm i18n:check                    # what CI runs (part of pnpm lint)
```

`--locale` holds that locale to every rule even while other locales are
unfinished:

| Rule | Meaning | Fix |
| --- | --- | --- |
| `missing-key` | English has a key your file lacks | Run `pnpm i18n:sync`, then translate it |
| `extra-key` | Your file has a key English doesn't | Delete it (`pnpm i18n:sync` does this) |
| `empty` | Empty string | Translate it |
| `invalid-icu` | Syntax error (unbalanced `{}`, bad plural) | Fix the braces |
| `placeholder-mismatch` | A `{name}` or `<tag>` differs from English | Use the same names as English |
| `plural-categories` | A plural lacks a category your language needs | Add it (table above) |
| `identical-to-english` | Value is still the English text | Translate it, or allowlist it (below) |

Some strings are legitimately identical to English: a placeholder name like
"Santi", "<10 min", an internationally used word. List those keys in your
`meta.json`:

```json
{
  "status": "in-progress",
  "identical": ["auth.form.displayNamePlaceholder", "taskDetail.effort.hint.quick"]
}
```

Values made only of `terms.json` terms, placeholders, and punctuation
("Sifty Pro", "{count}") never need allowlisting.

**When your locale is finished**, set `"status": "complete"` in its
`meta.json` in the same PR. From then on CI (`pnpm lint`, `pnpm test`) holds
it to every rule, so later English changes can't silently leave it behind.
While `in-progress`, CI checks only structure (no empty values, valid ICU,
matching placeholders, no extra keys).

`complete` is also what releases the language to visitors. Only complete
locales are picked from a browser's `Accept-Language` and listed in hreflang
alternates and the sitemap (`messages/status.ts` reads every `meta.json`).
Production builds also list only complete locales (plus the active one) in
the language switcher. An in-progress locale is still reachable with
`?lang=<code>` anywhere, and in the switcher in local dev (or on a deployment
with `NEXT_PUBLIC_SIFTY_ALL_LOCALES=1`), so you can review it, but nobody
lands on it by accident.

## Seeing your work

```bash
pnpm install
SIFTY_DISABLE_AUTH=1 SIFTY_AI_OFFLINE=1 pnpm dev
```

No accounts or API keys needed. Open <http://localhost:3000/today?lang=ar>
(any code from the table). `?lang=` sticks via the cookie; use the language
menu (globe icon, top bar) to switch. Arabic and Urdu flip the whole layout
to right-to-left.

### Routes to screenshot

Signed-out pages (keyless dev is always signed in, so marketing and auth
pages render with a session; add `?lang=xx`):

| Route | What to check |
| --- | --- |
| `/pricing` | Plan cards, prices, FAQ, header and footer, language menu |
| `/privacy`, `/terms` | Long legal text |
| `/sign-in`, `/sign-up` | Forms, errors (submit empty / a wrong password) |
| `/forgot-password` | Reset request |
| `/some-missing-page` | 404 page |
| `/` | Landing page (redirects to `/today` when signed in; view it on a preview deploy while signed out) |

Signed-in app:

| Route | What to check |
| --- | --- |
| `/today` | Welcome card, plan card, task rows, top bar, sidebar |
| `/focus`, `/inbox`, `/waiting`, `/someday`, `/done` | Lists and their empty states |
| `/today` → press `c` | Capture dialog |
| `/today` → click a task | Task detail sheet (fields, effort, recurrence, Sifty's question) |
| `/decisions` | Decision cards, keyboard hints |
| `/memory` | Memory list and editor |
| `/settings` | Settings, language picker, sessions |
| `/settings/notifications` | Notification channels, schedule, quiet hours |
| `/settings/billing` | Plan summary, upgrade options |
| `/redeem` | Invite-code form (try `sifty-wrong` for an error) |
| `/today` → press `/` and `?` | Command palette, keyboard shortcuts |

Check in each screenshot: nothing still in English (other than glossary
terms), no text cut off or overlapping (translations run up to ~40% longer
than English, and layouts wrap rather than truncate), no empty boxes in
place of characters, and for `ar`/`ur` that the layout mirrors with
arrows pointing the reading direction.

Email copy is in `emails.json`; `tests/i18n/formatting.test.ts` shows how
to render a template in any locale.

## Language-specific notes

- **ar, ur**: the layout is mirrored automatically (`dir="rtl"` on
  `<html>`). Mix Latin terms (Sifty, Pro) freely; the browser orders them.
  Urdu renders in Noto Nastaliq Urdu with taller line height, so short
  strings are better than long ones.
- **hi, bn, ar, ur**: letter-spacing is turned off for these scripts; don't
  add spaces to imitate it.
- **zh-CN**: no spaces between words; use full-width punctuation (，。：).
  Plurals only need `other`.
- **ru**: four plural categories; verify 1, 3, 5, and 21 read correctly.
- **pt-BR**: Brazilian Portuguese (você), not European.
- **id**: plurals only need `other`; don't add `one`.
- Fonts for every script ship with the app (Noto fallbacks), so there's
  no setting to change.
- AI-written text (task titles Sifty rewrites, rationales, questions,
  daily-plan summaries) comes from the model, not the catalogs.
- `onboarding.labels` names the label chips a new account starts with
  (Example, Personal, Work…). They are seeded once, in the account's
  language at sign-up, and become the user's own labels; changing the
  catalog later doesn't rename existing ones. Keep them to one or two
  short words. "Cursor" is a brand label and is not translated.
- `shell.shortcuts.keys.click` is the mouse click in "Shift + click" on the
  shortcuts sheet (`?`). Keyboard key names (Shift, Esc, Ctrl) stay as
  printed on the keyboard.

## For developers

Client components:

```tsx
import { useTranslations } from "next-intl";

const t = useTranslations("tasks");
t("emptyInbox.title");
t("selected", { count: 3 });
t.rich("hint", { key: (chunks) => <kbd>{chunks}</kbd> });
```

Server components and `generateMetadata`: `getTranslations("ns")` from
`next-intl/server`. Code without a request scope (emails, push, seed data):
`translatorFor(locale, "ns")` and `formatterFor(locale)` from
`lib/i18n/translate`. Route handlers: `errorText(req, "key")` or
`apiError(req, "key", status)` from `lib/i18n/server`; they answer in the
requester's language. Server-sent mail and push resolve the language with
`recipientLocale({ userId })`.

Adding copy:

1. Add the key to `messages/en/<namespace>.json` (or a new namespace file).
2. Run `pnpm i18n:sync`. It copies new keys into every locale (as English,
   to be translated), removes deleted ones, keeps key order, and regenerates
   the `index.ts` files.
3. Add the Spanish translation. `es` is `complete`, so CI fails until it's
   translated or allowlisted.
4. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

Keys are type-checked against the English catalog, so a typo fails
`pnpm typecheck`.

What `pnpm i18n:check` scans for in `app/`, `components/` and
`lib/email/templates/` (machine-only routes such as cron and webhooks are
skipped):

- **hardcoded-text**: English in JSX text, user-facing attributes
  (`aria-label`, `title`, `placeholder`, `alt`, `label`…), toasts, and
  rendered string literals. Move it to a catalog. For text that isn't copy
  (an input format such as `sifty-…`), put `// i18n-ignore: reason` on the
  line above. Key names inside `<Kbd>` are exempt.
- **physical-css**: `ml-*`, `pr-*`, `left-*`, `text-left`, `rounded-l`,
  `border-r`, inline `marginLeft`… Use the logical forms (`ms-*`, `pe-*`,
  `start-*`, `text-start`, `rounded-s`, `border-e`) so RTL mirrors.
  `left-1/2` with `-translate-x-1/2` (centering) is allowed.

Directional icons (arrows, chevrons pointing forward or back, "sign out")
get `rtl:-scale-x-100` so they point the reading direction in Arabic and
Urdu. Logos, media, and icons with no direction (check, plus, sparkles)
are not flipped.

Rules:

- Never build sentences by concatenating fragments. Use one message with
  placeholders, `formatter.list()` for lists, and ICU plurals for counts.
- Dates and numbers: `useFormatter()` / `getFormatter()` / `formatterFor()`,
  with an explicit `timeZone` (the user's for task dates, `"UTC"` for
  billing days). Use `useDateCopy()` for relative days and "time ago", and
  `useTierCopy()` for plan names.
- Status names: `useTranslations("common.status")`, never
  `STATUS_META[s].label` (English, for AI prompts and logs).
- Don't truncate buttons or nav labels to a fixed width; let them wrap.
- Public pages pass `locale` to `pageMetadata()` (or use
  `localeAlternates()`), which emits the canonical URL and hreflang links
  for every locale.

Component tests wrap translated components with
`renderWithIntl(<C />, { locale: "es" })` from `tests/helpers/intl`.
