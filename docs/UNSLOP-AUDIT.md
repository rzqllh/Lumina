# Lumina design refinement

Source: [Unslop by Damir Sokolovsky (@heydamir)](https://github.com/heydamir/unslop), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Applied as an adapted design review, not copied executable code. Reviewed skill blob `76652f47e0fc561cd3086a4462b9c435ccc98d15`, signs `7b6ab40d8684a63c2156ed6910abcc960cf29c42`, and tokens `3d0459a464e6cde9fcf66e27e2c16f41b771b244`. Existing Lumina functionality and violet identity remain intact.

## Direction

- Product: production workspace for photographers and creative studios.
- Character: calm, exact, editorial.
- World: a studio contact sheet and production call sheet, with paper-like neutral surfaces and precise ink.
- Moments: overdue work and actual upcoming shoot dates are the operational highlights.
- Signature: a compact shoot date block and real project numbers, never a decorative chart or invented asset.

## Nine passes

| Pass | Observed issue | Applied refinement |
|---|---|---|
| Spacing | 54px header, 38px controls, 10px micro-gaps, compact mobile rows | 64px shell, 40/44px main controls, 16/24px module and page rhythm; consistent navigation breakpoint and mobile dock clearance. |
| Color | Four colored metric icon tiles and colored decorative panels | Low-chroma neutral ramp; original violet action color retained; semantic overdue and status only. |
| Icons | Sparkle marks used for unrelated actions, arbitrary icon tiles | Existing Lucide set with task-specific icons, quiet 16/18px navigation and dashboard strokes. |
| Copy | Vague production slogan, pipeline/horizon terms, all-caps labels | Concrete photography context, sentence-case metric labels and short empty-state copy. |
| Type | Body 11px meta and negative letter spacing; dense caption hierarchies | 12px captions, 14px small body, 26–30px page heading, tabular numerals and wrapping long amounts. |
| Layout | Segmented pill desktop nav and width constrained to 1152px | Quiet 1440px shell with consistent navigation breakpoint, fluid dashboard, original panel order preserved. |
| Details | Count pills, duplicated colored icon cards, multiple borders | Grouped factual metric strip, quiet numeric counts, neutral borders and real date blocks; meaningful status labels remain. |
| Visuals | Decorative icons doing the work of hierarchy | No stock images, generated visuals, invented metrics, or charts; dates, amounts, project and session details provide content. |
| Motion | `transition-all`, width animation, global reduced-motion transform removal | Explicit transitions; dock indicator scales without reflow; menu entrance; keyboard focus management. Static positioning transforms retained when reduced motion is requested. |

## Verification notes

The source screenshot harness uses an isolated copy and synthetic test-only workspace and dashboard responses, never a real workspace. Initial Vite fixture started successfully; Chromium's wrapper pointed at missing `/usr/lib/chromium/chromium`, and no installed Playwright Firefox/WebKit/Chromium binary was present. Screenshot results are not claimed. A prior browser-download attempt on the executor failed. Visual comparison, mobile safe-area behavior, and touch input therefore remain a browser QA gate rather than assumed proof.

Solid-token contrast calculated from OKLCH to linear sRGB: normal muted text on muted surface 5.43:1, violet link on muted surface 6.05:1, primary button text 5.80:1, interactive border against surface 3.34:1. Danger/warning/success/info text against corresponding subtle backgrounds: 6.04/6.40/7.03/6.63:1. These are source-color calculations, not a rendered/composited accessibility audit.
