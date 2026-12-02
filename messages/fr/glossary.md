# French (`fr`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **fr** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | fr | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | tâche | A single to-do item. |
| subtask | sous-tâche | A step inside a task. |
| capture (verb) | noter | Quickly writing a task down. "Capture task" → « Noter une tâche ». |
| capture (noun) | saisie | "Original capture" → « Saisie d’origine »; "# captures waiting" → « # saisies en attente ». |
| sift (verb / noun) | trier / tri | Sifty processing a task with AI. "sifted" → trié, "re-sift" → retrier, "# sifts a day" → « # tris par jour ». |
| Today | Aujourd’hui | List of what to do today (sidebar). |
| Focus | En cours | Active list (sidebar). « Rien en cours », « # en cours ». |
| Inbox | Boîte de réception (court : Réception) | Unsorted tasks (sidebar). Short form for bottom nav, sidebar and board columns. |
| Waiting | En attente | Delegated / blocked tasks (sidebar). "Waiting on you" → « En attente de vous ». |
| Someday | Un jour | Maybe later (sidebar). |
| Done | Terminé | Completed tasks (sidebar). |
| Dropped | Abandonné | Let-go tasks. |
| Decisions | Décisions | Questions Sifty asks the user. |
| Memory | Mémoire | Facts Sifty remembers about the user. One item = un souvenir. |
| next action | prochaine action | The very next physical step for a task. |
| due date | échéance | "Due {day}" → « Échéance : {day} »; "due today" → « pour aujourd’hui ». |
| overdue | en retard | |
| snooze | reporter | Hide a task until later. "Snooze until tomorrow" → « Reporter à demain ». |
| delegate | déléguer | Hand a task to someone else. |
| priority / urgency / importance | priorité / urgence / importance | |
| effort | effort | How long a task takes. |
| recurring / repeat | récurrent / se répète | |
| plan (daily plan) | plan du jour / planifier | Sifty’s ordering of today’s tasks. "Re-plan" → replanifier. |
| weekly review | bilan hebdomadaire | Email: « Votre semaine en bref ». |
| digest | récapitulatif | Summary email. |
| invite code | code d’invitation | "Redeem" → utiliser. |
| trial | essai | Free Pro period: « essai Pro ». |
| sign in / sign up / sign out | se connecter / créer un compte / se déconnecter | |
| settings | Paramètres | |
| billing | Facturation | |
| label | étiquette | |
| board | tableau | "List view / Board view" → « Vue liste / Vue tableau ». |
| command palette | palette de commandes | |
| agent brief | brief pour l’agent | Handoff text for an AI agent. |
| AI | IA | « l’IA », « tri par IA ». |
| rationale | justification | "AI rationale" → « Justification de l’IA ». |
| confidence | confiance | |
| Free / Creator (tiers) | Gratuit / Créateur | "Pro trial" → « Essai Pro ». |
| pricing | Tarifs | |
| autonomous execution | exécution autonome | |
| connectors | connecteurs | |
| quiet hours | heures calmes | |
| fair-use cap | plafond d’usage raisonnable | |

## Style

- Formality / register: vouvoiement (« vous ») everywhere, imperative in the
  vous form (« Notez », « Appuyez sur »). Friendly, direct, no jargon.
  Sentence case for titles and buttons, like the English source.
- Punctuation and quotation marks: non-breaking space (U+00A0) before « : »
  and inside « » guillemets; narrow non-breaking space (U+202F) before ; ? !
  and before %. Typographic apostrophe ’ everywhere (also keeps ICU from
  treating ' as an escape). Quoted user text and terms use « … ».
- Number, date, and time conventions (handled by `Intl`; note exceptions):
  none. Durations in copy use « min » and « h » (« 1–3 h »).
- Plurals: write `one`, `many`, and `other`. `one` covers 0 and 1 in French
  (« 0 tâche »); `many` is the CLDR millions form (« 1 000 000 de tâches »).
- Words to avoid: « capturer », « sifter », « focus » as a list name,
  « digest », « checker »; anglicisms for product verbs. Use « e-mail »
  (not « mail » or « courriel ») and « notification » for push.
