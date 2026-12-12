# Evenza — Design System (v2)

> Built from 3 reference dashboard videos (kept outside the repo).
> This replaces the step-2 look (indigo + marigold, ticket-stub login). Every new screen follows
> this file. Decisions still open are marked **Decision**.

---

## 1. The references and what we take from each

| Ref | What it is | We take | We leave |
|---|---|---|---|
| **1 · "Threshold"** (`refs/ref1-*.png`) | Real-estate ops dashboard, white, orange accent | Orange accent, greeting header with a one-line summary, stat cards with mini bar charts, **runway timeline**, **"Needs you" list**, heat-calendar, **split inbox / detail view**, dark toast with Undo, avatar stacks | Top horizontal nav (we use a sidebar) |
| **2 · Table** (`refs/ref2-table.png`) | Data table with user-controlled columns | The whole table: column picker with count, **density switch**, reset, resize, reorder, **pinned first column**, mono right-aligned numbers, 4 status-pill styles | Spanish labels |
| **3 · "CarePath"** (`refs/ref3-*.png`) | Healthcare ops dashboard, grey canvas | **Grey canvas + white floating cards**, floating sidebar with sections and count badges, search with `/` shortcut, filter pill buttons, **black primary button**, big light numbers, gauge, bar + line charts with tooltips, **one solid highlight card**, **segmented progress bar ("2 of 5 gates")**, stacked card queue | Blue as the brand colour (kept for charts only) |

**One-line summary:** CarePath's calm grey-and-white layout, Threshold's widgets and orange, the
table from ref 2.

---

## 2. Principles

1. **Calm canvas, loud only where action is needed.** Grey page, white cards, almost no
   shadows. Orange appears only on things that need the user: "Needs you", at-risk items, the
   one highlight card, the main call to action on a detail page.
2. **Big numbers, small labels.** Key figures are large and light (weight 400); labels are small
   and muted. Numbers in tables are monospace and right-aligned.
3. **Cards are rooms.** Each card answers one question ("What needs me?", "How full are my
   events?"). Card header = title left, one pill action right ("View all ↗", "View details ›").
4. **Every status has words, not just colour.** "At risk", "Full", "Waitlist 3" — colour
   supports the label, never replaces it.
5. **Explain decisions.** Things the system decided (auto-approval, waitlist promotion) show
   *why*, like Threshold's "Read 2 h ago, 64% sure" and the evidence rows.

---

## 3. Tokens

### 3.1 Colour

**Neutrals** (from ref 3)
| Token | Hex | Use |
|---|---|---|
| `canvas` | `#EAEBF0` | page background |
| `surface` | `#FFFFFF` | cards, sidebar, menus |
| `surface-sunken` | `#F1F2F5` | panels inside cards, input backgrounds, table header |
| `border` | `#E3E5EA` | card hairline (1px), dividers |
| `border-strong` | `#D2D5DC` | inputs, outlined pills |
| `ink` | `#111318` | headings, primary button, dark pills, toasts |
| `text` | `#2B2E36` | body text |
| `text-muted` | `#6E727D` | labels, meta, axis text |
| `text-faint` | `#A3A7B0` | placeholders, disabled |

**Brand + accent**
| Token | Hex | Use |
|---|---|---|
| `orange-600` | `#E76F2B` | brand accent (ref 1 logo/buttons): CTA on detail pages, active highlights, "needs you" |
| `orange-700` | `#C95A1B` | hover / pressed |
| `orange-50` | `#FDF6F1` | "Needs you" card fill, highlighted list row |
| `orange-100` | `#FBE6D8` | orange pill background, heat-calendar low |
| `blue-600` | `#186DDE` | charts primary series, active nav (tint), links |
| `blue-200` | `#B7D3FD` | charts secondary series |
| `blue-50` | `#E8F0FD` | active sidebar item, "Paid" pill |

**Status**
| Token | Hex | Meaning |
|---|---|---|
| `success` | `#1F9D6B` (bg `#E3F4EC`) | on track, checked in, paid, passed |
| `warning` | `#F4A220` (bg `#FDF1DC`) | near deadline, almost full, seat on hold |
| `danger` | `#E5484D` (bg `#FDE8E9`) | blocked, failed check, cancelled, refund |
| `danger-hatch` | stripes of `#FA686C` on `#F9E6E7` | "blocked" bars in charts (ref 3) |

**Chart palette** (in order): `blue-600`, `blue-200`, `orange-600`, `warning`, `danger`, `ink`.
Gauge uses blue → yellow → coral exactly like ref 3.

> **Decision:** brand accent **orange** (recommended — continues Evenza's marigold, matches
> ref 1) or **blue** (ref 3). Swapping means changing `orange-*` ↔ `blue-*` roles only.

### 3.2 Typography

- **Geist Sans** for everything, **Geist Mono** for numbers in tables, codes (event code
  `K7Q2XM`, ticket ids) and timestamps in dense lists. Both via `@fontsource`, no CDN.
  (The references use a neutral grotesk of this kind.)
- Numbers everywhere use `font-variant-numeric: tabular-nums`.

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 40 / 44 | 500, −0.02em | Greeting "Good morning, Maya" |
| `metric-xl` | 48 / 52 | 400, −0.02em | Highlight numbers (314, 71%) |
| `metric` | 32 / 36 | 400 | Stat card numbers (24, 9) |
| `h1` | 28 / 34 | 600 | Page titles (Events, Users) |
| `h2` | 22 / 28 | 600 | Detail-view titles ("Seller credit does not match") |
| `h3` | 16 / 22 | 600 | Card titles ("Closing runway", "My queue") |
| `body` | 14 / 20 | 400 | Default |
| `body-lg` | 15 / 23 | 400 | Detail descriptions |
| `small` | 13 / 18 | 400–500 | Meta, list secondary lines, buttons |
| `micro` | 12 / 16 | 500 | Axis labels, pill text, counts |
| `overline` | 11 / 16 | 600, +0.06em, uppercase | Sidebar section labels only ("WORKSPACE", "MANAGE") and table eyebrow ("EVENTS · WEEK 48") |

### 3.3 Spacing, radius, elevation

- 4 px grid. Card padding **20 px** (16 on mobile). Gap between cards **16 px**.
  Page padding **24 px** desktop.
- Radius: card **20 px**, inner panel **14 px**, input / button **12 px**, menu **14 px**,
  pills and icon buttons **999 px**.
- Elevation: cards = 1 px `border` + no shadow. Menus, popovers, toasts:
  `0 12px 32px -8px rgba(17,19,24,.18)`. Pinned table column: `6px 0 12px -6px rgba(17,19,24,.12)`.

---

## 4. Layout

### 4.1 App shell (from ref 3)

```
┌─canvas #EAEBF0──────────────────────────────────────────────────────────────┐
│ ┌sidebar 248 (white, r20, floats 12px from edges)┐  ┌main──────────────────┐│
│ │ [logo] Evenza            ⌄  (workspace/role)   │  │ Good morning, Maya   ││
│ │ [🔍 Search            /]                       │  │ 3 events this week.. ││
│ │ WORKSPACE                                      │  │ [Last 7 days ⌄][All  ││
│ │  ▣ Overview  (active: blue-50 bg, blue text)   │  │  types ⌄][Export]    ││
│ │  ◷ Events               12                     │  │          (🔔3)[+ New ││
│ │  ◫ Tickets                                     │  │               event] ││
│ │  ◎ Approvals             4 (red count)         │  │ ┌card┐┌card┐┌card┐   ││
│ │  ✉ Messages              3                     │  │ └────┘└────┘└────┘   ││
│ │ MANAGE                                         │  │                      ││
│ │  ⚇ Users   ⚙ Settings                          │  │                      ││
│ │ ───────────                                    │  │                      ││
│ │ (avatar) Maya Nair · Host                      │  │                      ││
│ └────────────────────────────────────────────────┘  └──────────────────────┘│
└──────────────────────────────────────────────────────────────────────────────┘
```

- Sidebar items: icon 18 px + label + optional count badge (grey pill; red text for things
  needing action). Items change per role (see 4.3).
- Header: greeting (`display`) + one sentence that summarises what needs attention (ref 1/3:
  *"Six things need you, and agents handled 47 tasks overnight."*). Then a row of filter pill
  buttons left, notification bell + black primary button right.
- Mobile (< 900 px): sidebar becomes a drawer; header stacks; cards go single column.

### 4.2 Dashboard grid

12 columns, 16 px gaps. Typical row: 3 stat cards (4 cols each) → 2 wide cards (7 + 5) → 3 chart
cards (4 each). The **highlight card** (solid fill, white text) appears at most once per screen.

### 4.3 Each dashboard mapped to the references

**Host (creator) dashboard**
```
Good morning, Maya
2 events this week. 1 waitlist guest has 3 h left to pay.          (🔔) [+ New event]
┌ Upcoming events ──┐┌ Tickets sold (30d) ┐┌ Needs you (orange-50) ─┐
│ 4      ▁▃▅ bars   ││ 186   ▂▅▇▃ bars    ││ 3   2 due today  (av) │
└───────────────────┘└────────────────────┘└───────────────────────┘
┌ Event runway (ref 1 "Closing runway") ─────────┐┌ Needs you ─────── Open › ┐
│ next 4 events on a timeline with a Today line   ││ ○ Approve change: Yoga… ││
│ ●───○───● per event, status pill On track /     ││ ◷ Seat hold ends 3 h     ││
│ Almost full / At risk (low sales) / Full        ││ ✉ 4 unread in Jazz Night ││
└─────────────────────────────────────────────────┘└──────────────────────────┘
┌ Seats filled (gauge) ┐┌ Ticket sales (line) ─┐┌ Check-in rate (HIGHLIGHT) ┐
│ 54 / 80 seats        ││ tooltip "30 Oct · 47"││ 71 %  ↑ 4.2 pts           │
└──────────────────────┘└──────────────────────┘└───────────────────────────┘
```

**Admin dashboard**
```
┌ Approval queue (ref 3 "My queue") ┐┌ Event flow (ref 3 bars) ┐┌ Approvals (gauge) ┐
│ stacked cards: top event + "+12"  ││ 314 events               ││ 54 this week      │
│ segmented bar "4 of 6 checks"     ││ Draft | Pending | Live   ││ Auto 26 · Manual 9│
│ grouped counts: Account age 3 …   ││ (blocked = hatched)      ││ · Rejected 19     │
└───────────────────────────────────┘└──────────────────────────┘└───────────────────┘
┌ New users (line) ┐┌ Revenue (line) ┐┌ Auto-approval rate (HIGHLIGHT) ┐
```

**Attendee (joiner) dashboard**
```
Good evening, Fathima
You have 2 events this week. Fort Kochi Jazz Night starts tomorrow at 6:30 pm.
┌ Next up (big ticket card, highlight) ┐┌ My tickets list ┐┌ Saved / waitlist ┐
┌ Recommended events (cards row) ───────────────────────────────────────────┐
```

**Approval review page** — reuse ref 1's **split inbox**:
list of pending events on the left (icon, title, meta, time); detail on the right with
- tags row: `[Auto-check]` `[2 failed]` "Checked 2 h ago"
- title + meta line (date · city · price · capacity)
- **checks panel**: each rule as a row ✅ / ❌ with its message (from `event_review_checks`),
  or two side-by-side comparison cards like ref 1's "Counter offer 2" when something conflicts
- evidence row (sunken pill): "Checks ran 7:12 AM · Re-run · Seen by you, not decided"
- action bar bottom-right: `[Reject]` (outlined) `[Approve]` (orange)
- after an action: dark toast bottom-centre "Event approved · Undo"

---

## 5. Components

**Card** — white, 1 px border, r20, padding 20. Header: `h3` title, optional muted subtitle
under it, right side one **pill button** (`View all ↗` / `View details ›`, `surface-sunken` bg,
`small` 500).

**Stat card** (ref 1) — label (`small`, muted) + icon chip top-right (28 px, sunken, r10);
number (`metric`); sub-line (`micro`, muted); right side a mini chart: 3–5 rounded bars
(orange-600 / orange-100) or a thin progress bar (ink + orange segments).
Variant **needs-you**: `orange-50` fill, number in `orange-600`, avatar stack.

**Highlight card** (ref 3 "Loops closed") — fill `orange-600` (or `blue-600` if blue is
chosen), white text, area chart in white at 20% fill, `metric-xl` number + delta line.
Max one per screen.

**Buttons**
| Variant | Look | Use |
|---|---|---|
| Primary | `ink` bg, white text, r999, 40 px, `+` icon | Main page action ("New event") |
| Accent | `orange-600` bg, white | The decision on a detail view ("Approve", "Send") |
| Pill / secondary | white bg, 1 px `border-strong`, r999 | Filters ("Last 7 days ⌄"), Export, Edit |
| Ghost pill | `surface-sunken` bg, no border | Card header actions |
| Icon button | 36 px circle, white + border | Bell (with red count dot), ⌃ ⌄ ⋯ |

**Status pills** (ref 2) — r999, height 22, `micro` 500, a 6 px dot or ring before the text:
| Style | Look | Examples |
|---|---|---|
| Soft | tinted bg, coloured dot | Paid (blue-50), On track (success bg), Pending (sunken) |
| Outlined | white bg, 1 px border, hollow ring | Sent, Draft, Waitlist |
| Solid dark | `ink` bg, white text | Cancelled, Refunded, Banned |
| Soft orange | `orange-100` bg, `orange-700` text | At risk, Needs review |

**Segmented progress** (ref 3 "2 of 5 gates") — N equal segments 4 px high, 4 px gaps, r999;
passed = `blue-600`, failed = `danger`, pending = `border`. Label right: "4 of 6 checks".
Used for approval checks, event setup progress, seat fill.

**List item** (ref 1 "Needs you") — 40 px icon circle (sunken) · title (`body` 500) · meta
(`small` muted) · time right (`micro` muted) · optional inline action pill (orange "Review").
Highlighted row: `orange-50` bg, r14.

**Runway timeline** (ref 1) — rows = events (thumbnail 32 px r8, title, "Starts Dec 4 · Kochi");
x-axis = dates, vertical `ink` line + dark "Today" chip; per row a track line with milestone
dots (hollow = upcoming, solid = done, orange = at risk) and an optional orange label
("Sales slow"). Status pill at the end of each row.

**Heat-calendar** (ref 1 "Deadlines") — 7 columns (Mon–Sun) × weeks, r6 cells, number inside,
orange scale `orange-50` → `orange-600`; today outlined; caption "Busiest day: Friday, Dec 4".

**Gauge** (ref 3) — 3 arcs with gaps (blue / yellow / coral), round caps, centre `metric-xl`
number + `micro` label, legend dots below, full-width ghost pill action ("Review 19 blocked ›").

**Charts** — no gridlines except a faint baseline; axis labels `micro` muted; line 2 px with a
light area fill; hover shows a vertical dashed line + dot + white tooltip pill ("30 Oct · 47
received"). Bars r12 on top, comparison bars in `blue-200`, focus bar `blue-600` with a delta
bubble ("+9%"), blocked bar hatched. Library: **Recharts**.

**Inputs** — 44 px, r12, `surface-sunken` bg, no border until focus (2 px `blue-600` ring).
Search shows a `/` key hint chip on the right.

**Toast** (ref 1) — `ink` pill, white `small` text, icon left, "Undo" in orange right,
bottom-centre, 5 s.

**Avatars** — 28 px circles, stacks overlap −8 px with 2 px white ring, "+36" counter chip.

**Empty state** — inside the card: small icon, one sentence of what will appear, one action.

---

## 6. Data table (ref 2) — spec

Used for: admin users, events list, participants, payments, approval queue (list mode).
Built with **TanStack Table** (headless: sizing, ordering, pinning, visibility) + our styles.

```
EVENTS · WEEK 48                                   (overline, blue-600)
Events this week          [▥ Columns 10/10 ⌄] [Comfortable|Normal|Compact] [↺ Reset]
┌──────────┬─────────┬────────┬──────────────────────┬────────┬─────────┬────────┐
│ Code  📌 │ Status  │ Type   │ Title                │  Seats │   Price │ Date   │  ← header: sunken bg,
├──────────┼─────────┼────────┼──────────────────────┼────────┼─────────┼────────┤     micro 500 muted
│ K7Q2XM   │ ● Live  │ Concert│ Fort Kochi Jazz Ni…  │  54/80 │  499,00 │ 14 Dec │  ← mono, right-aligned
│ P3W8LA   │ ○ Draft │ Class  │ Yoga basics          │   0/20 │       – │ 16 Dec │
│ …        │ ● Full  │        │                      │        │         │        │
└──────────┴─────────┴────────┴──────────────────────┴────────┴─────────┴────────┘
10 of 10 columns · Normal · drag headers to reorder           ‹ 1 2 3 ›   Rows 20 ⌄
```

**Toolbar**
- Eyebrow (`overline`, blue) + title (`h2`).
- **Columns** button with live count chip (`10/10`, mono) → menu with a checkbox per column,
  drag handles to reorder, "Show all" at the bottom. Hidden columns persist.
- **Density** segmented control: Comfortable / Normal / Compact → row height **52 / 44 / 36 px**,
  cell padding 16 / 12 / 8.
- **Reset** pill: restores default columns, order, widths, density. After click it turns
  `blue-600` with a check: "Reset done" for 1.5 s (ref 2's "Restablecido").

**Columns**
- **Resize**: drag the header's right edge; 4 px handle turns `blue-600` on hover; min 72 px.
- **Reorder**: drag a header; drop indicator = 2 px blue line.
- **Pin**: first column (id / code) pinned left by default; pin/unpin from header menu; pinned
  column gets the right-side shadow once the table scrolls horizontally.
- **Numbers / money / counts**: Geist Mono, tabular, right-aligned, header right-aligned too.
  Empty value = "–" (muted). Percent with a thin space: "10 %".
- **Text**: one line, ellipsis, full text in a tooltip on hover.
- **Ids / codes**: mono, `blue-600`, link to the detail.
- **Status**: pill (section 5).

**Rows**
- Hover: `surface-sunken`. Selected: `blue-50` + left 2 px blue bar. Divider: 1 px `border`.
- Clickable row opens detail; actions in a `⋯` icon button at the end (appears on hover,
  always visible on touch).
- Sticky header; footer with summary text + pagination + rows-per-page.

**State & behaviour**
- Column visibility, order, widths, pinning and density saved per table in `localStorage`
  (`evenza.table.<key>`), wrapped in try/catch.
- Sorting from header click (▲▼ icon appears on hover), server-side for paginated data.
- Loading: 6 skeleton rows at the current density. Empty: message + action inside the table.
- Keyboard: headers focusable; Enter sorts; column menu fully keyboard operable; resize via
  arrow keys when the handle is focused.
- Mobile: horizontal scroll with the pinned column kept; Compact density default under 600 px.

---

## 7. Motion

Only meaningful motion (refs show subtle, quick transitions):
- Numbers count up once on first load (400 ms), charts draw once (600 ms ease-out).
- Hover/focus transitions 120 ms. Menus fade + scale from 98% in 140 ms.
- Detail view swaps (split inbox) cross-fade 160 ms.
- `prefers-reduced-motion`: all of the above off.

## 8. Accessibility

- Text contrast ≥ 4.5:1 (muted text `#6E727D` on white passes; don't put muted text on canvas
  grey for long text).
- Focus ring: 2 px `blue-600` + 2 px offset on everything interactive.
- Status always has a text label; charts have a visually hidden data summary.
- Hit targets ≥ 36 px; sidebar items 40 px.

---

## 9. Implementing it (frontend)

- MUI stays; the theme gets these tokens (`palette`, `typography`, `shape`, component overrides
  for Button, Card, Chip, TextField, Menu, Tooltip, ToggleButtonGroup, Drawer).
- New shared components: `StatCard`, `HighlightCard`, `SectionCard`, `StatusPill`,
  `SegmentedProgress`, `ListItemRow`, `RunwayTimeline`, `HeatCalendar`, `Gauge`, `DataTable`,
  `Toast` (wrap react-hot-toast), `FilterPill`.
- New deps: `@fontsource/geist-sans`, `@fontsource/geist-mono`, `@tanstack/react-table`, `recharts`.
- Login/register keep the split layout, restyled: grey canvas, white form card, the ticket
  illustration recoloured to white + orange.
- Do it as its own branch **before** step 3 (`feat/02b-design-system`) so every new screen is
  built on it, and restyle the step-2 pages in the same branch.

---

## 9b. Polish rules (from an unslop audit, Dec 2026)

An audit with [unslop](https://github.com/heydamir/unslop) (by Damir Sokolovsky, CC BY 4.0) found the app mostly designed
("light slop"), so only its findings were fixed and the palette, type and layout stayed. Rules that came out of it:

- **Labels are sentence case** at normal tracking: `Workspace`, `Manage · Users`, `Dec` — no uppercase, no wide letter spacing
  (`overline` in the theme is no longer uppercase).
- **One accent in the chrome.** Orange marks actions. The active nav item is a quiet surface step with a hairline, not a
  colour; blue stays for focus rings, charts and info.
- **Titles name the page.** The overview pages are titled `Overview`, with the summary underneath — no greeting headlines.
- **Stat cards show real numbers only.** No decorative mini bars (the old ones were made up).
- **Copy:** no exclamation marks, no tick or emoji characters in text, short placeholders, and one-sentence headings and
  subtitles end without a full stop (several sentences keep theirs).
- **The logo passed** a logo-design critique (flat one-colour glyph that reads at 16 px and means something), so it stays.

## 10. Open decisions

1. **Accent:** orange (recommended) or blue?
2. **Sidebar** (ref 3, recommended) or **top nav** (ref 1)?
3. Keep the ticket illustration on login, or a cleaner login (logo + form on canvas)?
4. Dark mode later? (Tokens are named so a dark set can be added.)

## 11. Your notes

-
-
-
