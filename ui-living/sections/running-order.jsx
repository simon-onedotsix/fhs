import { Fragment, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'

import { c } from '../lib/c'
import { mins, trange } from '../lib/format'
import { R } from '../lib/routes'

// The Programme page's running order (17 Dec 2026): every public Swapcard session with its speakers as cards (photo,
// job title, company, linked to their speaker page), one search over titles, descriptions, speakers and companies, a
// day switch (both days by default) and a session-type filter, workshops that run together laid out room by room, and per session "Add to
// calendar" and "Copy link". Without JavaScript the full programme is listed and the tools stay hidden.
// URL: ?day=2&type=workshops&q=savills keeps a view shareable; #s-<id> opens a session (Copy link gives that address).

const TYPES = [
	['main-stage', 'Main stage', ['Main stage']],
	['workshops', 'Workshops', ['Workshops']],
	['networking', 'Networking', ['Networking', 'Reception']],
	['meetings', 'Investor meetings', ['Meetings']],
	['site-visits', 'Site visits', ['Site visits']],
]
const LABEL = { Meetings: 'Investor meetings', Reception: 'Networking' }
const fold = s => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const LONG = 200 // characters: longer descriptions open with "Read more"

// the search text of a session: its title, description, room, type and every speaker's name, job title and company
const haystack = s => fold([s.title, s.description, s.place, LABEL[s.format] || s.format, ...s.people.flatMap(p => [p.name, p.title, p.company])].join(' '))

// matched words marked in the text
function Hi({ text, terms }) {
	if (!text || !terms.length) return text || null
	const parts = text.split(new RegExp(`(${terms.map(esc).join('|')})`, 'gi'))
	return parts.map((x, i) => (i % 2 ? <mark key={i}>{x}</mark> : <Fragment key={i}>{x}</Fragment>))
}

// Paris clock time as 'YYYY-MM-DD' and 'HH:MM' (?now=2027-02-23T10:20 sets it, to check the "On now" marker)
function parisNow() {
	const forced = typeof window !== 'undefined' && /[?&]now=(\d{4}-\d\d-\d\dT\d\d:\d\d)/.exec(window.location.search)
	if (forced) return { date: forced[1].slice(0, 10), hm: forced[1].slice(11) }
	const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]))
	return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` }
}
const isOn = (s, now) => now && s.date === now.date && s.start <= now.hm && now.hm < s.end

// '2027-02-23', '09:30' (Paris) -> '20270223T083000Z'
function utcStamp(date, hm) {
	const [y, mo, d] = date.split('-').map(Number)
	const off = /GMT([+-]\d+)(?::(\d\d))?/.exec(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', timeZoneName: 'shortOffset' }).format(new Date(Date.UTC(y, mo - 1, d, 12))))
	const offMin = off ? Number(off[1]) * 60 + Math.sign(Number(off[1])) * Number(off[2] || 0) : 60
	return new Date(Date.UTC(y, mo - 1, d) + (mins(hm) - offMin) * 60000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}
const icsText = s => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n')
function addToCalendar(s) {
	const url = `${window.location.origin}${window.location.pathname}#s-${s.id}`
	const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Bench//FHS Living//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
		`UID:fhs-living-2027-${s.id}@futurehospitality.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
		`DTSTART:${utcStamp(s.date, s.start)}`, `DTEND:${utcStamp(s.date, s.end)}`, `SUMMARY:${icsText(`${s.title} (FHS Living)`)}`,
		`LOCATION:${icsText(`${s.place ? s.place + ', ' : ''}Pullman Paris Montparnasse`)}`, `URL:${url}`,
		`DESCRIPTION:${icsText([s.description, s.people.length ? 'Speakers: ' + s.people.map(p => p.name).join(', ') : '', url].filter(Boolean).join('\n\n'))}`,
		'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
	const a = document.createElement('a')
	a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
	a.download = `fhs-living-${s.id}.ics`
	document.body.appendChild(a)
	a.click()
	setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 0)
}

// main-stage sessions one per row; workshops whose times overlap form one block of rooms run side by side
function rowsOf(list) {
	const rows = list.filter(s => s.format !== 'Workshops').map(s => ({ s, start: s.start }))
	const ws = list.filter(s => s.format === 'Workshops').sort((a, b) => mins(a.start) - mins(b.start))
	let block = null
	for (const s of ws) {
		if (block && mins(s.start) < mins(block.end)) {
			block.items.push(s)
			if (s.end > block.end) block.end = s.end
		} else {
			block = { start: s.start, end: s.end, items: [s] }
			rows.push({ block, start: s.start })
		}
	}
	// at the same start a block of rooms comes before the hosted meetings that run alongside it
	return rows.sort((a, b) => mins(a.start) - mins(b.start) || !!b.block - !!a.block)
}

// moderators under their own label, then the speakers; any other Swapcard role or a judge is named on the card
function People({ people, terms }) {
	if (!people.length) return null
	const mods = people.filter(p => p.role === 'Moderator')
	const rest = people.filter(p => p.role !== 'Moderator')
	if (!mods.length) return <Cards people={rest} terms={terms} />
	return (
		<div className={c('spk-groups')}>
			<div><p className={c('spk__group')}>{mods.length > 1 ? 'Moderators' : 'Moderator'}</p><Cards people={mods} terms={terms} /></div>
			{rest.length > 0 && <div><p className={c('spk__group')}>{rest.length > 1 ? 'Speakers' : 'Speaker'}</p><Cards people={rest} terms={terms} /></div>}
		</div>
	)
}

function Cards({ people, terms }) {
	return (
		<ul className={c('spk')}>
			{people.map(p => {
				const inner = (
					<>
						<span className={c('spk__ph')}>{p.photo && <img src={p.photo} width="64" height="78" alt="" loading="lazy" />}</span>
						<span className={c('spk__tx')}>
							{(p.label || (p.role && p.role !== 'Moderator')) && <em>{p.label || p.role}</em>}
							<b><Hi text={p.name} terms={terms} /></b>
							{p.title && <span><Hi text={p.title} terms={terms} /></span>}
							{p.company && <span><Hi text={p.company} terms={terms} /></span>}
						</span>
					</>
				)
				return <li key={p.name}>{p.slug ? <Link href={`${R.speakers}/${p.slug}`} prefetch={false}><a>{inner}</a></Link> : <div>{inner}</div>}</li>
			})}
		</ul>
	)
}

function Session({ s, terms, ready, now, inBlock, open, toggle, copied, copy }) {
	const brk = s.format === 'Break'
	const long = s.description.length > LONG
	const clamp = ready && long && !open && !terms.length
	const on = isOn(s, now)
	return (
		<>
			<h4>{on && <span className={c('now')}>On now</span>}<Hi text={s.title} terms={terms} /></h4>
			{inBlock && <p className={c('slot__room')}>{trange(s.start, s.end)}</p>}
			{s.description && (
				<>
					<p className={c('slot__desc', clamp && 'slot__desc--clamp')}><Hi text={s.description} terms={terms} /></p>
					{ready && long && !terms.length && <button type="button" className={c('more')} aria-expanded={open} onClick={toggle}>{open ? 'Show less' : 'Read more'}</button>}
				</>
			)}
			<People people={s.people} terms={terms} />
			{!inBlock && !brk && <span className={c('fmt')}>{LABEL[s.format] || s.format}</span>}
			{ready && !brk && (
				<p className={c('acts')}>
					<button type="button" onClick={() => addToCalendar(s)}>Add to calendar</button>
					<button type="button" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
				</p>
			)}
		</>
	)
}

export function RunningOrder({ days, sessions, status }) {
	const [ready, setReady] = useState(false)
	const [day, setDay] = useState('all')
	const [type, setType] = useState('*')
	const [q, setQ] = useState('')
	const [open, setOpen] = useState({})
	const [copied, setCopied] = useState(null)
	const [now, setNow] = useState(null)

	const hay = useMemo(() => Object.fromEntries(sessions.map(s => [s.id, haystack(s)])), [sessions])
	const terms = fold(q).split(/\s+/).filter(t => t.length > 1)
	const rawTerms = q.trim().split(/\s+/).filter(t => t.length > 1)
	const typeOf = id => TYPES.find(t => t[0] === id)

	// open a session from the address (#s-<id>): show its day, clear the filters, then scroll to it
	const reveal = id => {
		const s = sessions.find(x => x.id === id)
		if (!s) return
		setDay('all'); setType('*'); setQ('')
		setTimeout(() => document.getElementById(`s-${id}`)?.scrollIntoView({ block: 'start' }), 60)
	}

	useEffect(() => {
		const p = new URLSearchParams(window.location.search)
		const n = parisNow()
		setNow(n)
		// both days unless the address names one (Ahmed, 17 Dec 2026)
		const wanted = p.get('day') && days.find(d => Number(d.n) === Number(p.get('day')))
		setDay(wanted ? wanted.n : 'all')
		if (typeOf(p.get('type'))) setType(p.get('type'))
		if (p.get('q')) setQ(p.get('q'))
		setReady(true)
		const hash = () => { const m = /^#s-(.+)$/.exec(window.location.hash); if (m) reveal(m[1]) }
		hash()
		window.addEventListener('hashchange', hash)
		const tick = setInterval(() => setNow(parisNow()), 60000)
		// the tools stick under the site header, whose height changes as it compacts
		const header = document.getElementById('top')
		const ro = header && new ResizeObserver(() => document.documentElement.style.setProperty('--living-hdr', `${header.offsetHeight}px`))
		if (ro) ro.observe(header)
		return () => { window.removeEventListener('hashchange', hash); clearInterval(tick); if (ro) ro.disconnect() }
	}, []) // eslint-disable-line react-hooks/exhaustive-deps

	// keep the view in the address so it can be shared
	useEffect(() => {
		if (!ready) return
		const p = new URLSearchParams(window.location.search)
		const set = (k, v) => (v ? p.set(k, v) : p.delete(k))
		set('day', day === 'all' ? '' : String(Number(day)))
		set('type', type === '*' ? '' : type)
		set('q', q.trim())
		const qs = p.toString()
		window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? '?' + qs : ''}${window.location.hash}`)
	}, [ready, day, type, q])

	const fits = s => (type === '*' || typeOf(type)[2].includes(s.format)) && terms.every(t => hay[s.id].includes(t))
	const shown = s => !ready || ((day === 'all' || s.day === day) && fits(s))
	const count = sessions.filter(shown).length
	const filtering = ready && (type !== '*' || terms.length > 0)
	const typeCount = id => sessions.filter(s => (day === 'all' || s.day === day) && typeOf(id)[2].includes(s.format) && terms.every(t => hay[s.id].includes(t))).length
	const live = now && sessions.find(s => isOn(s, now))
	const clear = () => { setType('*'); setQ('') }
	const copy = s => () => {
		const url = `${window.location.origin}${window.location.pathname}#s-${s.id}`
		;(navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).catch(() => window.prompt('Copy this link', url))
		setCopied(s.id)
		setTimeout(() => setCopied(x => (x === s.id ? null : x)), 2200)
	}
	const sessionProps = s => ({
		s, terms: rawTerms.length ? rawTerms : [], ready, now,
		open: !!open[s.id], toggle: () => setOpen(o => ({ ...o, [s.id]: !o[s.id] })), copied: copied === s.id, copy: copy(s),
	})

	return (
		<>
			<div className={c('po-bar')} hidden={!ready}>
				<div className={c('po-bar__row')}>
					<div className={c('rail-filter')} role="group" aria-label="Day">
						<button type="button" aria-pressed={day === 'all'} onClick={() => setDay('all')}>Both days</button>
						{days.map(d => <button key={d.n} type="button" aria-pressed={day === d.n} onClick={() => setDay(d.n)}>{d.date.replace(/^(\w{3})\w*/, '$1')}</button>)}
					</div>
					<label className={c('po-search')}>
						<span className={c('vh')}>Search the programme</span>
						<input type="search" value={q} placeholder="Search sessions, speakers, companies" autoComplete="off"
							onChange={e => { setQ(e.target.value); if (e.target.value && day !== 'all') setDay('all') }} />
					</label>
				</div>
				<div className={c('rail-filter')} role="group" aria-label="Session type">
					<button type="button" aria-pressed={type === '*'} onClick={() => setType('*')}>All sessions</button>
					{TYPES.map(([id, label]) => {
						return <button key={id} type="button" aria-pressed={type === id} disabled={!typeCount(id) && type !== id} onClick={() => setType(id)}>{label}</button>
					})}
					{live && <a className={c('po-now')} href={`#s-${live.id}`}>On now: {live.title}</a>}
				</div>
			</div>
			<p className={c('readout')} aria-live="polite">{!filtering ? '' : count ? `${count} session${count === 1 ? '' : 's'}${q.trim() ? ` match “${q.trim()}”` : ''}${type !== '*' ? ` in ${typeOf(type)[1].toLowerCase()}` : ''}.`
				: `No session matches “${q.trim() || typeOf(type)[1]}”${day !== 'all' && !q.trim() ? ' on this day' : ''}.`}</p>

			{ready && count === 0 && (
				<div className={c('po-empty')}>
					<p>Try a surname, a company or a topic such as student housing.</p>
					<button type="button" className={c('btn btn--ghost')} onClick={clear}>Clear the search</button>
				</div>
			)}

			<div className={c('po')}>
				{days.map(d => {
					const list = sessions.filter(s => s.day === d.n && shown(s))
					if (!list.length) return null
					return (
						<div key={d.n} className={c('po__day')}>
							<div className={c('prog__head')}><span className={c('prog__n')} aria-hidden="true">{d.n}</span><div><h3>{d.date}</h3><p>{d.theme}</p></div></div>
							<ul className={c('slots')}>
								{rowsOf(list).map(({ s, block }) => block ? (
									<li key={'b' + block.start} className={c('slot slot--par')}>
										<time>{trange(block.start, block.end)}</time>
										<div>
											<p className={c('par__lead')}>{block.items.length > 1 ? 'Parallel sessions, room by room' : 'In the workshop rooms'}</p>
											<div className={c('par')} style={{ '--rooms': new Set(block.items.map(x => x.place)).size }}>
												{[...new Set(block.items.map(x => x.place))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(room => (
													<div key={room} className={c('par__col')}>
														<p className={c('par__room')}>{room}</p>
														{block.items.filter(x => x.place === room).map(x => (
															<div key={x.id} id={`s-${x.id}`} className={c('par__item', isOn(x, now) && 'is-on')}><Session {...sessionProps(x)} inBlock /></div>
														))}
													</div>
												))}
											</div>
										</div>
									</li>
								) : (
									<li key={s.id} id={`s-${s.id}`} className={c('slot', s.format === 'Break' && 'slot--break', s.format === 'Meetings' && 'slot--meet', isOn(s, now) && 'is-on')}>
										<time>{trange(s.start, s.end)}</time>
										<div><Session {...sessionProps(s)} /></div>
									</li>
								))}
							</ul>
						</div>
					)
				})}
			</div>
			<p className={c('note-line')}>{status} Speakers are announced as they are confirmed. Session titles may change as the programme develops.</p>
		</>
	)
}
