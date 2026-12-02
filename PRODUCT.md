# Product

<!-- impeccable:product-schema 1 -->

This file is the product record that the `impeccable` design tooling reads. It is derived from the team's Spanish documents, which remain the source of truth: `docs/product/alcance-mvp.md` (scope), `GLOSSARY.md` (vocabulary) and `docs/adr/` (decisions). When they differ, the Spanish documents win.

## Platform

web

## Stack

Decided in ADR-0004 (`docs/adr/0004-stack.md`): a TypeScript monorepo with Next (frontend only) and Tailwind, Nest (all domain logic, LLM interface, PDF export), Prisma on PostgreSQL, all in Docker containers with multi-stage builds. Runs locally for the MVP, designed to be deployed later; Supabase is a candidate to evaluate. Built from scratch, not a Reactive Resume fork (question #29). Open details are tracked as spikes: the GitHub issues labelled `spike`.

## Users

- First milestone: the two-person team itself, using Apply Lane for their own real job applications.
- Then students and graduates of computer engineering (ingeniería informática) and related degrees in Argentina and LATAM, looking for internships (pasantías) and junior or semi-senior positions. Interns are a central audience, not an extra: they are at the same moment of job search and usually have less of a CV to start from. Both team members study this degree.
- They apply to many positions, in Spanish and in English (English for remote roles), often from a browser tab where they just found the posting.
- Other profiles come later.

## Product Purpose

Apply Lane reduces the time between finding a job posting and having a CV adapted to it and exported, without inventing anything, and keeps every CV, version, posting and application in one place so the user learns from results. Success for the MVP: each team member prepares and records their real applications with Apply Lane and stops using scattered tools.

## Positioning

The complete loop under the user's control: adapt the base CV to a posting, apply, record what was sent and what happened, learn from it. The loop alone is not unique: Reactive Resume (free, MIT) also closes it. What it lacks, per the team's research note, is Apply Lane's own: the LATAM student and junior audience, modifying a suggestion besides accepting or rejecting it, knockout question detection, time to apply and responses per CV version. The other tools tried each cover a piece (FlowCV limits free CVs and does not track; Teal and Huntr track but do not optimize; Jobscan analyzes but does not edit). Apply Lane's mechanism: every AI suggestion targets one concrete CV element, is explained, and is accepted, modified or rejected by the user; the AI only rephrases, reorders, summarizes or emphasizes content the user already has, and asks a clarifying question when the posting needs something the CV lacks. There is no single score.

## Operating Context

- Runs on the user's own machine with local data; no login, no multi-user, no server in the MVP. The user configures their own LLM provider and API key (Claude, OpenAI or Ollama) behind one swappable interface. Data leaves the machine only toward that LLM. Proposed exception, pending the decision on spike S9: when the user pastes a posting URL and asks to fetch it, the app requests that page, only from an allowed site, sending nothing but the URL.
- The user finds postings elsewhere and pastes the text (a URL is a best-effort shortcut). The AI fills company, title and publication date; the user corrects.
- Core flow: load a base CV (editor or PDF/DOCX import) → paste a posting → run the analysis → decide each suggestion in the content editor with a live preview → save as a labeled version → export PDF → apply outside → record the application → update its status and news → read the metrics.
- Content editor: sections as forms, live rendered preview, suggestions shown on the element they touch with three buttons. One or two fixed templates; PDF export only; no layout designer.
- Applications board with seven fixed statuses: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada (the last four are final). Each application keeps an immutable submitted CV, dates, time to apply and a history of user-entered updates.
- Account view shows everything that exists (base CVs, versions, postings, applications, LLM settings, metrics) and exports a full backup.

## Capabilities and Constraints

- Entities and vocabulary come from `GLOSSARY.md`: Base CV, CV Version, Submitted CV, Section, Generic Section (to be confirmed), CV Element, Template, Content Editor, Job Posting, Application, Application Status, Update, Analysis, Suggestion (states: pendiente, aceptada, modificada, rechazada), Clarifying Question, ATS Analysis, Requirement, Knockout Question, Keyword.
- A saved posting is not an application. "Pendiente de aplicar" does not exist as a status.
- The analysis reports findings by category (parsing, keywords, requirements with evidence, knockout questions, heuristics marked as such). Never a score. If a number is ever needed it is "N de M requisitos cubiertos".
- The AI never invents experience, skills or achievements; suggestions without a user answer to a clarifying question do not exist.
- UI language: Spanish (Rioplatense) for the product; CVs and postings in Spanish or English. Entity names in code are English.
- Not in the MVP: job board, auto-apply, CV from scratch, integrations (GitHub, email, LinkedIn), cover letters, layout designer, DOCX export, mobile app, browser extension, login, payments. The MVP targets desktop only (1280 px and up); tablet and phone use (responsive web, then a mobile app) is post-MVP.
- Never limit or charge by number of CVs or versions. Never ask for much setup before giving value: a CV and a posting are enough for the first optimization.
- Metrics recorded locally from first use: time from posting to export, suggestions accepted/modified/rejected, applications per week, responses per CV version, time to apply vs responses.

## Brand Commitments

- Name: Apply Lane. Mark: the GitHub organization's avatar, a white rounded-triangle "A" stroke on black (`docs/design/referencias/logo-org.png`). The product shows the mark with the name below it; the mark is monochrome and takes the current text color. The original vector asset has to be requested; the mocks use an approximation.
- Visual direction pinned by the team on 2026-11-02 with references in `docs/design/referencias/`: dark shell as the primary mode (light mode supported from day one through tokens), neutral grey ramp, glass surfaces (blur plus translucent fill, never gradients) for floating elements, pill-shaped controls, rounded cards, collapsible sidebar to an icon rail, one accent color. "Something in that style and those tones, not exactly the same."
- Voice: calm, specific, no exclamation marks, no hype words. Spanish, sentence case.

## Evidence on Hand

- Product documents, glossary, ADRs and two research notes with sources (`docs/research/`).
- No testimonials, customers, usage numbers, pricing or benchmarks exist. Nothing of that kind may be fabricated; sample data in mocks is fictional and labeled as such.
- No logo vector, no icon set chosen yet, no fonts licensed beyond open ones.

## Product Principles

1. The user decides every change; the AI explains and proposes, never applies.
2. Nothing invented: every suggestion traces to content the user already has or answered.
3. Explainable over scored: findings by category with evidence, never a single number.
4. First value in minutes: a CV and a posting are enough; configuration comes later.
5. The history is the product: what was sent, when, what changed and what happened is never lost.

## Accessibility & Inclusion

WCAG AA contrast (4.5:1 body text, 3:1 large text and UI parts) and complete keyboard operation with visible focus, from the mocks onward. Respect `prefers-reduced-motion`.
