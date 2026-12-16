// Summit city, dates and venue on the corporate pages, from the "events" table of Craft's FHS homepage entry 77020
// (site fhis). Each row names its summit in its stream ("FHS Living", "BRAHIC", ...); logos, colours, links, photos
// and the notes stay in the saved pages. Every list item that shows a summit carries data-summit="<key>".
// Edit in Craft: Entries > FHS Landing Page > Events. Dates and venue only; the city is the row heading.
import { esc } from './html.mjs'

// the stream name in Craft -> the key on the page (several names allowed so a renamed stream still matches)
const KEYS = {
	living: ['fhs living'],
	brahic: ['brahic', 'sahic'],
	sa: ['fhs saudi arabia', 'fhs ksa'],
	africa: ['fhs africa', 'ahif'],
	world: ['fhs world'],
	egypt: ['fhs egypt'],
}
const keyOf = name => Object.keys(KEYS).find(k => KEYS[k].includes(String(name || '').trim().toLowerCase()))

// dates as the CMS's own clock shows them (Europe/London), so a date saved in summer time is not read a day early
const QUERY = `{ entry(site: "fhis", id: 77020) { ... on fhisHomepage_fhisHomepage_Entry { events { ... on events_BlockType {
	heading venue dateOverride
	start: startDate @formatDateTime(format: "Y-m-d", timezone: "Europe/London")
	end: endDate @formatDateTime(format: "Y-m-d", timezone: "Europe/London")
	streams { ... on streams_stream_BlockType { heading } }
} } } } }`

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parts = iso => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d } }

// "23–24 February 2027", "30 April–1 May 2027", "13 April 2027"
export function dateText(start, end) {
	const a = parts(start), b = end ? parts(end) : a
	if (a.y !== b.y) return `${a.d} ${MONTHS[a.m - 1]} ${a.y}–${b.d} ${MONTHS[b.m - 1]} ${b.y}`
	if (a.m !== b.m) return `${a.d} ${MONTHS[a.m - 1]}–${b.d} ${MONTHS[b.m - 1]} ${b.y}`
	if (a.d !== b.d) return `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`
	return `${a.d} ${MONTHS[a.m - 1]} ${a.y}`
}

// a text date ("2027", "November 2027"): the datetime value and the last day it covers
function override(text) {
	const t = text.trim()
	let m = t.match(/^(\d{4})$/)
	if (m) return { datetime: m[1], ends: `${m[1]}-12-31` }
	m = t.match(/^([A-Za-z]+) (\d{4})$/)
	const mi = m ? MONTHS.findIndex(x => x.toLowerCase() === m[1].toLowerCase()) : -1
	if (mi >= 0) {
		const last = new Date(Date.UTC(+m[2], mi + 1, 0)).getUTCDate()
		return { datetime: `${m[2]}-${String(mi + 1).padStart(2, '0')}`, ends: `${m[2]}-${String(mi + 1).padStart(2, '0')}-${last}` }
	}
	return null
}

// -> { living: { city, date, datetime, ends, venue }, ... } or null when the table cannot be used
export async function fetchSummits(craft) {
	const rows = (await craft(QUERY))?.entry?.events
	if (!rows?.length) throw new Error('summits: Craft entry 77020 returned no events')
	const out = {}
	for (const r of rows) {
		const key = keyOf(r.streams?.[0]?.heading)
		if (!key || !r.heading?.trim()) continue
		let date, datetime, ends
		if (r.dateOverride?.trim()) {
			const o = override(r.dateOverride)
			if (!o) continue // a text date the site cannot place: keep the saved one
			date = r.dateOverride.trim(); datetime = o.datetime; ends = o.ends
		} else if (r.start) {
			date = dateText(r.start, r.end); datetime = r.start; ends = r.end || r.start
		} else continue
		out[key] = { city: r.heading.trim(), date, datetime, ends, venue: (r.venue || '').trim() }
	}
	return Object.keys(out).length ? out : null
}

// names and dates never break across lines (Ahmed's rule 2a): spaces inside them become no-break spaces
const nb = s => esc(s).replace(/ /g, '&nbsp;')
const plain = s => s.replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ').trim()

// a venue keeps the saved markup when the words are the same (it may hold hand-set no-break spaces)
const venue = (saved, v) => (plain(saved) === v ? saved : esc(v))

// one list item: city, date, venue and data-ends from the CMS; anything else as saved
function patchItem(li, s) {
	li = li.replace(/data-ends="[^"]*"/, `data-ends="${s.ends}"`)
	// city: keep the saved markup (hand-set line breaks, the "Next" flag) when the words are the same
	li = li.replace(/(<span class="(?:bar|index|summits|psum)__city">)([\s\S]*?)(<span class="bar__flag">|<\/span>)/, (all, open, city, close) =>
		plain(city) === s.city && /<br/.test(city) ? all : `${open}${nb(s.city)}${close}`)  // a hand-set break (wide screens) is kept
	// date: the <time> element, or the About list's date span
	li = li.replace(/<time([^>]*)>([\s\S]*?)<\/time>/, (all, attrs, text) => {
		const a = /datetime="/.test(attrs) ? attrs.replace(/datetime="[^"]*"/, `datetime="${s.datetime}"`) : attrs
		return `<time${a}>${nb(s.date)}</time>`
	})
	li = li.replace(/(<span class="summits__date">)([\s\S]*?)(<\/span>)/, (all, o, text, c) => `${o}${nb(s.date)}${c}`)
	// venue: only the home page's season list shows one
	if (/class="index__item/.test(li)) {
		if (/<span class="index__venue">/.test(li)) {
			li = li.replace(/(\n\s*)?<span class="index__venue">([\s\S]*?)<\/span>/, (all, nl, text) =>
				!s.venue ? '' : `${nl || ''}<span class="index__venue">${venue(text, s.venue)}</span>`)
		} else if (s.venue) {
			li = li.replace(/(<time[^>]*>[\s\S]*?<\/time>)/, `$1\n            <span class="index__venue">${venue('', s.venue)}</span>`)
		}
	}
	return li
}

// every summit list on a page: items patched, then put in date order (the page script moves finished ones last)
export function applySummits(html, summits) {
	return html.replace(/(<(ol|ul)\b[^>]*>)([\s\S]*?)(<\/\2>)/g, (all, open, tag, body, close) => {
		if (!/data-summit="/.test(body)) return all
		const items = [...body.matchAll(/(\s*)(<li\b[^>]*data-summit="(\w+)"[\s\S]*?<\/li>)/g)]
		if (!items.length) return all
		const rest = body.replace(/\s*<li\b[^>]*data-summit="\w+"[\s\S]*?<\/li>/g, '')
		if (rest.trim()) return all // something else in the list: leave it alone
		const lead = items[0][1]
		const patched = items.map(m => ({ li: summits[m[3]] ? patchItem(m[2], summits[m[3]]) : m[2] }))
			.map(x => ({ ...x, ends: (x.li.match(/data-ends="([^"]+)"/) || [])[1] || '9999' }))
		patched.sort((a, b) => a.ends.localeCompare(b.ends))
		return open + patched.map(x => lead + x.li).join('') + body.slice(body.lastIndexOf('</li>') + 5) + close
	})
}
