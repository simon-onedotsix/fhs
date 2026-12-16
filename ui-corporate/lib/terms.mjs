// Advisory Board terms (/fhs-advisory-board-terms), from Craft fhsPages entry "fhs-advisory-board-terms" (site fhis),
// switched on after the code that owns the address was live (Dec 2026). The page's "terms" slot: the details box,
// the contents list, the introduction and the numbered sections. Modules, in order:
//   Text "details"  one paragraph per line: <strong>Label</strong> value  (Organiser, Applies to, Updated)
//   Text "intro"    the introduction
//   Text, one per section, any anchor ID: opens with an <h2> (the section title; numbers are added here), then
//                   paragraphs, lists, <h3> subheadings, and <h4> + paragraph pairs (set side by side)
// The hero (title and line under it) and the closing "Questions?" box stay in the code.
import { esc } from './html.mjs'

export const SLUG = 'fhs-advisory-board-terms'

const QUERY = `{ entry(site: "fhis", section: "fhsPages", slug: "${SLUG}") { ... on fhsPages_page_Entry { fhisContentBlocks {
	... on fhisContentBlocks_text_BlockType { anchorId textBlocks { ... on textBlocks_BlockType { body } } }
} } } }`

// Craft rich text -> the tags this page styles; attributes dropped except a link's address
const ALLOWED = new Set(['p', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'a', 'strong', 'em', 'br'])
export function clean(html) {
	return String(html || '')
		.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
		.replace(/<\/?([a-z0-9]+)\b([^>]*)>/gi, (tag, name, attrs) => {
			const n = name.toLowerCase()
			if (!ALLOWED.has(n)) return ''
			if (tag.startsWith('</')) return `</${n}>`
			if (n === 'a') {
				const href = (attrs.match(/href="([^"]*)"/i) || [])[1] || ''
				return /^(https?:|mailto:|\/)/i.test(href) ? `<a href="${href}">` : '<a>'
			}
			return n === 'br' ? '<br>' : `<${n}>`
		})
		.replace(/<p>\s*(&nbsp;| )?\s*<\/p>/g, '')
		.replace(/[ \t]+\n/g, '\n').trim()
}
// names never break across lines (Ahmed's rule 2a): spaces inside them become no-break spaces, in text only
const NAMES = ['Future Hospitality Summit', 'The Bench Conference LLC', 'The Bench', 'FHS World', 'FHS Living', 'UK GDPR', 'UN agency']
const keep = html => html.replace(/(^|>)([^<]+)/g, (m, gt, t) => gt + NAMES.reduce((x, n) => x.split(n).join(n.replace(/ /g, '&nbsp;')), t))
const text = s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const slug = s => text(s).toLowerCase().replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 3).join('-')

// -> { details: [[label, value]], intro, sections: [{ id, title, body }] } or null while the page is switched off
export async function fetchTerms(craft) {
	const blocks = (await craft(QUERY))?.entry?.fhisContentBlocks
	if (!blocks) return null
	const body = b => clean((b.textBlocks || []).map(t => t.body || '').join('\n'))
	const out = { details: [], intro: '', sections: [] }
	for (const b of blocks.filter(Boolean)) {
		const a = (b.anchorId || '').trim().toLowerCase(), h = body(b)
		if (a === 'details') {
			out.details = [...h.matchAll(/<p>\s*<strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])])
		} else if (a === 'intro') {
			out.intro = keep(h)
		} else {
			const m = h.match(/^\s*<h2>([\s\S]*?)<\/h2>([\s\S]*)$/)
			if (!m) continue // a section without its title is not shown
			out.sections.push({ id: `tor-${a || slug(m[1])}`, title: text(m[1]), body: keep(m[2].trim()) })
		}
	}
	if (!out.sections.length) throw new Error('Advisory Board terms: Craft returned no sections')
	return out
}

// <h4> + its paragraph, side by side: consecutive pairs go into one .tor__pair
function pairs(html) {
	return html.replace(/(?:<h4>[\s\S]*?<\/h4>\s*<p>[\s\S]*?<\/p>\s*)+/g, run => {
		const items = [...run.matchAll(/<h4>([\s\S]*?)<\/h4>\s*<p>([\s\S]*?)<\/p>/g)]
		return `<div class="tor__pair">\n          ${items.map(m => `<div><h4>${m[1]}</h4><p>${m[2]}</p></div>`).join('\n          ')}\n        </div>\n        `
	})
}
// one element per line, indented like the saved page
const lines = html => html.replace(/>\s*</g, '>\n<').split('\n').map(l => l.trim()).filter(Boolean)
	.map(l => (/^<\/?(li)\b/.test(l) ? '          ' : '        ') + l).join('\n')
	.replace(/<(ul|ol)>\n\s*/g, '<$1>\n          ').replace(/\n\s*<\/(ul|ol)>/g, '\n        </$1>')

const num = n => String(n + 1).padStart(2, '0')

// paragraphs, list items and titles get the site's line balancer (main.js [data-balance]): CSS balancing stops at
// six lines, and a long paragraph on a phone would otherwise end on one word
const bal = html => html.replace(/<(p|li)>/g, '<$1 data-balance>')

export function renderTerms(d) {
	return `
    <aside class="tor__side">
      <dl class="tor__meta">
${d.details.map(([k, v]) => `        <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
      </dl>
      <nav class="tor__toc" aria-label="Contents">
        <ol>
${d.sections.map((s, n) => `          <li><a href="#${s.id}"><span>${num(n)}</span>${esc(s.title)}</a></li>`).join('\n')}
        </ol>
      </nav>
    </aside>

    <div class="tor__body">
      ${d.intro.replace(/^<p>/, '<p class="tor__intro" data-balance>')}
${d.sections.map((s, n) => `
      <section class="tor__sec" id="${s.id}" aria-labelledby="${s.id}-h">
        <h2 id="${s.id}-h" data-balance><span>${num(n)}</span>${esc(s.title)}</h2>
${bal(pairs(lines(s.body))).replace(/\n\s*$/, '')}
      </section>`).join('\n')}
`
}
