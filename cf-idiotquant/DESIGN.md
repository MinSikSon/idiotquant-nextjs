# IdiotQuant design system

## Overview

Calm financial research. Put the evidence people need to judge a company first; keep decoration subordinate to data.

## Colors

The shared palette lives in [app/global.css](app/global.css) and is exposed through [tailwind.config.ts](tailwind.config.ts).

- Use warm neutrals for the canvas and panels. Light mode uses `#F6F3ED` and `#FDFBF7`. Dark mode uses `#20201D` and `#292925`.
- Use gold `#F2C45E` with dark ink `#262117` for primary actions. Use deep teal `#165E54` in light mode and pale teal `#A0D7C5` in dark mode for links.
- Use muted teal fills for selection and a higher-contrast teal for focus. Light mode pairs `#E5ECE7` with `#264F46`. Dark mode pairs `#34423B` with `#C5E7D9`.
- Reserve paper texture for newsletter surfaces.
- Keep positive and negative market movement separate from brand color. Pair color with a signed value or label.
- Do not add gradients, glow, or colored card rails without a clear informational purpose.

## Typography

- Use Open Runde for Latin interface text and Pretendard for Korean and digits. Game and admin screens use Pretendard.
- Use tabular numerals for prices, ratios, dates, and aligned financial values.
- Body and controls should remain readable at 16px on mobile. Secondary labels should generally be at least 12px.
- Preserve user zoom and text enlargement; wrap long company names instead of clipping them.

## Layout

- Use shared page-width presets and align headers, filters, tables, and chart labels to the same content edge.
- Mobile watchlist rows prioritize company and current price, then valuation estimate and signed difference.
- Keep the primary action visible near the page heading.

## Elevation & Depth

- Use a shallow lower edge on shared action buttons that compresses on press.
- Use elevation for the grouped service menu. Keep card surfaces flat and avoid nesting them.

## Shapes

- Default controls and inputs use a 4px radius. Panels and shared action buttons use an 8px radius.
- Touch targets are at least 44px. Use at least 16px text for inputs.

## Components

- Shared navigation uses the warm neutral surface. Desktop navigation items use plain text, a neutral hover fill, and a muted teal active fill.
- Provide one shared stock-search entry point in the navigation.
- Valuation comparisons use one shared price scale with aligned current-price and model-price marks.
- Show loading, empty, error, and missing-data states with clear next steps.
- Keep focus visible and support keyboard navigation. Respect reduced-motion preferences.

## Exceptions

Games have their own visual system. Do not apply financial dashboard spacing or colors to game canvases.
