# Urdu (`ur`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **ur** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | ur | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | کام (جمع: کام، کاموں) | A single to-do item. "ٹاسک" is avoided; کام reads naturally in every context. |
| subtask | ذیلی کام | A step inside a task. |
| capture (verb) | درج کرنا (بٹن: درج کریں) | Quickly writing a task down. Noun: اندراج (pl. اندراجات). |
| sift (verb / noun) | چھانٹنا / چھانٹی (جمع: چھانٹیاں) | Sifty processing a task with AI. "Sifted" = چھانٹا گیا; "re-sift" = دوبارہ چھانٹیں. |
| Today | آج | List of what to do today (sidebar). |
| Focus | توجہ | Active list (sidebar). "in Focus" = توجہ میں. |
| Inbox | ان باکس | Unsorted tasks (sidebar). Loanword in everyday Pakistani use. |
| Waiting | منتظر | Delegated / blocked tasks (sidebar). "Waiting on you" = آپ کے منتظر. |
| Someday | کسی دن | Maybe later (sidebar). |
| Done | مکمل | Completed tasks (sidebar). |
| Dropped | ترک شدہ | Let go, kept for reference. |
| Decisions | فیصلے | Questions Sifty asks the user. |
| Memory | یادداشت | Facts Sifty remembers about the user. |
| next action | اگلا قدم | The very next physical step for a task. |
| due date | آخری تاریخ | "Due {day}" = آخری تاریخ {day}; "overdue" = تاخیر شدہ / مقررہ وقت سے پیچھے. |
| snooze | مؤخر کرنا | Hide a task until later. |
| delegate | سپرد کرنا | Hand a task to someone else. |
| priority / urgency / importance | ترجیح / فوریت / اہمیت | |
| effort | محنت | How long a task takes. |
| recurring / repeat | بار بار / دہرانا | "Repeats daily" = روزانہ دہرایا جاتا ہے. |
| plan (daily plan) | روزانہ منصوبہ | Sifty's ordering of today's tasks. "Re-plan" = دوبارہ منصوبہ بنائیں. |
| weekly review | ہفتہ وار جائزہ | |
| morning plan | صبح کا منصوبہ | Morning digest. |
| digest | خلاصہ | Summary email. |
| reminder | یاد دہانی | |
| invite code | دعوتی کوڈ | |
| redeem | استعمال کرنا | For invite codes: کوڈ استعمال کریں. |
| trial | آزمائشی مدت | Free Pro period. "Pro trial" = Pro آزمائشی مدت. |
| Free (plan) | مفت | |
| Creator (tier) | تخلیق کار | |
| sign in / sign up / sign out | سائن ان / اکاؤنٹ بنائیں / سائن آؤٹ | Standard in Pakistani apps. |
| settings | ترتیبات | |
| billing | بلنگ | |
| notifications | اطلاعات | Push notification = اطلاع. |
| label | لیبل | |
| AI | AI | Kept in Latin; "AI agent" = AI ایجنٹ. |
| email | ای میل | |
| device | ڈیوائس | |
| session | سیشن | |
| command palette | کمانڈ پیلیٹ | |
| shortcut | شارٹ کٹ | |
| board / list view | بورڈ / فہرست | |
| confidence | اعتماد | |
| rationale | وجہ | "AI rationale" = AI کی وجہ. |
| brief (agent brief) | بریف | |
| fair-use cap | منصفانہ استعمال کی حد | |
| preference (memory kind) | پسند | Not ترجیح, which is reserved for priority. |

## Style

- Formality / register: polite آپ throughout, imperatives with ‑یں (کریں، دیکھیں). Everyday Pakistani Urdu; common English loanwords (ان باکس، ای میل، سائن ان، لیبل، ڈیوائس) where that is what people actually say, rather than heavy Persianized coinages.
- Punctuation and quotation marks: Urdu full stop ۔ , comma ، , question mark ؟ , semicolon ؛ . Quotes “ ” (the browser mirrors them). Keep the ellipsis … and the middle dot · as in English. No ASCII apostrophes (they are ICU escape characters).
- Number, date, and time conventions (handled by `Intl`; note exceptions): `ur` formats with Western digits (0–9), which is what Pakistani apps show. Never write digits into messages except where English does ("<10 منٹ", "1–3 گھنٹے").
- Words to avoid: "ٹاسک" (use کام), "سفٹ/سفٹنگ" (use چھانٹی), literal "پکڑنا" for capture (use درج کرنا), Hindi-leaning vocabulary.
