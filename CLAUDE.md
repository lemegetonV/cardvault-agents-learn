# CardVault Agents

A learning site that takes the owner from QA/SDET towards **agent development and agent evaluation** roles. It teaches, step by step, how CardVault's AI support assistant (`lemegetonV/cardvault`, `app/services/agent/` and `evals/`) is built and how it is evaluated. Static pages built by `build.mjs`, served from the Cloudflare Worker `cardvault-agents-learn`. See `README.md` for commands and layout.

## The goal (the owner's words, 2026-11-29, binding)

- "Extremely important", "very step by step", and it should help the learner "upgrade to agentic development + eval roles rather than a pure SDET type role".
- The learner is a beginner in Python. Explain the language in place, where a construct first appears.
- Build and teach in the same order as the agentic layer plan (9 steps in the cardvault repo). Lessons for a step are written only after that step has landed.
- Teach the hand-written version first, then the framework (LangGraph, Langfuse, DeepEval, Promptfoo).
- The owner asked (2026-11-30) for more Python explained line by line (`lines()` under a code block, `pyNote()` for a language idea), real CardVault API requests and responses where the agent uses them, and a module on the service layer (FastAPI, Postgres, async) because agent interviews expect it.
- The pilot is modules 1 and 2. Get the owner's review before writing the rest.

## How a lesson is written

- A 10-minute read, roughly 700 to 1,000 words, built around one diagram or one code file.
- Open with what the subject is, the problem behind it, and how it connects to what the reader knows. No summary box at the top.
- Short paragraphs, familiar words, technical terms explained where they first appear. British spelling. No em dashes, no emoji.
- Callouts used sparingly: **Key idea**, **Through a tester's eyes** (what this means for tests and evals).
- Every lesson ends with `interview({ say, qa })`: a short spoken answer and two or three likely questions with model answers.
- A link to a planned lesson that is not written yet renders as text marked "soon".

## Accuracy

- Code blocks titled with a cardvault path (`app/...`, `scripts/...`, `evals/...`) are checked against `data/cardvault/`. Refresh it with `tools/export-code.sh ../cardvault` and update `cardvaultCommit` in `content/site.mjs`.
- Code that is not in the repo is titled `Example · <name>` and must match the official documentation of the library version CardVault uses.
- Claude facts (model ids, prices, API parameters) must match the Anthropic documentation; check before writing, never from memory.
- Real output only: run the stack and copy terminal output and traces. Shorten with `…` and say so.

## Design rules

- Colours are tokens in `src/styles.css`, with a dark theme. Green is the bank (under test), slate is outside or a mock, gold is an event (a tool request), red is a stop or error.
- Diagrams are hand-written SVG with the helpers in `src/components.mjs`, in `content/diagrams/agents.mjs`. Short labels; sentences go in the caption. Check each at desktop and 390px, light and dark.
- The page must never scroll sideways at 390px.

## Never put on the site

- Anything about CardVault's seeded bugs or the agent bug flags (names, where the code lives, the answer key in `docs/private/`). Saying that stage has known bugs is fine.
- API keys, test keys, passwords other than the public seed password `CardVault-Demo-1`, the tools URL, or anything from `.env` files.
