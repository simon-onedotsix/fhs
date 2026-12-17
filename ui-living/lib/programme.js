import { ampm } from './format.js' // with .js so the self-check (site/tools/check_port_lib.mjs) runs it in plain Node

// Swapcard's sessions for FHS Living Paris -> the running order the Programme page lists and the chart draws to scale.
// Swapcard holds the titles, the times as typed (Paris time) and the rooms; the day themes and the status line are ours
// (ui-living/data/programme.json). Each session lists its speakers as Swapcard assigns them (live since 3 Nov 2026).
// `days` feeds the chart and the venue page; `sessions` (17 Dec 2026) is every public session with its speakers' job
// title, company and photo, for the Programme page's search, filters and speaker cards.

// A session's kind, from its title, then Swapcard's session type, then its room. The chart colours and the format tags
// follow it. Coffee and lunch are breaks even when Swapcard calls them networking; the investor breakfast is not a break.
function kind(s) {
	if (/reception|dinner|drinks/i.test(s.title)) return 'Reception'
	if (/site visit/i.test(s.title)) return 'Site visits'
	if (/investor meeting/i.test(s.title)) return 'Meetings'
	if (/investor breakfast/i.test(s.title)) return 'Networking'
	if (/\b(coffee|lunch|breakfast|break)\b/i.test(s.title)) return 'Break'
	if (/networking|happy hour/i.test(s.title) || /networking/i.test(s.type || '')) return 'Networking'
	return /^workshop/i.test(s.place || '') ? 'Workshops' : 'Main stage'
}

const hm = t => t.slice(11, 16) // '2027-02-23 09:30:00' -> '09:30'
// Swapcard's session description as plain text ('' when there is none). Where the team's text runs two sentences
// together ("it?Co-creative", "question.Three") a space goes back after the stop.
const plain = t => (t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
	.replace(/([a-z][.?!])([A-Z][a-z])/g, '$1 $2')
const people = s => (s.planningSpeakerRoles || []).flatMap(r => (r.speakers || []).map(p => ({ p, role: (r.role || {}).planningLabel || '' })))
// the session's speakers in Swapcard's order, "First Last"
const full = p => `${(p.firstName || '').trim()} ${(p.lastName || '').trim()}`.trim()
const names = s => people(s).map(({ p }) => full(p)).filter(Boolean)
// A speaker's role on the session as Swapcard's planning label names it: "Moderators" -> 'Moderator', the plain
// "Speakers" -> none, any other role the team adds ("Keynotes", "Chairs", "Hosts") -> its singular
const roleOf = r => {
	const t = (r || '').trim()
	if (/moderat/i.test(t)) return 'Moderator'
	if (!t || /^speakers?$/i.test(t)) return null
	return t.replace(/([^s])s$/, '$1')
}
// the same speakers as cards, moderators first (Ahmed, 17 Dec 2026: moderators labelled as such on the agenda)
const cards = s => people(s).filter(({ p }) => full(p)).map(({ p, role }) => ({
	name: full(p), title: (p.jobTitle || '').trim(), company: (p.organization || '').trim(), photo: p.photoUrl || null,
	...(roleOf(role) && { role: roleOf(role) }),
})).sort((a, b) => (b.role === 'Moderator') - (a.role === 'Moderator'))
// Swapcard's id "UGxhbm5pbmdfNDU5NzU5MA==" is base64 for "Planning_4597590": the number makes a short page anchor
const short = id => {
	try { return (/_(\d+)$/.exec(atob(id)) || [])[1] || id } catch { return id }
}
const byStart = (a, b) => (a.start > b.start) - (a.start < b.start)

// the end most sessions of a group share, the earliest on a tie
function commonEnd(ends) {
	const count = e => ends.filter(x => x === e).length
	return [...ends].sort().reduce((best, e) => (count(e) > count(best) ? e : best))
}

// `firstDay`: the event's first day ('2027-02-23 ...'), so a session the evening before would be Day 0
export function parseProgramme(sessions, firstDay, { status, themes }) {
	const open = sessions.filter(s => !s.isPrivate && s.beginsAt && s.endsAt).map(s => ({
		...(s.id && { id: short(s.id) }),
		date: s.beginsAt.slice(0, 10), start: hm(s.beginsAt), end: hm(s.endsAt), title: s.title.trim(), place: s.place || '', format: kind(s),
		speakers: names(s), people: cards(s), description: plain(s.description),
	}))
	if (!open.length) throw new Error('no public sessions')
	const day1 = Date.parse(firstDay.slice(0, 10))
	const n = date => String(Math.round((Date.parse(date) - day1) / 864e5) + 1).padStart(2, '0')
	const dates = [...new Set(open.map(s => s.date))].sort()
	return {
		status,
		days: dates.map(date => {
			const mine = open.filter(s => s.date === date)
			const items = mine.filter(s => s.format !== 'Workshops').map(({ id, start, end, title, format, speakers, description }) => ({ ...(id && { id }), start, end, title, format, speakers, description }))
			// workshops that start together are one slot of parallel sessions, listed by room
			const workshops = mine.filter(s => s.format === 'Workshops')
			for (const start of new Set(workshops.map(s => s.start))) {
				const group = workshops.filter(s => s.start === start).sort((a, b) => a.place.localeCompare(b.place, 'en', { numeric: true }))
				if (group.length === 1) {
					const { id, end, title, format, speakers, description } = group[0]
					items.push({ ...(id && { id }), start, end, title, format, speakers, description })
					continue
				}
				const end = commonEnd(group.map(s => s.end))
				items.push({ ...(group[0].id && { id: group[0].id }), start, end, title: 'Parallel sessions', format: 'Workshops', parallel: group.map(s => (s.end === end ? s.title : `${s.title} (until ${ampm(s.end)})`)), parallelSpeakers: group.map(s => s.speakers), parallelDescriptions: group.map(s => s.description) })
			}
			return {
				n: n(date),
				date: new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
				theme: themes[date] || '',
				items: items.sort(byStart),
			}
		}),
		// every public session in time order, then by room
		sessions: open.map(({ speakers, ...s }) => ({ ...s, day: n(s.date) }))
			.sort((a, b) => (a.date + a.start > b.date + b.start) - (a.date + a.start < b.date + b.start) || a.place.localeCompare(b.place, 'en', { numeric: true })),
	}
}
