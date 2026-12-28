# IdiotQuant product context

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individual investors researching Korean and US equities, from first-time screeners to experienced investors comparing financial data. When their needs conflict, put investors who are new to financial metrics first.

## Product Purpose

Help people discover companies, compare financial evidence, and understand how valuation estimates depend on their assumptions.

## Positioning

IdiotQuant helps individual investors research Korean and US stocks by comparing strategy-specific fair value estimates against a shared reference price. Investors can inspect the financial evidence and model assumptions behind the estimates, then save companies to revisit.

## Operating Context

Investors discover a company, compare it with alternatives, review financial and valuation evidence, and save it to a watchlist to revisit changes.

In the screener, investors can also capture lands on a map to choose screening conditions (an investment build) and send a hero on an expedition with the matching stocks. Letters and a journal report how those stocks did.

## Capabilities and Constraints

- The investment build's game elements (land map, hero, expeditions, gear) exist to bring investors back. Stock discovery and valuation analysis remain the core product.
- Preserve the user's saved watchlist and make loading failures recoverable.
- Design data-heavy screens for narrow phones and keyboard use as well as desktop.

## Evidence on Hand

- The [home screen](app/(home)/page.tsx) and [watchlist](app/(watchlist)/watchlist/WatchlistScreen.tsx) show how users compare reference prices and strategy estimates.
- The [stock analysis screen](app/(analyze)/analyze/page.tsx) presents company data and model assumptions.

## Product Principles

- Show market data, financial periods, currencies, and valuation assumptions alongside the estimates they inform.
- Describe valuation outputs as estimates. Distinguish them from recommendations, price guarantees, and official delisting decisions.
- Make it easy to revisit saved companies and see what changed.
