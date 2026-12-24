---
name: Apply Lane
description: Dark, quiet tool for adapting a CV to a job posting; the AI proposes, the user decides.
colors:
  coral-calido: "#E07A5F"
  coral-claro: "#E8927B"
  coral-profundo: "#C4654C"
  coral-tenue: "#F5CFC4"
  papel: "#FFFFFF"
  niebla: "#F4F4F4"
  ceniza: "#E8E8E8"
  bruma: "#CCCCCC"
  humo: "#9B9B9B"
  plomo: "#7D7D7D"
  hierro: "#4D4D4D"
  grafito: "#3A3A3A"
  pizarra: "#313131"
  medianoche: "#272727"
  carbon: "#1F1F1F"
  noche: "#181818"
  tinta: "#111111"
  negro: "#000000"
  azul-aplicado: "#6E9BD8"
  violeta-entrevista: "#9B8AE0"
  verde-oferta: "#5FBF86"
  verde-firme: "#3FA86B"
  ambar-revision: "#D9A93D"
  rojo-rechazo: "#E5655C"
  rojo-texto: "#EE8A83"
  rojo-firme: "#D9534F"
typography:
  display:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 600
    lineHeight: "40px"
    letterSpacing: "normal"
  headline:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "32px"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "24px"
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  body-dense:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
  mono:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  "25": "2px"
  "50": "4px"
  "75": "8px"
  "100": "12px"
  "200": "16px"
  "300": "24px"
  "400": "32px"
  "500": "40px"
  "600": "48px"
  "700": "64px"
  "800": "80px"
  "900": "96px"
components:
  button-primary:
    backgroundColor: "{colors.coral-calido}"
    textColor: "{colors.negro}"
    rounded: "{rounded.full}"
    padding: "8px 12px"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.coral-claro}"
    textColor: "{colors.negro}"
  button-primary-active:
    backgroundColor: "{colors.coral-profundo}"
    textColor: "{colors.negro}"
  button-primary-disabled:
    backgroundColor: "{colors.pizarra}"
    textColor: "{colors.hierro}"
  button-secondary:
    backgroundColor: "{colors.medianoche}"
    textColor: "{colors.niebla}"
    rounded: "{rounded.full}"
    padding: "8px 12px"
  button-tertiary:
    backgroundColor: "transparent"
    textColor: "{colors.bruma}"
    rounded: "{rounded.full}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.carbon}"
    rounded: "{rounded.lg}"
    padding: "24px"
  input:
    backgroundColor: "{colors.medianoche}"
    textColor: "{colors.niebla}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  chip:
    backgroundColor: "{colors.medianoche}"
    textColor: "{colors.bruma}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
    typography: "{typography.label}"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.bruma}"
    rounded: "{rounded.full}"
    padding: "8px 12px"
  nav-item-active:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.noche}"
---

# Design System: Apply Lane

The normative values live in `docs/design/mocks/tokens.css` (dark mode under `:root`, light mode under `[data-theme="light"]`). This file mirrors the dark mode in its frontmatter and describes how to apply the system; the Spanish rationale is in `docs/design/direccion-de-diseno.md`. The light mode swaps the neutral roles (page `niebla`, cards `papel`, controls `ceniza`, text `tinta`) and keeps the same accent, scales and components.

## Overview

**Creative North Star: "El escritorio de noche"**

A developer at their desk at night, with a job posting in one tab and Apply Lane in the other. The shell is switched off: near-black greys, no gradients, no photography. The one lit object is the CV itself, rendered as white paper in the live preview, in every mode. Controls float over the content as pill-shaped glass (blur plus translucent fill), and a single warm coral marks the one primary action on screen and the suggestion that is waiting for a decision.

This is an Operate surface. Navigation, inputs, tabs, tables and selects are the standard web controls; the world only lends type, palette, density and one signature move: accepting a suggestion updates the paper while the suggestion card collapses to "aceptada". Colour works for a living here: seven application statuses, four suggestion states and requirement coverage each get a hue, a dot shape and a text label, so nothing relies on colour alone. There is never a score, a percentage ring or a chat box.

**Key Characteristics:**
- Dark neutral shell with white paper as the only bright surface
- Glass restricted to floating layers; everything at rest is flat and bordered
- Pill-shaped controls, 16px cards, one typeface (Geist) with Geist Mono for keys and numbers
- One accent (warm coral) with black text; the selected nav item inverts instead of using the accent
- Status colour always paired with shape and text; calm Spanish copy without exclamation marks

## Colors

A grey ramp from the team's reference palette, one warm accent, and semantic hues that each own a product state.

### Primary
- **Coral cálido** (#E07A5F): the single primary action per view, the pending suggestion's highlight, the focus ring (lighter `coral-claro` in dark mode, `coral-profundo` in light mode). Always with black text: it fails 4.5:1 against white.
- **Coral claro** (#E8927B): hover of the primary action and the dark-mode focus ring.
- **Coral profundo** (#C4654C): pressed state of the primary action; the chart accent in light mode because `coral-calido` only reaches 2.95:1 on white.
- **Coral tenue** (#F5CFC4): never used flat; the "accent subtle" surface is `coral-calido` at 18% over the current surface.

### Secondary (status hues)
- **Azul aplicado** (#6E9BD8): status Aplicado; also the informational role.
- **Violeta entrevista** (#9B8AE0): status Entrevista.
- **Verde oferta** (#5FBF86): status Oferta recibida (the only chip with a tinted fill), suggestion state aceptada, covered requirement marks. `verde-firme` (#3FA86B) is the solid in swatches and charts.
- **Ámbar revisión** (#D9A93D): status En revisión, suggestion state modificada. For the text of a warning about something that was saved anyway use `--text-warning`: `#F0C75E` in dark mode, `#8A6A22` in light mode.
- **Rojo rechazo** (#E5655C): status Rechazado, uncovered requirement marks, error borders. For error text use **rojo texto** (#EE8A83) in dark mode (6.7:1 on `carbon`) and `#8F2F2C` in light mode; `rojo-rechazo` itself does not pass 4.5:1 as text.

### Neutral
- **Noche** (#181818): page background in dark mode.
- **Carbón** (#1F1F1F): cards, sidebar, glass base (`rgba(31,31,31,.55)`).
- **Medianoche** (#272727): inputs, chips, list rows, card hover.
- **Pizarra** (#313131): borders at rest, tertiary surfaces, disabled button fill.
- **Grafito** (#3A3A3A): secondary borders, dividers.
- **Hierro** (#4D4D4D): tertiary borders, disabled text in dark mode, tertiary text in light mode.
- **Plomo** (#7D7D7D): subtle icons, the dots for Sin respuesta and Retirada, the rejected suggestion state.
- **Humo** (#9B9B9B): tertiary text in dark mode (metadata, helper text).
- **Bruma** (#CCCCCC): secondary text and icons in dark mode.
- **Ceniza** (#E8E8E8): controls in light mode.
- **Niebla** (#F4F4F4): primary text in dark mode; page background in light mode.
- **Papel** (#FFFFFF): the CV preview in every mode, the inverted (selected) nav item in dark mode.
- **Tinta** (#111111) and **Negro** (#000000): primary text in light mode; text on the accent.

### Named Rules
**The Paper Rule.** The CV preview is white paper with dark ink in both modes. What the user sees is what the PDF exports.
**The One Coral Rule.** Coral appears once as an action per view and once per pending suggestion. It never marks errors, never tints backgrounds beyond the 18% subtle surface, and never carries white text.
**The Shape Plus Text Rule.** Every status or state colour is accompanied by a dot (filled, ringed or tinted) and its glossary label. Retirada is the ringed dot on a borderless chip; Oferta recibida is the only chip with a tinted fill.

## Typography

**Display Font:** Geist (with system-ui, sans-serif)
**Body Font:** Geist (same family)
**Label/Mono Font:** Geist Mono (ui-monospace) for API keys, ids and tabular numbers only

**Character:** One geometric grotesque used at four weights (400, 500, 600, 700), never italic, never heavier than bold. Sizes come only from the Tailwind scale (12, 14, 16, 18, 20, 24, 30, 36, 48). Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`; numbers in tables and metrics use tabular figures.

### Hierarchy
- **Display** (600, 36px / 40px): the page title (`heading-3`). The largest size in the product; 48px is reserved for headline metrics.
- **Headline** (600, 24px / 32px and 20px / 28px): section headings inside a page (`heading-5`, `heading-6`).
- **Title** (500, 20 / 18 / 16 / 14px): card titles, row titles, nav items, field labels (`title-1` to `title-4`).
- **Body** (400 or 500, 16px / 24px): running text (`body-3`). Dense rows and metadata use 14px / 20px (`body-5`, `body-6`). Measure stays under 75ch.
- **Label** (500, 12px / 16px): chips, captions, helper text, timestamps (`caption-4`, `caption-5`). Never below 12px; the avatar initials sit at 11px and are decorative.
- **Button** (600): 16px / 24px for primary and secondary (`button-md`), 14px / 20px for compact buttons (`button-sm`).

### Named Rules
**The Named Style Rule.** No loose size and weight on an element: every text node carries one of the named classes (`heading-*`, `title-*`, `body-*`, `button-*`, `caption-*`). A new need adds the next number in its group, built from a scale step.

## Layout

Desktop-first at 1440px with a 240px sidebar that collapses to a 72px icon rail, a 1200 to 1280px working area, and 24px gutters. Pages open with the title block (display title, one-line subtitle under 60ch) and then a 12-column grid with 24px gaps; the editor is a two-column split (forms about 55%, paper about 45%). Floating layers: the topbar pill spans the content width; the account menu is 280px; detail panels dock to the right at about 440px. Spacing uses only the tokens 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96; there is more space above a heading than below it; interactive rows are at least 44px tall. Phone (390px) is a validation viewport only: the sidebar becomes a drawer behind the menu button and boards become lists grouped by status. `prefers-reduced-motion` collapses every duration to 1ms.

## Elevation & Depth

Flat by default. Surfaces at rest are separated by a 1px full border (`pizarra` in dark, `bruma` in light) or by a step in the grey ramp; cards carry no shadow. Depth appears only where something floats over content that continues underneath: the topbar pill, the account menu, detail panels and dialogs. Those use glass, a translucent fill over `backdrop-filter: blur(24px) saturate(1.2)`, a hairline `rgba(255,255,255,.08)` border and a soft offset shadow. No gradients anywhere, on backgrounds or on text.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 16px 40px rgba(0,0,0,.5), 0 2px 6px rgba(0,0,0,.3)`; light mode `.14` and `.06`): the only shadow, for glass layers.

### Named Rules
**The Floating Glass Rule.** Glass and shadow belong to layers that float over scrolling content. A card, a row or a page section never gets blur or shadow.
**The Full Border Rule.** Borders go all the way around or not at all; a coloured left border is never used to mark state.

## Shapes

Round where you touch, square where you read. Buttons, chips, nav items, the topbar and the avatar are full pills; cards are 16px; inputs, rows and menu items are 12px; small inner blocks are 8px; the shell container is 24px. Nested radius follows `inner = outer − gap` when the gap is under 32px and the result is above 2px (a 16px card with 8px padding gives inner blocks 8px). Status dots are 8px circles; the Retirada dot is a 2px ring. Icons are Phosphor outlines at a single 1.75px stroke, 18 to 20px, inline SVG with `currentColor`.

## Components

### Buttons
Pills with 8px vertical and 12px horizontal padding, `button-md` text, 1px transparent border reserved for the outlined variant.
- **Shape:** full pill (9999px)
- **Primary:** `coral-calido` fill, black text; hover `coral-claro`, pressed `coral-profundo` with `scale(.98)`, disabled `pizarra` fill with `hierro` text (never the accent dimmed). One per view.
- **Secondary:** `medianoche` fill, `niebla` text, `pizarra` border; hover `pizarra` fill; disabled keeps the fill, loses the border, `hierro` text.
- **Tertiary:** transparent, `bruma` text; hover `medianoche` fill; disabled stays transparent.
- **Error:** transparent with `rojo-rechazo` border and text; hover a 6% red tint. Used for Retirar and destructive actions only.
- **Focus:** 2px outline in the focus ring colour with 2px offset, on every variant.
- **Compact:** `button-sm` text with 4px vertical padding, for actions inside cards and rows.

### Chips (status, suggestion state, tags)
- **Style:** full pill, 2px by 8px padding, `caption-4` text, `medianoche` fill, 8px dot before the label.
- **State:** the dot takes the status colour (Aplicado blue, En revisión amber, Entrevista violet, Oferta recibida green with an 18% green fill on the whole chip, Rechazado red, Sin respuesta grey, Retirada ringed grey on a transparent chip with a border). The AI chip has the 18% coral fill, a sparkle icon and no dot. Tag chips are transparent with a border and tertiary text.

### Cards / Containers
- **Corner Style:** 16px
- **Background:** `carbon`, hover `medianoche`
- **Shadow Strategy:** none at rest (see Elevation)
- **Border:** 1px `pizarra`
- **Internal Padding:** 24px

### Inputs / Fields
- **Style:** `medianoche` fill, 1px `pizarra` border, 12px radius, 8px by 12px padding, label above in `title-4`, helper below in `caption-5`.
- **Focus:** 2px coral outline with 1px offset, border turns transparent.
- **Error / Disabled:** error border `rojo-rechazo` with the helper text in `rojo-texto` naming the failure and the fix; disabled text `hierro`.
- **Keys and ids** use Geist Mono.

### Navigation
- **Sidebar:** 240px, `carbon` fill, 1px right border; mark and wordmark on top, pill items with icon, label and a count chip; user and LLM provider pinned at the bottom. Collapses to a 72px rail that keeps icons and the inverted active pill.
- **Items:** `title-4` text in `bruma`; hover `medianoche` fill; the current page inverts to `papel` fill with `noche` text (`aria-current="page"`).
- **Topbar:** a glass pill with the collapse button, the global search pill (`medianoche` fill, tertiary placeholder), the view's one primary action and the avatar that opens the account menu.
- **Account menu:** 280px glass panel, 16px radius, 8px padding; rows of icon plus label at 12px radius; contains the dark mode switch (36 by 20px, coral when on).

### Suggestion card (signature component)
A `carbon` card with: the AI chip plus the element path (Experiencia › Empresa › bullet 2) and the state label with its dot; the original text struck through on `medianoche`; the proposal on an 18% coral tint with a 40% coral border; one line of reasoning in tertiary text; and three buttons: Aceptar (primary compact), Modificar (secondary compact, reveals the "Tu opinión" field) and Rechazar (tertiary). Accepting fades the new text into the paper over 300ms while the card collapses over 500ms; aceptada turns the proposal tint green, modificada amber, rechazada leaves the original intact and the proposal dashed and muted.

### Requirement row
24px circular mark (green tint with a check for covered, red tint with a cross for not covered, dashed ring for a heuristic), the requirement text with an "obligatorio" or "deseable" tag, the quoted evidence and its CV path beneath in `caption-5`, and the line count on the right. Rows are divided by a 1px top border, never by cards.

## Do's and Don'ts

### Do:
- **Do** keep the CV preview on white paper with `tinta` text in both modes.
- **Do** give every status and state a dot shape and a glossary label next to its colour.
- **Do** put black text on coral; use `coral-profundo` for coral on white (charts, light-mode focus).
- **Do** use glass only on the topbar, menus, panels and dialogs, with a full hairline border and the float shadow.
- **Do** show AI actions disabled with a link to settings when no LLM is configured, and when the provider fails, say what happened and what to do in plain language, with a manual way forward; never show the JSON, the HTTP code or the internal error name.
- **Do** write Spanish copy in sentence case with voseo, naming what happened and what to do next.

### Don't:
- **Don't** show a score, a percentage ring or the words "score" or "puntaje"; if a number is needed it is "N de M requisitos cubiertos".
- **Don't** use gradients on backgrounds or text, single-side borders, shadows on resting cards, or italics.
- **Don't** use coral for errors, for more than one action per view, or with white text.
- **Don't** set a loose font size; every text node uses a named style on the Tailwind scale, and nothing functional goes below 12px.
- **Don't** animate width, height, top or left; use transform and opacity on the single easing curve `cubic-bezier(.22, 1, .36, 1)` at 300ms (colour) or 500ms (layout).
