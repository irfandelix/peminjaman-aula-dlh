# Design Direction — Peminjaman Aula DLH Kabupaten Sragen

Reading this as: Internal public-service room booking calendar for DLH Kabupaten Sragen staff, in a clean institutional style, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

## Dials

- **ENERGY 1 (Calm):** Authoritative, readable, zero visual noise.
- **RHYTHM 2 (Balanced):** Calendar-first main view with a focused modal form; two-column admin workspace (settings + validation queue, then approved schedule list).
- **MOTION 1 (Minimal):** Subtle hover/focus transitions only; all non-essential motion disabled under `prefers-reduced-motion: reduce`.

## Palette (WCAG AA >= 4.5:1)

- **Neutral base:** `#f8fafc` (page), `#ffffff` (card/surface), `#0f172a` (primary text), `#334155` (secondary text), `#cbd5e1` (borders)
- **Core 1 (Institutional Blue):** `#1e3a8a` (`blue-900` headings), `#1d4ed8` (`blue-700` interactive text)
- **Core 2 (DLH Emerald):** `#047857` (`emerald-700` primary CTA/approved), `#065f46` on `#ecfdf5` (approved badge)
- **Accent (Pending / Today):** `#c2410c` (`orange-700` today marker/pending), `#9a3412` on `#fff7ed` (pending badge)
- **Danger:** `#be123c` (`rose-700` reject/delete actions)

## Typography & Surfaces

- **Font:** `Plus Jakarta Sans` (loaded via `next/font/google`), sans-serif fallback.
- **Radii:** `rounded-xl` (12px) for inputs/buttons, `rounded-2xl` (16px) for cards/calendar, `rounded-full` only for the today date pill.
- **Elevation:** Flat bordered surfaces (`border-slate-200`) on page; shadow reserved for the active modal and toast.
