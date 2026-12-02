# Portuguese (Brazil) (`pt-BR`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **pt-BR** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

| English | pt-BR | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro | Sifty Pro | Plan name. Keep as is. |
| task | tarefa | A single to-do item. Feminine: "tarefa concluída", "3 tarefas atrasadas". |
| subtask | subtarefa | A step inside a task. |
| capture (verb) | capturar | Quickly writing a task down. Noun: captura. |
| sift (verb / noun) | analisar / análise | Sifty processing a task with AI. "5 análises por dia", "análise ilimitada", "analisada". Re-sift: reanalisar. Never "peneirar" or "siftar". |
| organize | organizar | Generic "Sifty organizes it". Keep distinct from sift. |
| triage | triagem / fazer a triagem | The AI pipeline stage and "re-triage". |
| Today | Hoje | List of what to do today (sidebar). |
| Focus | Foco | Active list (sidebar). "em Foco", "para Foco". |
| Inbox | Caixa de entrada (curto: Entrada) | Unsorted tasks (sidebar). `short` and bottom nav use "Entrada". |
| Waiting | Aguardando | Delegated / blocked tasks (sidebar). English "Waiting on". |
| Someday | Algum dia | Maybe later (sidebar). |
| Done | Concluído | Completed tasks (sidebar). Neutral form so it works as a status and a list name. "Mark as done": marcar como concluída. |
| Dropped | Descartado | Let go, kept for reference. |
| Decisions | Decisões | Questions Sifty asks the user. |
| Waiting on you | Aguardando você | Decisions eyebrow / nav. |
| Memory | Memória | Facts Sifty remembers about the user. Item: memória (pl. memórias). |
| next action | próxima ação | The very next physical step for a task. |
| due date | prazo | "Due Fri": vence sex. "Due today": vence hoje / para hoje. |
| overdue | atrasada(s) | Agrees with tarefa. |
| snooze | adiar | Hide a task until later. "Adiado até {date}". |
| delegate | delegar | Hand a task to someone else. |
| priority / urgency / importance | prioridade / urgência / importância | |
| effort | esforço | How long a task takes. Levels: Rápida, Pequena, Média, Profunda. |
| recurring / repeat | recorrente / repetir | "Repete toda semana". |
| plan (daily plan) | plano do dia | Sifty's ordering of today's tasks. Re-plan: replanejar. |
| morning plan | plano da manhã | Digest. |
| due reminder | lembrete de prazo | Digest. |
| weekly review | revisão semanal | |
| digest | resumo | Summary email. |
| quiet hours | horário de silêncio | |
| invite code | código de convite | Redeem: resgatar. |
| trial | período de teste | Free Pro period. "Pro trial": teste do Pro. "{days}-day Pro trial": {days} dias de Pro grátis. |
| Free (plan) | Grátis | Plan tier. |
| Creator (plan) | Criador | Owner tier. |
| subscription | assinatura | Subscribe: assinar. |
| billing | Cobrança | Settings → Cobrança. "billing portal": portal de cobrança. |
| fair-use cap | limite de uso justo | |
| sign in / sign up / sign out | entrar / criar conta / sair | "Sign-in link": link de acesso. |
| settings | Configurações | |
| label | etiqueta | |
| board | quadro | Board view: visualização em quadro. |
| command palette | paleta de comandos | |
| agent brief | briefing para agente | Handoff text for an AI agent. |
| rationale | justificativa | "AI rationale": justificativa da IA. |
| confidence | confiança | |
| connectors | conectores | |
| autonomous execution | execução autônoma | |
| email | e-mail | Always hyphenated, lowercase in running text. |
| push (channel) | push | Allowlisted; Brazilian users say "notificação push". |

## Style

- Formality / register: você, friendly and direct, like Nubank or Notion in pt-BR. Imperatives for buttons ("Capturar" for the primary capture button, "Salvar", "Tentar de novo"). Avoid European Portuguese (tu, "ecrã", "registar", "utilizador").
- Punctuation and quotation marks: curly double quotes “ ” in running text, as English does. Em dash — kept where English uses it. Ellipsis character … for loading states.
- Number, date, and time conventions (handled by `Intl`; note exceptions): none. Units written by hand: "min", "h" (not "hr"). Hours in prose: "9h" ("qui 9h").
- Plurals: CLDR `one` covers 0 and 1 in Portuguese. Counts that can be zero get an explicit `=0` branch ("0 tarefas", or "Nada"), and branches that spell the number ("Uma alteração") use `=1`, keeping `one {# …}` for 0. `many` (1 000 000 and up) repeats `other`.
- Words to avoid: "siftar", "peneirar", "tasks", "inbox" in running text, "deletar" (use excluir), "logar"/"deslogar" (use entrar/sair), "printar".
