# Spanish (`es`) glossary

One agreed translation per product term, so every screen says the same
thing. Fill in the **es** column before translating, then keep to it.
Add rows for any other term you find yourself translating twice. See
`messages/README.md` → Glossary.

## Product terms

| English | es | Notes |
| --- | --- | --- |
| Sifty | Sifty | Brand name. Never translate or transliterate. |
| Sifty Pro / Pro | Sifty Pro / Pro | Plan name. Keep as is. |
| Free (plan) | Gratis (plan Gratis) | Capitalized as a plan name: "pasas a Gratis", "el plan Gratis". |
| task | tarea | A single to-do item. Feminine: adjectives agree (terminada, vencida, pospuesta). |
| subtask | subtarea | A step inside a task. |
| capture (verb / noun) | capturar / captura | Quickly writing a task down. Marketing voice may say "anotar". |
| sift (verb / noun) | clasificar / clasificación | Sifty processing a task with AI. Never "procesar" or "sifteo". "sifts a day" = "clasificaciones al día". |
| re-sift | volver a clasificar | |
| sifted | clasificada | Task state. |
| triage | clasificar | Same verb as sift. |
| organize | organizar | Generic "Sifty organizes it". |
| Today | Hoy | List (sidebar). |
| Focus | Enfoque | Active list (sidebar). |
| Inbox | Bandeja de entrada (short: Bandeja) | Use "Bandeja" in tight labels, counts and board columns. |
| Waiting on | En espera | Delegated / blocked tasks. |
| Someday | Algún día | Maybe later. |
| Done | Hecho | List name. Task state: "terminada". |
| Dropped | Descartado | List name. Task state: "descartada". |
| Decisions | Decisiones | Questions Sifty asks the user. |
| Waiting on you | Pendiente de ti | Decisions eyebrow / nav. |
| Memory / a memory | Memoria / una memoria | Facts Sifty remembers. Never "recuerdo". |
| Remember | Recordar | Button that confirms a memory. |
| next action | siguiente paso | The very next physical step for a task. |
| due / due date | vence / fecha límite | Field label "Vence"; chip "Vence el {day}"; state "vencida". |
| overdue | vencida(s) | |
| due reminder | recordatorio de vencimiento | Notification type. |
| snooze | posponer | Hide a task until later. |
| delegate | delegar | Hand a task to someone else. |
| priority / urgency / importance | prioridad / urgencia / importancia | |
| effort | esfuerzo | How long a task takes. |
| recurring / repeat | recurrente / repetir | "Se repite cada semana". |
| instance (of a recurring task) | repetición | "Solo esta repetición". |
| daily plan / plan (verb) | plan del día / planear | Never "planificar". |
| morning plan | plan matutino | |
| weekly review | revisión semanal | |
| digest | resumen | Summary email or push. |
| agent brief | instrucciones para agente | |
| command palette | paleta de comandos | |
| shortcuts | atajos (de teclado) | |
| board / list view | tablero / vista de lista | |
| label | etiqueta | |
| starter labels: Example / Personal / Work / Writing / Admin / Errand | Ejemplo / Personal / Trabajo / Escritura / Trámites / Recados | Seeded label names. "Personal" is identical (allowlisted). |
| click (shortcut key) | clic | |
| invite code | código de invitación | |
| redeem | canjear | |
| trial | prueba (prueba de Pro) | Free Pro period. |
| upgrade | pasar a Pro | "Pásate a Pro". Avoid "mejorar tu plan". |
| subscription / billing | suscripción / facturación | |
| checkout | pago | "No se pudo iniciar el pago". |
| fair-use cap | límite de uso razonable | |
| autonomous execution | ejecución autónoma | |
| connectors | conectores | |
| rolling out | en camino | |
| sign in / sign up / sign out | iniciar sesión / crear cuenta / cerrar sesión | |
| sign-in link | enlace de inicio de sesión | |
| email (channel) | correo (correo electrónico in form labels) | |
| push (channel) | push / notificaciones push | Kept as "push" in compact channel tags (allowlisted). |
| settings | Configuración | |
| expire / expired | expirar / expiró | Links and codes. "Vencer" is only for due dates. |
| workflow (admin) | workflow | Admin-only, matches Vercel Workflow. |

## Style

- Register: tú, neutral Latin American Spanish (agregar, celular, computadora, reservaciones, costo).
- Imperatives for actions: "Presiona", "Toca", "Escribe" (not "Pulsa", "Introduce").
- Retry copy: "Inténtalo de nuevo." Button: "Intentar de nuevo" / "Reintentar".
- Errors start with "No se pudo…" rather than "Error al…".
- Punctuation: opening ¿ ¡ always; curly quotes “ ” (no « »).
- Dashes: keep the English em dash (—) where English uses it, with spaces.
- Dates follow "el {date}" ("hasta el {date}", "vence el {day}").
- Number, date, and time formats come from `Intl`; no exceptions.
- Words to avoid: "tasking", "sifteo", "procesar" for sift, "recuerdo" for memory, "caducar".
