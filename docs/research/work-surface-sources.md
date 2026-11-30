# Work surfaces: what was taken from published systems, and from where

30 November 2026. For the work-surface parts in
`app-style/desktop/dark-glass.css`, the examples `editor-workspace` and
`settings`, and the skill `.claude/skills/work-surface/`.

**What was taken is numbers and structure, written again in this kit's
own CSS.** No code, icons, fonts or assets were copied from any system
below, so nothing new goes in `THIRD-PARTY-NOTICES.md`. Apple's fonts (SF
Pro, SF Mono) are licensed for Apple platforms only and are not used: the
kit's stack is `"Segoe UI Variable", "Segoe UI", Inter, system-ui`, and
timecode uses `ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas`,
which names fonts the visitor's own system already has and ships none.

**Trust.** VERIFIED: read at the source this session (URL given).
RECALLED: from the published docs as remembered; not re-read this session
because the search tool ran out of credits. Re-check a RECALLED value
before quoting it to anyone.

| What | Value | Source | Trust | Used here as |
|---|---|---|---|---|
| Body text on a desktop | macOS default 13pt, minimum 10pt; Body style 13/16 | [Apple HIG, Typography](https://developer.apple.com/design/human-interface-guidelines/typography) | VERIFIED | `.ws` content 14px, chrome 13px, labels 12px; `tools/audit.js` now holds desktop body copy to 13px, not the phone's 15px |
| Body text on a phone | iOS default 17pt | same page | VERIFIED (via a quote of the same page) | unchanged: the phone floor stays |
| Control heights | Primer small 28px, medium 32px, large 40px | [Primer, Size](https://primer.style/product/primitives/size/) | VERIFIED | `.tbtn` 28px, `.numfield` 24px, `.pane-head` 36px |
| Motion durations by job | Carbon fast-01 70ms (button, toggle), moderate-01 150ms (small expansion); fast-02 110ms, moderate-02 240ms (toasts), slow-01 400ms, slow-02 700ms | [Carbon, Motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion) (fast-01, moderate-01 VERIFIED; the rest from a secondary summary of the same page) | VERIFIED / secondary | the frequency tiers in the skill: frequent 0ms, occasional 120 to 200ms, rare up to 400ms |
| Productive easing | Carbon standard productive `cubic-bezier(0.2, 0, 0.38, 0.9)`; exit `cubic-bezier(0.2, 0, 1, 0.9)` | same | VERIFIED | not adopted: the kit already has one ease-out token (`--ease-out`); noted as the productive alternative |
| "Productive" vs "expressive" motion | Carbon splits motion into productive (work, efficient) and expressive (moments) | same | VERIFIED | the skill's split: a work surface is productive; the home and sign-in may be expressive |
| Target size | 24 x 24 CSS px minimum (WCAG 2.2, 2.5.8) | [WCAG 2.2](https://www.w3.org/TR/WCAG22/#target-size-minimum) | RECALLED (already used by `tools/check.js`) | `tools/audit.js` now uses it for desktop screens |
| Dense table rows | Carbon data table sizes 24, 32, 40, 48 (default), 64px | Carbon, Data table | RECALLED | `.lrow` about 52px with two lines, `.asset` 44px, `.track` 48px |
| Component scale by platform | Adobe Spectrum: a desktop scale and a larger mobile scale (about 1.25x) for the same components | Spectrum, Platform scale | RECALLED | the idea behind `.ws`: the same parts, a denser scale, opted into per screen |
| Command palette | a dialog with a text field and a listbox; the field keeps focus, arrows move `aria-activedescendant`, Enter runs, Esc closes and returns focus | the WAI-ARIA combobox pattern; Radix/cmdk follow it | RECALLED | `.palette` in `editor-workspace` |
| Toasts | a polite live region; a single action; leave on their own (Radix default about 5s); never the only place an error is said | Radix UI Toast; WAI-ARIA `role="status"` | RECALLED | `.toasts` with `role="status"`, 6s, an Undo |
| Materials | translucency is for what floats over content (menus, sheets, popovers); people can turn it off ("Reduce transparency") | Apple HIG, Materials; macOS accessibility settings | RECALLED | opaque panes; glass only on `.palette`; a "Reduce transparency" row in `settings` |
| Reduced motion | motion is optional; honour the system setting | Apple HIG, Motion; `prefers-reduced-motion` | RECALLED (already in the kit) | every new part has a reduced-motion rule; `motion.js` checks it |

## Apple's principles, as this kit reads them

Apple's older HIG named three themes: clarity, deference and depth. In
work-surface terms: **clarity**, text that reads at 13 to 14px with
contrast to spare; **deference**, the chrome is quiet so the work (the
picture, the document) is the brightest thing on screen; **depth**,
layers say what floats, which is why only the palette and the toast are
glass. These are principles, not values, and no Apple asset or wording is
reproduced.

## Linear's redesign

Linear's published write-ups on its 2024 interface refresh describe
reducing visual noise in a dense product: quieter chrome, fewer borders,
hierarchy from text value rather than boxes, and a colour system built in
LCH so tints stay even. Taken here as the "chrome is quiet" rule and the
hairline-not-box panes. RECALLED; read the original before quoting it.

## What was looked at and left

- **Tailwind UI and other paid kits**: not opened, not copied.
- **SF Pro / SF Mono files**: not shipped (Apple-platform licence).
- **Material 3 density tokens** (each step removes 4dp): the idea is the
  same as `.ws`; no values taken.
