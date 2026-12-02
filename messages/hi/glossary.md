# Hindi (`hi`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **hi** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | hi | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. Masculine in Hindi ("Sifty छाँटता है"). |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | टास्क | A single to-do item. Masculine; plural "टास्क" (no inflection). Use "काम" only in prose for "work". |
| subtask | सब-टास्क | A step inside a task. |
| capture (verb) | कैप्चर करना | Quickly writing a task down. Noun: कैप्चर. Button: "कैप्चर करें". |
| sift (verb / noun) | छाँटना / छँटाई | Sifty processing a task with AI. Verb forms: छाँटें, छाँटा गया, फिर से छाँटें. Count unit: "# छँटाई" (invariant plural). |
| Today | आज | List of what to do today (sidebar). |
| Focus | फ़ोकस | Active list (sidebar). |
| Inbox | इनबॉक्स | Unsorted tasks (sidebar). |
| Waiting on | इंतज़ार में | Delegated / blocked tasks (sidebar). "Waiting on you" = "आपके इंतज़ार में". |
| Someday | किसी दिन | Maybe later (sidebar). |
| Done | पूरे हुए | Completed tasks (sidebar, status). "Mark as done" = "पूरा हुआ मार्क करें". |
| Dropped | छोड़े गए | Status. |
| Decisions | फ़ैसले | Questions Sifty asks the user. |
| Memory | मेमोरी | Facts Sifty remembers about the user (feminine: "Sifty की मेमोरी"). |
| next action | अगला कदम | The very next physical step for a task. |
| due date | डेडलाइन | Field label "डेडलाइन"; "Due {day}" = "{day} तक"; "due today" = "आज तक". |
| overdue | डेडलाइन निकल गई | Counts: "# की डेडलाइन निकल गई". Section heading: "डेडलाइन निकल चुकी". |
| snooze | टालना | Hide a task until later. "Snooze until tomorrow" = "कल तक टालें". |
| delegate | सौंपना | Hand a task to someone else. Field label "किसे सौंपा". |
| priority / urgency / importance | प्राथमिकता / अर्जेंसी / अहमियत | Adjectives: urgent = अर्जेंट, important = अहम. |
| effort | मेहनत | How long a task takes. Levels: झटपट / छोटा / मध्यम / गहरा. |
| recurring / repeat | दोहराने वाला / दोहराना | "Repeats daily" = "रोज़ दोहराता है". |
| plan (daily plan) | दिन की योजना | Sifty's ordering of today's tasks. "Re-plan" = "फिर से योजना बनाएँ". |
| morning plan | सुबह की योजना | Digest. |
| weekly review | साप्ताहिक समीक्षा | |
| digest | सारांश ईमेल | Summary email. |
| reminder | रिमाइंडर | "Due reminder" = "डेडलाइन रिमाइंडर". |
| notification | नोटिफ़िकेशन | Push notification. |
| invite code | इनवाइट कोड | |
| trial | ट्रायल | Free Pro period ("Pro ट्रायल"). |
| sign in / sign up / sign out | साइन इन / खाता बनाएँ / साइन आउट | "Create account" = "खाता बनाएँ". |
| account | खाता | |
| settings | सेटिंग्स | |
| billing | बिलिंग | |
| subscription | सब्सक्रिप्शन | |
| plan tier Free / Creator | Free → फ़्री / Creator → क्रिएटर | Pro stays "Pro". |
| label | लेबल | |
| board / list view | बोर्ड / सूची | |
| command palette | कमांड पैलेट | |
| keyboard shortcuts | कीबोर्ड शॉर्टकट | |
| context | संदर्भ | Extra info added at capture; also memory kind. |
| rationale | कारण | "AI rationale" = "AI का कारण". |
| confidence | भरोसा | "Sifty confidence 80%" = "Sifty का भरोसा 80%". |
| agent / brief | एजेंट / ब्रीफ़ | |
| sync | सिंक | |
| quiet hours | शांत समय | |
| time zone | टाइम ज़ोन | |
| fair-use cap | उचित-उपयोग सीमा | |
| autonomous execution | अपने-आप काम | Sifty doing work for you. "autonomous execution budget" = "अपने-आप काम का बजट". |
| connectors | कनेक्टर | |

## Style

- Formality / register: आप, polite imperative (करें, जाएँ, चुनें). Friendly, plain modern Hindi as used in Indian apps; English loanwords written in Devanagari where Indian users expect them (टास्क, इनबॉक्स, सेटिंग्स, ईमेल, लिंक).
- Punctuation and quotation marks: sentence ends with पूर्ण विराम "।"; "?" and "!" unchanged; curly quotes “ ”; ellipsis "…". Always write the nukta on फ़ and ज़ (फ़ोकस, ज़रूरी, फ़ैसले); write ख, ग, क without it (खुद, बाद, कल).
- Number, date, and time conventions (handled by `Intl`; note exceptions): Latin digits (the `hi` default). Durations written in words: मिनट, घंटा.
- Words to avoid: heavy Sanskritised words where a common word exists (use "फ़ैसला" not "निर्णय", "ज़रूरी" not "अनिवार्य", "तारीख" not "दिनांक"); Romanised Hindi; transliterating "sift" as "सिफ़्ट".
