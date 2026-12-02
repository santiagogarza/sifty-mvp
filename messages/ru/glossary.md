# Russian (`ru`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **ru** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | ru | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. Not declined: «в Sifty», «от Sifty». |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | задача | A single to-do item. |
| subtask | подзадача | A step inside a task. |
| capture (verb) | записать | Quickly writing a task down. Button: «Записать». |
| capture (noun) | запись | The raw text the user typed: «Исходная запись». |
| sift (verb / noun) | разобрать / разбор | Sifty processing a task with AI. «1 разбор, 3 разбора, 5 разборов». Re-sift: «разобрать заново». Sifted: «разобрано». |
| Today | Сегодня | List of what to do today (sidebar). |
| Focus | Фокус | Active list (sidebar). Declined in running text: «в Фокусе», «из Фокуса». |
| Inbox | Входящие | Unsorted tasks (sidebar). Plural noun: «во Входящих», «из Входящих». |
| Waiting on | Ожидание | Delegated / blocked tasks (sidebar). «в Ожидании». |
| Someday | Когда-нибудь | Maybe later (sidebar). Indeclinable; use «в список «Когда-нибудь»» when needed. |
| Done | Готово | Completed tasks (sidebar). |
| Dropped | Отброшено | Let go, kept for reference. |
| Decisions | Решения | Questions Sifty asks the user. |
| Memory | Память | Facts Sifty remembers about the user. A single item: «заметка». |
| Waiting on you | Ждёт вашего ответа | Decisions eyebrow. |
| next action | следующий шаг | The very next physical step for a task. |
| due date | срок | «Срок: пт, 16 окт.»; «просрочено» for overdue. |
| snooze | отложить | Hide a task until later. «Отложено до …». |
| delegate | поручить | Hand a task to someone else. Field label «Исполнитель». |
| priority / urgency / importance | приоритет / срочность / важность | |
| effort | трудоёмкость | How long a task takes. |
| recurring / repeat | повторяющаяся / повторять | «Повторяется еженедельно». |
| plan (daily plan) | план на день | Sifty's ordering of today's tasks. Verb: «спланировать», re-plan «перепланировать». |
| weekly review | обзор недели | |
| digest | сводка | Summary email. |
| invite code | код приглашения | |
| trial | пробный период | Free Pro period. «Пробный Pro». |
| sign in / sign up / sign out | войти / создать аккаунт / выйти | Noun: «вход». |
| settings | Настройки | |
| label | метка | |
| board | доска | Board view; «колонка» for a column. |
| list view / board view | список / доска | |
| command palette | палитра команд | |
| rationale | обоснование | «Обоснование ИИ». |
| confidence | уверенность | |
| agent brief | бриф для агента | |
| AI | ИИ | In running text. Keep «AI Gateway», «AI_TRANSPORT» as identifiers. |
| billing | Оплата | Settings → Оплата. |
| Free / Pro / Creator (tiers) | Бесплатный / Pro / Создатель | |
| quiet hours | тихие часы | |
| fair-use cap | лимит добросовестного использования | |
| connectors | интеграции | Email, calendar, tool connections. |
| autonomous execution | автономное выполнение | |
| rolling out | скоро | Badge on features being built. |

## Style

- Formality / register: «вы» (lowercase), friendly and plain, the way a
  Russian product team writes. Imperatives in the «вы» form on actions
  («Сохранить» infinitive for buttons, «Нажмите» in instructions).
- Punctuation and quotation marks: «ёлочки» for quotes, „лапки“ inside them;
  em dash with spaces ( — ); ellipsis character (…). Always write ё.
- Case agreement: placeholders that hold a list name, date, or weekday are
  in the nominative, so put them after a colon or inside «…» with a noun
  («в список «{status}»», «Срок: {day}») rather than declining them.
- Plurals: one / few / many / other. `one` also covers 21, 31…, so a literal
  «Одно …» goes in an `=1` branch, with `one {# …}` beside it.
- Number, date, and time conventions (handled by `Intl`; note exceptions):
  none. Times like «9:00» in example copy use the 24-hour clock.
- Words to avoid: «таска», «сифтить», «инбокс», «кэпчур» and other
  anglicisms for product verbs; «Пожалуйста» on buttons.
