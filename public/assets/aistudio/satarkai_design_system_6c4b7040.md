---
name: "SatarkAI Civic Trust"
description: "A calm, high-clarity civic utility design system for SatarkAI, pairing warm paper surfaces with deep trust teal and urgent vermilion."
---

## Overview

SatarkAI is a public-trust scam and cyber-fraud verification tool built for everyday citizens across India. The interface must feel calm, authoritative, and immediately legible under stress—when someone has just received a threatening "Digital Arrest" call or a suspicious KYC link, visual clutter increases panic. The design system combines warm civic paper surfaces with deep trust teal for primary verification actions and urgent vermilion reserved strictly for 1930 emergency helpline and high-risk scam warnings.

## Colors

The palette pairs warm paper grounds (`#FBF9F6`) with deep trust teal (`#004343` / `#0F5C5C`) for primary actions and calm authority, and urgent vermilion (`#7C0600` / `#9F2011`) reserved for emergency 1930 helpline calls and scam alerts. Semantic status tokens (`success`, `warning`, `error`) are used exclusively for verification verdicts and never decoratively.

```yaml
colors:
  success: "#166534"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#92400E"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#004343"
    on-primary: "#FFFFFF"
    primary-container: "#0F5C5C"
    on-primary-container: "#90D2D1"
    secondary: "#4B6362"
    on-secondary: "#FFFFFF"
    secondary-container: "#CBE5E4"
    on-secondary-container: "#4F6767"
    tertiary: "#7C0600"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#9F2011"
    on-tertiary-container: "#FFB3A6"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FBF9F6"
    on-background: "#1B1C1A"
    surface: "#FBF9F6"
    surface-dim: "#DBDAD7"
    surface-bright: "#FBF9F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F5F3F0"
    surface-container: "#EFEEEB"
    surface-container-high: "#EAE8E5"
    surface-container-highest: "#E4E2DF"
    on-surface: "#1B1C1A"
    surface-variant: "#DBE4E4"
    on-surface-variant: "#3F4948"
    outline: "#6F7978"
    outline-variant: "#BFC8C8"
    inverse-surface: "#30312F"
    inverse-on-surface: "#F2F0ED"
    inverse-primary: "#90D2D1"
  dark:
    primary: "#90D2D1"
    on-primary: "#003737"
    primary-container: "#0F5C5C"
    on-primary-container: "#90D2D1"
    secondary: "#B2CBCB"
    on-secondary: "#1D3434"
    secondary-container: "#334B4B"
    on-secondary-container: "#A1BAB9"
    tertiary: "#FFB4A7"
    on-tertiary: "#670400"
    tertiary-container: "#9F2011"
    on-tertiary-container: "#FFB3A6"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#131412"
    on-background: "#E4E2DF"
    surface: "#131412"
    surface-dim: "#131412"
    surface-bright: "#393938"
    surface-container-lowest: "#0E0E0D"
    surface-container-low: "#1B1C1A"
    surface-container: "#1F201E"
    surface-container-high: "#2A2A28"
    surface-container-highest: "#343533"
    on-surface: "#E4E2DF"
    surface-variant: "#3F4948"
    on-surface-variant: "#BFC8C8"
    outline: "#899392"
    outline-variant: "#3F4948"
    inverse-surface: "#E4E2DF"
    inverse-on-surface: "#30312F"
    inverse-primary: "#216868"
```

## Typography

Headlines use **Plus Jakarta Sans** for clear, approachable geometric authority. Body text and UI controls use **Lato** for effortless legibility across long scam-awareness guides and small labels. Helpline numbers (`1930`, `14440`), UPI IDs, and suspicious URLs use **Red Hat Mono** with `tabular-nums` so digits never blur.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.3px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a centered **Fixed-Max-Width Grid** (`max-w-5xl`, 1024px) for desktop content with a focused `max-w-2xl` (672px) hero checker column, keeping the primary verification task compact above the fold. On mobile, content collapses to a single fluid column with 16px page margins. All spacing follows a strict 4px/8px base rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

SatarkAI uses **flat tonal layering** paired with **crisp 1px borders** (`border-light-outline-variant`) and zero drop shadows. Hierarchy is established by stepping surface containers outward—from `surface` (`#FBF9F6`) to `surface-container-low` (`#F5F3F0`) for secondary bands and `surface-container-lowest` (`#FFFFFF`) for the primary checker card and interactive tiles.

## Shapes

Corners are crisp and structured: `12px` (`rounded-md`) for cards and the main checker container, `8px` (`rounded`) for text inputs, tabs, and primary buttons, and `9999px` (`rounded-full`) for quick-example chips and the `1930` emergency helpline badge.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is immediate and understated. Tab switches, chip selections, and button hover states respond in `120ms` with `ease-out`. Result panels and alert banners enter in `200ms` using a decelerating curve. Nothing loops, pulses, or animates layout properties.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, direct, and protective. Write like a knowledgeable civic helper—never alarmist, never jargon-heavy. Say "Do not share your OTP or transfer money" instead of "Potential social engineering vector detected."
- **Capitalisation:** Sentence case for headings, descriptions, and input placeholders ("Is this a scam?", "Paste your message, link or UPI..."). Title case for short navigation items, scam category titles, and action buttons ("Check for Scam", "Digital Arrest", "Fake KYC").
- **Terminology:** Use "Scam" (not "threat vector"), "Check" (not "scan" or "audit"), "Helpline" (not "support ticket"), and "UPI ID" (not "VPA").
- **Button and action labels:** Action-oriented verb phrases ("Check for Scam", "Call 1930", "Report Scam").
- **Numbers & identifiers:** Always display helpline numbers (`1930`, `14440`), UPI handles (`@oksbi`, `@ybl`), and timestamps in monospace with tabular numerals.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
