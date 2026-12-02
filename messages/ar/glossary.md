# Arabic (Modern Standard) (`ar`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **ar** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | ar | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | مهمة (ج. مهام) | A single to-do item. |
| subtask | مهمة فرعية (ج. مهام فرعية) | A step inside a task. |
| capture (verb) | دوِّن / تدوين | Quickly writing a task down. "Capture a task" = «دوِّن مهمة». A captured item = «ما دوَّنته» / «مهمة مدوَّنة»; "original capture" = «النص الأصلي». |
| sift (verb / noun) | فرز / يفرز / افرز | Sifty processing a task with AI. Countable noun: «عملية فرز» (# sifts = «# عملية فرز» etc.). "Sifted" = «مفروزة» / «تم الفرز»; "re-sift" = «إعادة الفرز» / «أعِد الفرز». |
| Today | اليوم | List of what to do today (sidebar). |
| Focus | التركيز | Active list (sidebar). "In Focus" = «في التركيز». |
| Inbox | الوارد | Unsorted tasks (sidebar). Short for «صندوق الوارد»; "Inbox zero" = «الوارد فارغ». |
| Waiting | قيد الانتظار | Delegated / blocked tasks (sidebar). Not «بانتظارك», which is "Waiting on you" (Decisions). |
| Someday | يومًا ما | Maybe later (sidebar). |
| Done | المُنجَزة (status: مُنجَز) | Completed tasks (sidebar). "Mark as done" = «وضع علامة كمُنجَزة». |
| Dropped | متروكة (status: متروك) | Let go, kept for reference. |
| Decisions | القرارات | Questions Sifty asks the user. |
| Waiting on you | بانتظارك | Decisions eyebrow / nav item. |
| Memory | الذاكرة | Facts Sifty remembers about the user. A single entry = «ذكرى» is avoided; use «ملاحظة» / «عنصر في الذاكرة». "Memories" (data) = «عناصر الذاكرة». |
| next action | الخطوة التالية | The very next physical step for a task. |
| due date | تاريخ الاستحقاق | "Due {day}" = «تستحق {day}»; "overdue" = «متأخرة». |
| snooze | تأجيل / أجِّل | Hide a task until later. |
| delegate | تفويض / فوِّض | Hand a task to someone else. |
| priority / urgency / importance | الأولوية / الإلحاح / الأهمية | "Urgent" = «عاجلة»; "Important" = «مهمة» (adj.). |
| effort | الجهد | How long a task takes. |
| recurring / repeat | متكررة / تكرار، تتكرر | |
| plan (daily plan) | خطة اليوم | Sifty's ordering of today's tasks. "Re-plan" = «إعادة التخطيط». "Morning plan" (email) = «خطة الصباح». |
| weekly review | المراجعة الأسبوعية | |
| digest | الملخص (رسائل الملخص) | Summary email. |
| reminder / due reminder | تذكير / تذكير الاستحقاق | |
| quiet hours | ساعات الهدوء | |
| invite code | رمز الدعوة | "Redeem" = «استخدام الرمز» / «استرداد». |
| trial | الفترة التجريبية | Free Pro period. "Pro trial" = «تجربة Pro». |
| Free (plan) | المجانية | «الخطة المجانية»; tier label «مجاني». |
| Creator (tier) | المُنشئ | Owner account. |
| sign in / sign up / sign out | تسجيل الدخول / إنشاء حساب / تسجيل الخروج | |
| settings | الإعدادات | |
| billing | الفوترة | |
| notifications / push | الإشعارات / الإشعارات الفورية | |
| label (tag) | تصنيف (ج. تصنيفات) | Starter labels: Example مثال · Personal شخصي · Work عمل · Writing كتابة · Admin إداري · Errand مهام خارجية. |
| board | اللوحة | Kanban board view. |
| command palette | لوحة الأوامر | |
| AI agent | وكيل ذكاء اصطناعي | "Agent brief" = «موجز للوكيل». |
| rationale | تعليل | "AI rationale" = «تعليل الذكاء الاصطناعي». |
| confidence | الثقة | |
| fair-use cap | حد الاستخدام العادل | |
| autonomous execution | التنفيذ الذاتي | |
| connectors | الموصِّلات | Integrations with email, calendar, tools. |
| session | جلسة | Signed-in device. |

## Style

- Formality / register: Modern Standard Arabic as used in Apple, Google, and
  Microsoft products. Address the user in the second person singular with
  imperatives for actions («دوِّن»، «احفظ»، «ألغِ»). Prefer neutral
  verbal nouns for buttons and menu items where gender would otherwise be
  forced («تسجيل الخروج»، «إضافة تصنيف»). Keep the friendly, plain tone of
  the English; don't inflate it into formal or literary Arabic.
- Punctuation and quotation marks: Arabic comma «،», semicolon «؛», and
  question mark «؟». Quotes are « » (guillemets). The ellipsis «…» is kept.
  Em dashes from English become «—» or are rephrased with «:» or «،».
- Number, date, and time conventions (handled by `Intl`; note exceptions):
  `Intl` for `ar` uses Western (Latin) digits in this runtime; don't hand-write
  digits in copy except fixed values from English (e.g. "30 days" in legal
  text, "iOS 16.4"). Plurals use all six categories: zero / one (واحد/ة) /
  two (dual, e.g. مهمتان) / few 3–10 (plural noun: # مهام) / many 11–99
  (singular accusative: # مهمةً → written # مهمة, # يومًا) / other 100+
  (singular genitive: # مهمة).
- Latin brand names (Sifty, Pro, Google, Stripe) stay in Latin script; the
  browser orders them. Don't add Arabic definite articles to them. Keep an
  Arabic word between two Latin names (e.g. the company name and Sifty in
  the footer) or bidi merges them into one left-to-right run.
- Bidi marks: after Arabic text, digits become "Arabic numbers" and a
  following `%`, a leading `+` detaches and flips («%20», «3+»).
  Put an invisible LEFT-TO-RIGHT MARK (U+200E) before the sign (and after
  `%`), as CLDR does: `{pct}\u200e%\u200e`, `\u200e+{count}`. Values from `Intl`
  (prices via `formatPrice`, dates, numbers) already carry these marks.
- Words to avoid: transliterations such as «تاسك» or «سيفت»; «يرجى» chains
  in every message (use it sparingly); «من فضلك» in buttons.
