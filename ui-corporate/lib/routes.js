// Craft pages (section fhsPages) whose address a corporate page in code now owns. pages/[slug].jsx skips them:
// two pages on one address stop the build for every event.
// fhs-series-figures has no page of its own: the corporate pages read it (ui-corporate/lib/figures.mjs)
export const OWNED = ['esg', 'contact', 'fhs-advisory-board-terms', 'fhs-series-figures']
