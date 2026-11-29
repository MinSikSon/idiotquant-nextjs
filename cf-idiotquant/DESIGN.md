# IdiotQuant design system

## Overview

Calm financial research. Put the evidence people need to judge a company first; keep decoration subordinate to data.

## Colors

The shared palette lives in [app/global.css](app/global.css) and is exposed through [tailwind.config.ts](tailwind.config.ts).

- The onboarding paywall sets the service palette. Use cream `#FAF1E2` and dark brown `#221D18` for the canvas, with the shared panel and border tokens.
- Use gold `#FFCB58` with dark ink `#211E19` for primary actions. Use deep teal `#086557` in light mode and pale teal `#83D6BE` in dark mode for links and focus.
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

- Shared navigation uses a warm paper-colored surface. Desktop navigation items use plain text and neutral hover and active fills.
- Provide one shared stock-search entry point in the navigation.
- Valuation comparisons use one shared price scale with aligned current-price and model-price marks.
- Show loading, empty, error, and missing-data states with clear next steps.
- Keep focus visible and support keyboard navigation. Respect reduced-motion preferences.

## Exceptions

Games have their own visual system. Do not apply financial dashboard spacing or colors to game canvases.
