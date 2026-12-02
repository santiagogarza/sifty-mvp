# Bengali (`bn`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **bn** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | bn | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | কাজ | A single to-do item. Counted as "#টি কাজ". |
| subtask | উপকাজ | A step inside a task. |
| capture (verb) | টুকে রাখা (button: টুকে রাখুন) | Quickly writing a task down. Noun: "টুকে রাখা" / "টুকে রাখার বক্স". |
| sift (verb / noun) | বাছাই করা / বাছাই | Sifty processing a task with AI. "Sifted" = বাছাই হয়েছে. Counted as "#টি বাছাই". |
| Today | আজ | List of what to do today (sidebar). |
| Focus | ফোকাস | Active list (sidebar). Widely used loanword; clearer than মনোযোগ as a list name. |
| Inbox | ইনবক্স | Unsorted tasks (sidebar). |
| Waiting | অপেক্ষায় | Delegated / blocked tasks (sidebar). "Waiting on you" = আপনার অপেক্ষায়. |
| Someday | কোনো একদিন | Maybe later (sidebar). |
| Done | সম্পন্ন | Completed tasks (sidebar). "Mark as done" = সম্পন্ন হিসেবে চিহ্নিত করুন. |
| Dropped | বাদ দেওয়া | Let-go tasks. |
| Decisions | সিদ্ধান্ত | Questions Sifty asks the user. |
| Memory | মেমরি | Facts Sifty remembers about the user. স্মৃতি reads as poetic/personal. |
| next action | পরবর্তী পদক্ষেপ | The very next physical step for a task. |
| due date | শেষ তারিখ | "Due today" = আজ শেষ তারিখ. "Overdue" = মেয়াদোত্তীর্ণ. |
| snooze | পিছিয়ে দেওয়া | Hide a task until later. "Snooze until" = পিছিয়ে দিন — কবে পর্যন্ত. |
| delegate | অন্যকে দেওয়া / হস্তান্তর | Hand a task to someone else. |
| priority / urgency / importance | অগ্রাধিকার / জরুরিতা / গুরুত্ব | |
| effort | পরিশ্রম | How long a task takes. |
| recurring / repeat | পুনরাবৃত্ত / পুনরাবৃত্তি | |
| plan (daily plan) | দৈনিক পরিকল্পনা | Sifty's ordering of today's tasks. Re-plan = আবার পরিকল্পনা. |
| weekly review | সাপ্তাহিক পর্যালোচনা | |
| digest | সারসংক্ষেপ | Summary email. |
| invite code | আমন্ত্রণ কোড | |
| trial | ট্রায়াল | Free Pro period. "Pro trial" = Pro ট্রায়াল. |
| sign in / sign up / sign out | সাইন ইন / অ্যাকাউন্ট খুলুন (সাইন আপ) / সাইন আউট | Standard in Bengali software. |
| settings | সেটিংস | |
| billing | বিলিং | |
| subscription | সাবস্ক্রিপশন | |
| Free (tier) | ফ্রি | |
| Creator (tier) | ক্রিয়েটর | |
| label | লেবেল | |
| starter labels: Example / Personal / Work / Writing / Admin / Errand | উদাহরণ / ব্যক্তিগত / অফিস / লেখা / প্রশাসনিক / বাইরের কাজ | "Work" is অফিস, not কাজ, which already means task. |
| board / list view | বোর্ড / তালিকা | |
| command palette | কমান্ড প্যালেট | |
| shortcut | শর্টকাট | |
| notification | নোটিফিকেশন | |
| account | অ্যাকাউন্ট | |
| password | পাসওয়ার্ড | |
| email | ইমেইল | |
| confidence | আস্থা | "Sifty confidence 80%" = Sifty-র আস্থা ৮০%. |

## Style

- Formality / register: polite "আপনি" with "-উন" imperatives (সংরক্ষণ করুন, বাতিল করুন), as in modern Bengali software (Google, Microsoft). Standard colloquial (চলিত) Bengali, not সাধু. Prefer common English loanwords already used in Bengali UIs (ইমেইল, সেটিংস, লিংক) over coined Sanskritised terms.
- Punctuation and quotation marks: দাঁড়ি (।) ends sentences; ? and ! as usual. Quotes “ ”. Keep the English em dash (—) and ellipsis (…). Possessive with Latin brand names uses a hyphen: Sifty-র, Pro-তে.
- Number, date, and time conventions (handled by `Intl`; note exceptions): `Intl` renders Bengali digits (০–৯). Counters take the classifier "টি" (৩টি কাজ); one and other plural branches are usually the same text.
- Words to avoid: transliterating product verbs ("সিফট করা", "ক্যাপচার করা"); সাধু forms (করিয়া, হইবে); অনুগ্রহপূর্বক (use অনুগ্রহ করে only when needed).
