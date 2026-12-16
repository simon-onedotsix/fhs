import { useEffect, useLayoutEffect, useRef } from 'react'
import Head from 'next/head'

import { c, s } from '../lib/c'
import { R, SITE } from '../lib/routes'
import { EventsBar } from './eventsbar'
import { Header } from './header'
import { Footer } from './footer'
import { captureAttribution, trackBookingLinks } from '../lib/attribution'

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

// No-JS fallbacks hang off `nojs`, motion pre-states off `js`. The server renders `nojs`; this script swaps it
// before the first paint, so visitors with JavaScript never see the fallback layout flash.
const swap = `(function(r){r.classList.remove('${s.nojs}');r.classList.add('${s.js}')})(document.getElementById('lv-root'))`

// No single word alone on a last line (Ahmed, 6 Nov 2026), on every Living page and the Living recap pages of other events.
export function noOrphans(rootEl) {
	// join each block's last two words with a no-break space (the space may end the text before a link) and keep a hyphenated last word whole (a word joiner
	// after its hyphens: Firefox breaks there). A join goes back when its box overflows more than before, or when the
	// joined pair cannot fit on one line, where the browser would break INSIDE a word ("Hobden Jone / s" on a partner
	// page, 11 Nov 2026). Reads, writes, reads: two reflows
	const blocks = [...rootEl.querySelectorAll('p, li, dd, figcaption, blockquote, h1, h2, h3, h4')]
	const wide = blocks.map(el => el.scrollWidth)
	const done = []
	blocks.forEach((el, i) => {
		const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
		const nodes = []
		for (let n; (n = tw.nextNode());) if (n.data.trim()) nodes.push(n)
		const last = nodes[nodes.length - 1], prev = nodes[nodes.length - 2]
		if (!last) return
		const edits = []
		let text = last.data, glue = last
		if (/\S[ \t\n]+\S+\s*$/.test(text)) text = text.replace(/[ \t\n]+(\S+\s*)$/, '\u00A0$1')
		else if (prev && /[ \t\n]$/.test(prev.data) && !/\s/.test(text.trim())) { edits.push([prev, prev.data.replace(/[ \t\n]+$/, '\u00A0')]); glue = prev }
		else return
		text = text.replace(/(\S+)(\s*)$/, (m, w, s) => w.replace(/-(?!\u2060)/g, '-\u2060') + s)
		if (text !== last.data) edits.push([last, text])
		done.push([el, wide[i], edits.map(([n]) => [n, n.data]), glue, last])
		for (const [n, t] of edits) n.data = t
	})
	// the glued pair spans two lines; measured from after the last hyphen of the word before the no-break space, since a
	// break at that hyphen is allowed ("Mixed- / Use Developments." in Firefox)
	const pairSplits = (glue, last) => {
		const head = glue.data.slice(0, glue.data.lastIndexOf('\u00A0'))
		const r = document.createRange()
		r.setStart(glue, Math.max(0, head.search(/[^\s-]+$/)))
		r.setEnd(last, last.data.length)
		const rs = [...r.getClientRects()].filter(x => x.width > 1)
		return rs.length > 1 && Math.max(...rs.map(x => x.top)) - Math.min(...rs.map(x => x.top)) > Math.min(...rs.map(x => x.height)) * 0.6
	}
	for (const [el, w, before, glue, last] of done) {
		if (el.scrollWidth > Math.max(w, el.clientWidth) + 1 || pairSplits(glue, last)) for (const [n, t] of before) n.data = t
	}
}

// A brand or event name, and a day-month date, never breaks across two lines (Ahmed, 3 Dec 2026; design principle 2a).
// Text comes from our pages, Craft and Swapcard alike, so the rendered text is joined: no-break spaces inside the name, a
// no-break hyphen in "Start-up", a word joiner after the en dash of "23–24 February". Longest names first.
const NAMES = ['Future Hospitality Summit', 'Branded Residences Forum', 'Accor One Living', 'FHS Saudi Arabia', 'FHS Living',
	'FHS World', 'FHS Africa', 'FHS Egypt', 'The Bench', 'Europe Edition', 'Start-up Den', 'Start Up Den']
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
const JOINS = [
	...NAMES.map(n => [new RegExp(n.replace(/-/g, '[-‑]').replace(/ /g, '[  ]+'), 'g'), n.replace(/ /g, ' ').replace(/-/g, '‑')]),
	[new RegExp(`\\b(\\d{1,2})(?:([–-])⁠?(\\d{1,2}))?[  ]+(${MONTHS})\\b`, 'g'), (m, a, d, b, mo) => `${a}${d ? d + '⁠' + b : ''} ${mo}`],
]
export function keepNames(rootEl) {
	const tw = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
	for (let n; (n = tw.nextNode());) {
		if (n.parentElement?.closest('script, style, textarea, [contenteditable]')) continue
		let t = n.data
		for (const [re, to] of JOINS) t = t.replace(re, to)
		if (t !== n.data) n.data = t
	}
}

// The picture every Living page shows when its link is shared: the one set in Craft (SEOmatic Global SEO image of the
// FHS Living site, read by loadShare() in ../lib/cms.js and passed in as `share`), else this file (Ahmed, 16 Dec 2026:
// "all the pages of living should show one photo").
// LinkedIn and Facebook cache an image by its address: a new default picture needs a NEW file name, never a replaced file
const SHARE = { url: `${SITE}/assets/img/living/v3/share-20261216.jpg`, width: '1200', height: '630',
	alt: 'FHS Living: Where hospitality reimagines real estate. 23–24 February 2027, Pullman Paris Montparnasse.' }

// The shell every FHS Living page shares: head tags, events bar, header, footer. `path` overrides the canonical URL for
// pages under a section (a case study page sits under page "case-studies").
export function LivingPage({ page, path, share, title, description, head, children }) {
	const img = share || SHARE
	const root = useRef(null)

	useIsoLayoutEffect(() => {  // client-side navigation does not run the inline script
		root.current.classList.remove(s.nojs)
		root.current.classList.add(s.js)
		// the Living theme paints the page purple and the app paints html white; both show when a phone over-scrolls
		const html = document.documentElement.style, body = document.body.style
		const prev = [html.backgroundColor, body.backgroundColor]
		html.backgroundColor = body.backgroundColor = '#FBD4CD'
		return () => { [html.backgroundColor, body.backgroundColor] = prev }
	}, [])

	useEffect(() => { keepNames(root.current); noOrphans(root.current) }, [])  // names on one line (keepNames), then no single word alone on a last line (noOrphans)

	// ad click tracking (oppref, UTMs, click ids) carried onto booking links: ui-living/lib/attribution.js
	useEffect(() => { captureAttribution(); return trackBookingLinks(root.current) }, [])

	return (
		<>
			<Head>
				<title>{title}</title>
				<meta name="description" content={description} />
				<link rel="canonical" href={SITE + (path || R[page])} />
				<meta property="og:type" content="website" />
				<meta property="og:site_name" content="FHS Living" />
				<meta property="og:title" content={title} />
				<meta property="og:description" content={description} />
				<meta property="og:image" content={img.url} />
				{img.width && <meta property="og:image:width" content={img.width} />}
				{img.height && <meta property="og:image:height" content={img.height} />}
				{img.alt && <meta property="og:image:alt" content={img.alt} />}
				<meta name="twitter:card" content="summary_large_image" />
				<meta name="twitter:image" content={img.url} />
				<meta name="theme-color" content="#FBD4CD" />
				<link rel="icon" type="image/png" href="/assets/favicons/living/favicon-16x16.png" sizes="16x16" />
				{/* Neue Haas Grotesk Text, the brand font, from The Bench's Adobe Fonts web kit (Adobe hosts the files under its
				    licence, so none sit in this public repo). Living pages only; the kit's p.typekit.net call counts page views */}
				<link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
				<link rel="preconnect" href="https://p.typekit.net" crossOrigin="anonymous" />
				<link rel="stylesheet" href="https://use.typekit.net/xjp3jcj.css" />
				{head}
			</Head>
			<div id="lv-root" ref={root} className={c('root nojs')} suppressHydrationWarning>
				<script dangerouslySetInnerHTML={{ __html: swap }} />
				<a className={c('skip')} href="#main">Skip to content</a>
				<EventsBar />
				<Header page={page} />
				<main id="main">{children}</main>
				<Footer />
			</div>
		</>
	)
}
