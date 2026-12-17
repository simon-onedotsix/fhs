// The Start-up Den page's words, kept in Craft (Ahmed, 16 Dec 2026: "if we need to make some changes to text or
// anything we can make directly in the cms"): the FHS Living page "Start-up Den" (section FHS Living Pages, slug
// startup-den). Each module carries an Anchor ID that says which part of the page it fills:
//
//   hero      Text: the headline as a heading (a line break splits it in two lines), then the introduction
//   proven    Text: heading and text beside the winners' route
//   who       Text: heading and introduction of "Who should apply"
//   limits    Impact figures: figure + label, one row per limit ("€3M" / "revenue a year at most. …")
//   criteria  Text: one text block per criterion, a small heading then the text
//   apply     Text: heading, introduction, and a link to the application form (its words are the button)
//   dates     Impact figures: date + what happens ("24 January 2027" / "Applications close"). The first row is the
//             closing date (the hero, the countdown and the route card read it); text after a full stop is a note.
//   scoring   Text: heading, introduction, then a bulleted list
//   judges    Profiles carousel (Ahmed, 17 Dec 2026): heading, text and the judges' profiles (photo, name, job title,
//             organisation from each profile). OPTIONAL: while this module is switched off, missing or has no
//             profiles, the page shows no judges section and no hero button to it. Add or remove a judge by adding
//             or removing a profile here. (An older Text module with the same Anchor ID is ignored.)
//   receive   Text: heading, then one text block per group ("Every finalist", "The winner"), each a list
//   alumni    Text: heading and introduction above the logo strip
//
// The winners, the logo strip and the photos stay in code. parseDen() turns the modules into the page's content and
// throws when a required part is missing, so a refresh on the live site keeps the last good page.

const strip = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim()

// one text block's HTML split into its first heading of a level and the rest
function head(html, level) {
	const m = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'i').exec(html)
	return m ? { title: m[1], rest: (html.slice(0, m.index) + html.slice(m.index + m[0].length)).trim() } : { title: '', rest: html.trim() }
}
const items = html => [...(html || '').matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map(m => m[1].trim()).filter(Boolean)
const noLists = html => html.replace(/<(ul|ol)[^>]*>[\s\S]*?<\/\1>/gi, '').trim()

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// "24 January 2027" or "23–24 February 2027": the first and last day as yyyy-mm-dd, and the words without the year
function parseDate(text) {
	const m = /(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?\s+([A-Za-z]+)\s+(\d{4})/.exec(text)
	const mon = m && MONTHS.indexOf(m[3].toLowerCase())
	if (!m || mon < 0) return null
	const iso = d => `${m[4]}-${String(mon + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
	const first = iso(+m[1])
	return { at: first, end: iso(+(m[2] || m[1])), day: text.replace(/\s*\d{4}\s*$/, '').trim(), year: +m[4],
		weekday: DAYS[new Date(`${first}T12:00:00Z`).getUTCDay()], short: `${+m[1]} ${m[3].slice(0, 3)}` }
}

// the judges as the Start-up Den and programme pages show them: each Craft profile, plus the speaker page link (and
// the Swapcard photo when the profile has none) for a judge who is also in the Swapcard Speakers group
export function denJudges(page, speakers) {
	return (page.judges?.people || []).map(j => {
		const p = speakers.find(x => x.name.toLowerCase() === j.name.toLowerCase())
		return { ...j, photo: j.photo || p?.photo || null, slug: p?.slug || null }
	})
}

export function parseDen(blocks, clean) {
	const by = {}
	let jb = null
	for (const b of blocks || []) {
		const a = (b.anchorId || '').trim().toLowerCase()
		if (a === 'judges' && Array.isArray(b.profiles)) { jb = jb || b; continue }  // the judges' Profiles carousel
		if (a && !by[a]) by[a] = b
	}
	// the judges: only from a Profiles carousel that has profiles; otherwise null and the page leaves the section out
	const jp = jb ? jb.profiles.filter(p => p && strip(p.title)) : []
	const judges = jp.length ? {
		title: strip(jb.heading) || 'The judges.',
		intro: clean(jb.text || ''),
		people: jp.map(p => {
			const pos = (p.positions || [])[0] || {}
			return { name: strip(p.title), title: strip(pos.jobTitle), company: strip(pos.organisation), photo: (p.avatar || [])[0]?.url || null }
		}),
	} : null
	const texts = a => (by[a]?.textBlocks || []).map(t => clean(t.body)).filter(Boolean)
	const need = (a, v) => { if (!v || (Array.isArray(v) && !v.length)) throw new Error(`Start-up Den: the "${a}" module is missing or empty`); return v }
	// a section: its heading (from the first text block) and the HTML after it
	const section = a => {
		const [first = '', ...more] = texts(a)
		const h = head(first, 2)
		return { title: need(a, strip(h.title)), intro: h.rest, more }
	}
	const figures = a => (by[a]?.impactFigures || []).map(f => ({ figure: strip(f.figure), label: strip(f.label) })).filter(f => f.figure)

	// hero: a line break in the heading sets the two lines; without one the headline is a single line
	const heroHtml = texts('hero')[0] || ''
	const hh = head(heroHtml, 2)
	const lines = need('hero', hh.title.split(/<br\s*\/?>/i).map(strip).filter(Boolean))
	const hero = { lines, em: +(Math.max(...lines.map(l => l.length)) * 0.5).toFixed(2), lede: hh.rest }

	const dates = need('dates', figures('dates').map(f => {
		const d = parseDate(f.figure)
		if (!d) throw new Error(`Start-up Den: "${f.figure}" in the dates module is not a date like 24 January 2027`)
		const [what, ...note] = f.label.split(/(?<=\.)\s+/)
		return { ...d, what: what.replace(/\.$/, ''), note: note.join(' ') || (d.at === d.end ? d.weekday : '') }
	}))

	// the apply section: the first link is the application form, the rest is the introduction
	const ap = section('apply')
	const link = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(ap.intro)
	const apply = {
		title: ap.title,
		intro: link ? ap.intro.replace(/<p>\s*<a\b[^>]*>[\s\S]*?<\/a>\s*<\/p>/i, '').replace(link[0], '').trim() : ap.intro,
		url: link && /^https:\/\//.test(link[1]) ? link[1].replace(/&amp;/g, '&') : null,
		button: link ? strip(link[2]) || 'Apply to pitch' : null,
	}

	const sc = section('scoring')
	const rc = section('receive')
	const groups = [rc.intro, ...rc.more].map(h => head(h, 3)).filter(g => g.title || items(g.rest).length)
		.map(g => ({ title: strip(g.title), items: items(g.rest), text: noLists(g.rest) }))

	return {
		hero,
		proven: section('proven'),
		who: section('who'),
		limits: need('limits', figures('limits')),
		criteria: need('criteria', texts('criteria').map(h => head(h, 3)).map(g => ({ title: strip(g.title), text: g.rest }))),
		apply,
		dates,
		scoring: { title: sc.title, intro: noLists(sc.intro), items: need('scoring', items(sc.intro)) },
		judges,
		receive: { title: rc.title, groups: need('receive', groups.filter(g => g.items.length)) },
		alumni: section('alumni'),
	}
}
