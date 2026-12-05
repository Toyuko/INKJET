# DESKTOP DESIGN SYSTEM — INKJETPRINT

**App:** `apps/desktop`  
**Brand:** INKJETPRINT · More Than Ink.  
**Tone:** Professional industrial technology software (status-first, calm, high contrast).

---

## Brand tokens

| Token | Value | Use |
|---|---|---|
| `--green` | `#78BE20` | Primary actions, active nav, ink bars |
| `--green-dark` | `#4E8F12` | Links, emphasis on tint |
| `--green-tint` | `#EEF6E4` | Selected rows, notes |
| `--black` / `--ink` | `#141414` / `#161616` | Sidebar, primary text |
| `--soft` | `#F4F4F4` | App canvas |
| `--alarm` | `#D64545` | Alarms, danger |
| `--amber` | `#E8A317` | Warnings / not reachable |
| Radius | `10px` cards · `8px` controls | Consistent desktop density |

Typography uses system UI stacks (`Segoe UI` / San Francisco) so the app remains readable offline on printer Soft AP networks (no webfont dependency).

---

## Layout

- **Shell:** 220px dark sidebar + scrollable main (`shell` / `side` / `main`).
- **Navigation:** Printers · Site Gateway · Xonnect & software · Downloads · Account.
- **Keyboard:** Alt/Meta + 1–5 switches sections.
- **Sidebar footer:** Connection indicator, printer status summary, business + user, support phone.
- **Main:** `Header` + `Card` sections; `grid2` / `grid3` collapse under 1100px.

---

## Reusable components (`src/components/ui.tsx`)

| Component | Purpose |
|---|---|
| `Header` | Page title, subtitle, action row |
| `Card` | Section container |
| `StatusPill` | Printing / Idle / Alarm / Not reachable / Not checked yet |
| `InkBars` | Per-head ink levels (low ≤ 15% amber) |
| `Field` | Labelled form control |
| `Problem` | Error alert |
| `EmptyState` | Empty lists |
| `LoadingBlock` | Loading copy |
| `ConnectionDot` | Online / offline |
| `ProgressBar` | Download progress |
| `ConfirmDialog` | Accessible modal confirmations |
| `ago` / `mb` | Relative time / size helpers |

Additional patterns in CSS: `.note`, `.warn`, `.err`, `.blocked`, `.log`, `.qr`, `.badge`.

---

## Status language

Use shared `STATUS_LABEL` / `INK_ALARMS` from `@ijp/shared` — never invent alarm wording.

---

## Interaction rules

- Primary actions use `.btn.primary` (green).
- Destructive actions use `.btn.danger` + `ConfirmDialog` where the action syncs across devices.
- Focus rings are visible (`:focus-visible`).
- Native window chrome stays OS-owned; Web Console opens in a separate Tauri window without app capabilities.
- Xonnect / Net Commander are labelled **Windows-only** on macOS.

---

## Do / don’t

**Do:** status-first printer tables, clear MAC/SSID mono text, honest BLOCKED states for missing installers.  
**Don’t:** fake hardware telemetry, purple marketing gradients, card-heavy dashboards, start/stop printer controls on desktop.
