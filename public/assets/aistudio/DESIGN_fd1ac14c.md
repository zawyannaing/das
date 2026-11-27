---
name: Executive Minimalist
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#45464d'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#76777d'
  outline-variant: '#c6c6cd'
  surface-tint: '#565e74'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#131b2e'
  on-primary-container: '#7c839b'
  inverse-primary: '#bec6e0'
  secondary: '#4648d4'
  on-secondary: '#ffffff'
  secondary-container: '#6063ee'
  on-secondary-container: '#fffbff'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#001e2f'
  on-tertiary-container: '#008cc7'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae2fd'
  primary-fixed-dim: '#bec6e0'
  on-primary-fixed: '#131b2e'
  on-primary-fixed-variant: '#3f465c'
  secondary-fixed: '#e1e0ff'
  secondary-fixed-dim: '#c0c1ff'
  on-secondary-fixed: '#07006c'
  on-secondary-fixed-variant: '#2f2ebe'
  tertiary-fixed: '#c9e6ff'
  tertiary-fixed-dim: '#89ceff'
  on-tertiary-fixed: '#001e2f'
  on-tertiary-fixed-variant: '#004c6e'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.025em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.015em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: -0.005em
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.04em
  data-mono:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: -0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2.5rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system channels the refined utility of high-performance tools like Linear with the understated luxury and authority of Stripe’s executive dashboards. The aesthetic targets founders, C-suite executives, and analytical operators who require absolute clarity, fast parsing, and an aura of high craftsmanship.

The visual style is **Pure Modern Minimalism** with deliberate micro-surface layering:
- **Atmospheric Clarity:** Crisp, distraction-free surfaces paired with hyper-legible typographic rhythms.
- **Understated Precision:** Structural clarity driven by whisper-quiet borders, disciplined alignment, and subtle status indicators rather than aggressive ornamentation.
- **Calm Authority:** Interfaces feel lightweight yet rooted, instilling confidence through balance, airiness, and surgical feedback states.

## Colors

The palette is engineered for prolonged operational focus, minimizing visual fatigue while providing razor-sharp contrast where decisions happen.

- **Background Canvas:** `#F8FAFC` (Slate 50) acts as an expansive, low-glare canvas.
- **Surfaces & Cards:** `#FFFFFF` offers crisp elevation against the tinted canvas.
- **Border Lines:** `#E2E8F0` delivers hair-thin, structural separation without visual heaviness.
- **Typography Matrix:**
  - Primary / Headings: `#0F172A` (Slate 900) for deep, high-contrast clarity.
  - Secondary / Body: `#334155` (Slate 700) for effortless long-form reading.
  - Tertiary / Muted Meta: `#64748B` (Slate 500) for secondary metrics, labels, and timestamps.
- **Status & Badges (Soft Pastels with Deep Ink Text):**
  - **Success (Soft Emerald):** Fill `#ECFDF5`, Border `#A7F3D0`, Text `#065F46`
  - **Warning (Soft Amber):** Fill `#FFFBEB`, Border `#FDE68A`, Text `#92400E`
  - **Critical (Soft Rose):** Fill `#FFF1F2`, Border `#FECDD3`, Text `#9F1239`
  - **Informational / Accent (Soft Indigo):** Fill `#EEF2FF`, Border `#C7D2FE`, Text `#3730A3`

## Typography

Typography establishes an instant sense of executive order. Plus Jakarta Sans handles high-level metrics, section titles, and navigation with sculpted modern geometry. Inter powers body copy, form fields, and compact tables with industry-standard neutral legibility.

- Tight negative tracking (`letterSpacing`) is applied to titles above 16px to recreate the signature dense, premium digital typography of Stripe and Linear.
- Numbers in tables, financial modules, and KPIs leverage tabular lining (`font-feature-settings: 'tnum' 1, 'cv05' 1`) to preserve vertical decimal alignment.
- The `data-mono` role is reserved for transaction hashes, API identifiers, timestamp traces, and inline code tags.

## Layout & Spacing

The layout centers on an airy 12-column responsive fluid grid pinned within a `1440px` maximum viewport container. Executive scanning prioritizes breathing room around high-density data visualizations.

- **Desktop (>=1024px):** 12-column grid, `margin: 2.5rem`, `gutter: 1.5rem`. Side navigation is fixed at `260px` or collapsible to `64px`. KPI cards span 3 or 4 columns.
- **Tablet (768px - 1023px):** 8-column layout, `margin: 1.5rem`, `gutter: 1rem`. Secondary analytical charts wrap into single-column vertical stacks.
- **Mobile (<768px):** 4-column layout, `margin-mobile: 1rem`, `gutter-mobile: 1rem`. Data grids degrade into card-based summary feeds with swipeable metric reels.
- Metric cards enforce internal padding of `space-lg` (`1.5rem`), guaranteeing white space around critical figures and sparklines.

## Elevation & Depth

Visual hierarchy does not rely on heavy drop shadows or harsh contrast lines. Instead, depth is achieved through structural hairline containment and microscopic ambient luminescence.

- **Level 0 (App Canvas):** Tinted `#F8FAFC`, flat.
- **Level 1 (Card & Content Surface):** Solid `#FFFFFF` bordered by a 1px solid `#E2E8F0` stroke. Shadow is minimal: `0 1px 2px 0 rgba(15, 23, 42, 0.04)`.
- **Level 2 (Interactive Flyouts & Menus):** Pure white background with border `#E2E8F0`, accompanied by an ambient diffusion: `0 4px 16px -2px rgba(15, 23, 42, 0.06), 0 2px 4px -1px rgba(15, 23, 42, 0.02)`.
- **Level 3 (Modal Windows & Command Palette):** Pure white container hovering above an ultra-soft backdrop (`rgba(15, 23, 42, 0.25)` with `backdrop-filter: blur(4px)`). Shadow: `0 20px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.03)`.

## Shapes

A balanced `roundedness: 2` (base `8px` / `0.5rem`) creates a clean architectural feel that avoids both harsh brutalist corners and overly playful pill geometry.

- **Inputs, Buttons, and Tags:** Styled at `8px` (`0.5rem`) radius for precision touch and mouse targets.
- **Cards, Panels, and Chart Containers:** `rounded-lg` (`1rem` / `16px`) to frame compound modules cleanly.
- **Flyouts, Modals, and Command Bars:** `rounded-xl` (`1.5rem` / `24px`) to gracefully detach from background layouts.
- **Status Indicator Badges:** Semi-rounded at `6px` or full pill (`9999px`) strictly when displaying binary online/offline dots or small notification counts.

## Components

### Buttons
- **Primary:** Solid `#0F172A` background, white text, 1px transparent border. Hover state transitions softly to `#1E293B`. Active: subtle transform scale `0.99`.
- **Secondary:** `#FFFFFF` background, `#334155` text, 1px solid border `#E2E8F0`. Hover: `#F8FAFC` background with text `#0F172A`.
- **Ghost:** Transparent background, `#64748B` text. Hover: `#F1F5F9` background, `#0F172A` text.
- **Size Specs:** Height `36px` for standard UI, `42px` for primary calls-to-action, font-weight 500.

### Badges & Chips
- **Status Badges:** Height `24px`, padding `0 8px`, border-radius `6px`. Composed of soft pastel tinted backgrounds with matched 1px borders and saturated darker text (e.g., Emerald badge: background `#ECFDF5`, border `#A7F3D0`, text `#065F46`). Include an optional 6px circular status dot inside.
- **Filter Chips:** Height `28px`, white background, border `#E2E8F0`, text `#334155`. When active: border `#0F172A`, text `#0F172A`, background `#F8FAFC`.

### Form Fields & Inputs
- **Base Input:** Height `38px`, background `#FFFFFF`, border `1px solid #CBD5E1`, text `#0F172A`, placeholder `#94A3B8`.
- **Focus State:** 1px border `#0F172A` with an ambient ring: `box-shadow: 0 0 0 3px rgba(15, 23, 42, 0.08)`. Never use aggressive saturated focus outlines.

### Checkboxes & Radios
- **Checkbox:** `16px x 16px`, border `1.5px solid #CBD5E1`, border-radius `4px`. Checked: background `#0F172A`, border `#0F172A`, crisp white SVG check icon.
- **Radio:** `16px x 16px`, circular, border `1.5px solid #CBD5E1`. Checked: border `#0F172A`, inner solid `#0F172A` dot (diameter `6px`).

### Cards & Metrics Tiles
- Pure `#FFFFFF` surface with `1px solid #E2E8F0` border.
- Layout: Top row features metric label in `label-md` (`#64748B`) paired with a pastel trend badge (+12.4%). Middle showcases bold KPI in `headline-lg` (`#0F172A`). Bottom contains subtle trend context or a sparkline chart with zero fill noise.

### Data Tables
- Header: `#F8FAFC` background, height `36px`, uppercase `label-sm` tracking with border-bottom `1px solid #E2E8F0`.
- Row: Height `48px`, background `#FFFFFF`, hover row tint `#F8FAFC` transition speed `150ms`. Border-bottom `1px solid #F1F5F9`.
- Monospace font variant applied to monetary values and IDs.