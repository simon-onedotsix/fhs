// The FHS series figures (leaders, investors, AUM, business opportunities, signings, the series year and the source
// date) on the home, About and partner pages, from Craft fhsPages entry "fhs-series-figures" (site fhis): one
// "Impact Figures" module whose rows are figure + label. The label says where a figure goes; the team edits the figure.
// In the saved pages each figure sits in <span data-fig="<key>">; a page with no such span is left as it is.
import { esc } from './html.mjs'

export const SLUG = 'fhs-series-figures'

// a row's label -> the key in the pages (first match wins)
const KEYS = [
	['leaders', /leaders/i], // was 'cl' (C-level, 3,000+) until 18 Dec 2026: a 2025 figure the 2026 reports do not support
	['investors', /investor/i],
	['aum', /assets under management|\baum\b/i],
	['opportunities', /opportunit/i],
	['signings', /sign/i],
	['year', /year/i],
	['source', /source|updated/i],
]

const QUERY = `{ entry(site: "fhis", section: "fhsPages", slug: "${SLUG}") { ... on fhsPages_page_Entry { fhisContentBlocks {
	... on fhisContentBlocks_impactFigures_BlockType { impactFigures { ... on impactFigures_BlockType { figure label } } }
} } } }`

// -> { leaders: '2,800+', investors: '496', ... } or null while the Craft page is switched off
export async function fetchFigures(craft) {
	const entry = (await craft(QUERY))?.entry
	if (!entry) return null
	const out = {}
	for (const b of entry.fhisContentBlocks || []) for (const r of b?.impactFigures || []) {
		const key = KEYS.find(([, re]) => re.test(r.label || ''))?.[0]
		if (key && !out[key] && r.figure?.trim()) out[key] = r.figure.trim()
	}
	return Object.keys(out).length ? out : null
}

// "USD 14tn" keeps its currency and number together on one line
const show = v => esc(v).replace(/^(USD|US\$|EUR|€|GBP|£) /, '$1&nbsp;')

// data-fig-drop="+" removes a trailing "+" where the sentence already says "more than"
export function applyFigures(html, figs) {
	return html.replace(/<span data-fig="(\w+)"( data-fig-drop="([^"]*)")?>([\s\S]*?)<\/span>/g, (all, key, _d, drop, now) => {
		let v = figs[key]
		if (!v) return all
		if (drop && v.endsWith(drop)) v = v.slice(0, -drop.length)
		return `<span data-fig="${key}"${_d || ''}>${show(v)}</span>`
	})
}
