# Design System: Arus — Quiet Fintech

## 1. Product Contract

Arus is a private, local-first personal finance application for Indonesian users. The interface must preserve the five primary sections: Ringkasan, Transaksi, Utang, Tabungan, and Pengaturan. All money uses Indonesian Rupiah formatting and Bahasa Indonesia.

Accounting clarity is a non-negotiable product behavior:

- Saldo Utama is the sum of every active account balance.
- Expense decreases the selected source account.
- Income increases the selected destination account.
- Transfer decreases the source account and increases the destination account by the same amount, without changing total net worth.
- Debt payment decreases the selected account and the outstanding debt.
- Receivable payment increases the selected account and decreases the outstanding receivable.
- Savings contributions must clearly communicate whether funds remain part of net worth and must never duplicate money.
- Every financial action captures amount, date, category or type, relevant source and destination accounts, and optional notes.

Never remove, rename, or visually hide a major feature. Decorative decisions must yield to legibility, traceability, balance visibility, and safe transaction entry.

## 2. Visual Theme & Atmosphere

“Quiet Fintech”: calm, precise, premium, and data-led. Dark mode is the primary visual reference. Density is 6/10, variance 4/10, and motion 3/10. The interface feels like a carefully typeset financial ledger adapted for fast mobile use: confident hierarchy, compact rows, restrained surfaces, and almost no decoration.

Financial values dominate. UI chrome recedes. Use elevation only for balance summaries, temporary overlays, and primary action zones. Prefer dividers and spacing over nesting every section inside a card. Do not use glassmorphism as a default material.

## 3. Color Palette & Roles

- **Midnight Canvas** (#0D1014) — app background and navigation foundation.
- **Ledger Background** (#12171C) — secondary page regions.
- **Quiet Surface** (#171D22) — rows, inputs, and contained controls.
- **Elevated Ledger** (#1C2329) — modal sheets, balance summary, and floating controls.
- **Subtle Surface** (#20282E) — pressed and selected neutral states.
- **Primary Ink** (#F4F6F8) — financial values and primary labels.
- **Secondary Ink** (#A8B0B8) — descriptions and account metadata.
- **Muted Ink** (#707982) — timestamps and tertiary metadata, only at accessible sizes.
- **Whisper Border** (rgba(255,255,255,0.08)) — structural dividers.
- **Strong Border** (rgba(255,255,255,0.14)) — focused inputs and selected boundaries.
- **Arus Emerald** (#31C7A1) — the single interactive brand accent for navigation, CTAs, focus, and selected controls.
- **Arus Emerald Active** (#42DAB5) — pressed/active brand state only.
- **Emerald Wash** (rgba(49,199,161,0.12)) — selected background and subtle highlights.
- **Money In** (#36C99B) — income and positive cash movement only.
- **Money Out** (#EF6B6B) — expenses, destructive actions, and insufficient balance only.
- **Debt Amber** (#E6A34B) — debt status and warnings only.
- **Savings Blue** (#55A9D8) — savings progress only.

Semantic colors are reserved for financial meaning. Never tint whole cards red, green, amber, or blue. Apply semantic color to amounts, small icons, progress, or compact status labels.

## 4. Typography Rules

- **Display and Headlines:** Geist, 700, tight but readable tracking. Page title 32 px/38 px; section title 20 px/26 px.
- **Body and Controls:** Geist, 400–600. Body 15 px/22 px; card title 16 px/21 px; metadata 13 px/18 px.
- **Financial Values:** Geist with tabular numerals. Hero amount 42 px/48 px at 650–700; row amount 16 px/21 px at 600.
- **Dense Metadata and IDs:** Geist Mono when available, 12–13 px, tabular numerals.
- **Eyebrow:** Geist 12 px/16 px, 600, uppercase, 0.8 px letter spacing.

Never shrink monetary values below readable size. Use scale-to-fit only as a last resort and keep signs and “Rp” visually attached to the amount. No serif fonts. No Inter. No oversized marketing typography.

## 5. Spacing, Shape, and Elevation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Main horizontal page inset: 20 px on narrow phones, 24 px from 390 px upward.
- Touch targets: minimum 44 × 44 px.
- Cards: 16–20 px radius; only major summary surfaces may use 20 px.
- Inputs and buttons: 14–16 px radius.
- Chips and segmented controls: 12–14 px radius; do not make every control a pill.
- Logo container: 44 × 44 px, 12 px radius, logo optically sized to 24–28 px.
- Shadows: extremely restrained, dark tinted, and used only for overlays or floating actions. No outer glow.

## 6. Core Component Language

### Page structure

Use a compact eyebrow, page title, and one-line subtitle. Section headers place the title left and a short action right. Avoid decorative circles or abstract glowing geometry. Use a flat canvas with subtle separation by tone and spacing.

### Balance summary

Saldo Utama is the dominant value with the supporting phrase “Total seluruh rekening.” Show income, expense, and net as a compact aligned metric strip. Privacy visibility control sits beside the balance. Never confuse Saldo Utama with savings allocation or monthly cash flow.

### Account rows and selectors

Use compact 64–72 px rows with institution logo, account nickname, account type, and right-aligned balance. Known institutions use their recognizable official brand marks in original brand color: BCA, Mandiri/Livin, BRI, BNI, Bank Jago, SeaBank, BNC/neobank, DANA, GoPay, OVO, ShopeePay, LinkAja, Jenius, and blu. Never invent a logo or recolor it emerald. Cash and unknown providers use neutral app-owned outline icons.

Account selectors repeat the same logo and account balance. Selection is indicated with a trailing check/radio mark; it never replaces the logo. Source and destination accounts must be labeled explicitly. Insufficient accounts remain legible and show a clear inline reason when unavailable.

### Transaction rows

Use dense rows with a 40 px semantic icon, transaction name, account, optional time, and right-aligned signed amount. Group rows by day with dividers. Income uses green only on icon and amount; expense uses red only on icon and amount. Tapping a row opens complete details: amount, date, time recorded, category/type, account, resulting balance, notes, and transaction ID.

### Forms

Amount is the visual focus. Labels sit above fields, helper and error text below. Transaction type uses a compact segmented control: Pengeluaran, Pemasukan, Transfer. Account and category selection use bottom sheets or compact selectors to avoid long scrolling. Primary CTA stays reachable above the safe area and only enables when required accounting fields are valid.

### Feedback and safety

Every save action has pressed, loading, success, and error states. Destructive actions require confirmation. Insufficient balances show inline feedback and a clear dialog suggesting eligible accounts. Skeletons match final geometry. Empty states are compact and actionable.

## 7. Navigation

Use a fixed, safe-area-aware bottom bar with five evenly readable items: Ringkasan, Transaksi, Utang, Tabungan, Pengaturan. Each item has an outline icon and full label. Active state uses emerald icon/label and a restrained local background; the entire navigation bar is not a pill. Inactive items use muted gray. Labels never truncate.

## 8. Screen Architecture

1. **Ringkasan:** Saldo Utama, monthly income/expense/net, nonjudgmental insight, top accounts with “Lihat semua”, recent activity, and “Catat transaksi”.
2. **Transaksi:** search, type and period filters, date-grouped dense list, detail sheet, and transaction CTA.
3. **Utang & Piutang:** segmented view, obligation summary, active items, completed history, progress, and clear payment flow.
4. **Tabungan:** total allocated funds, active goal count, compact goal progress, and concise empty state.
5. **Pengaturan:** standard grouped rows for finance, data, privacy, preferences, and about; avoid large cards per row.
6. **Rekening & Saldo:** total active balance followed by Bank, E-wallet, Cash, and Other sections with compact branded rows.
7. **Transaksi Baru:** fast entry with type, amount, category/type, source/destination account, date, notes, and persistent valid CTA.

## 9. Motion & Interaction

- Press feedback: 100–160 ms using opacity and scale only.
- Sheet transitions: 180–240 ms, restrained spring behavior.
- Progress changes: 200–300 ms interpolation.
- Success: one short check/confirmation state; no celebration animation.
- Respect reduced-motion settings.

No perpetual animation, glowing loops, parallax, or ornamental motion. Motion confirms state and preserves spatial context.

## 10. Responsive and Accessibility Rules

- Mobile-first from 320–430 px, responsive on foldables and wider phones.
- No fixed screenshot-derived widths and no horizontal page overflow.
- Respect top, bottom, and gesture-navigation safe areas.
- WCAG AA contrast for text and controls.
- Important state never relies on color alone; pair color with a label, sign, or icon.
- Support dynamic text without clipping account names, monetary values, or navigation labels.
- All actions expose meaningful accessibility labels and states.

## 11. Anti-Patterns — Never Do

- No generic AI dashboard layout.
- No pure black, neon colors, purple glow, gradient text, or random glowing objects.
- No excessive glassmorphism, gradients, pills, oversized cards, or decorative empty space.
- No giant decorative circles, playful illustrations, emojis, or fake institution logos.
- No generic three-card row or identical elevation for every surface.
- No sparkle / star AI cliché icons (`Sparkles`, four-point stars, `✨`, or similar decorative AI glyphs) anywhere in the UI; use neutral functional icons (`bot`, `assistant`, `MessageSquareText`) instead.
- No hidden, renamed, merged, or removed major feature.
- No ambiguous money movement, duplicate savings money, silent negative balances, or transfer that changes net worth.
- No lorem ipsum, fake percentages, or generic foreign account names.
- No copying the visual identity of Revolut, Jago, Livin, Apple Wallet, or another financial product.
