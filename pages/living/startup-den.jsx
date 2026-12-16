import { useEffect, useState } from 'react'
import Link from 'next/link'

import { LivingPage } from '../../ui-living/site/page'
import { c } from '../../ui-living/lib/c'
import { FitTitle } from '../../ui-living/sections/fit'
import { img } from '../../ui-living/lib/format'
import { R } from '../../ui-living/lib/routes'
import { useInView } from '../../ui-living/lib/use-in-view'

import { loadAdvisors, loadDen, loadSpeakers, REVALIDATE, loadShare } from '../../ui-living/lib/cms'
import { HIGH } from '../../ui-living/lib/attrs'
import den from '../../ui-living/data/startup-den.json'
import denLogos from '../../ui-living/data/startup-den-logos.json'
import facts from '../../ui-living/data/facts.json'

// The page's words, dates, limits, criteria, scoring, prizes and the application link come from Craft's "Start-up Den"
// Living page (Ahmed, 16 Dec 2026; format in ui-living/lib/startup-den.js), read in getStaticProps as `page`. The
// winners, the judges, the logo strip and the photos stay here and in ui-living/data/startup-den*.json.

// the timeline runs from the day the page went up to the last pitch day
const T0 = Date.parse('2026-12-15')
const STAGES = [['Bootstrapped', true], ['Pre-seed', true], ['Seed', true], ['Early Series A', true], ['Series A and later', false]]

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const ALL = den.alumni.flatMap(e => e.startups.map(name => ({ name, event: e.event, logo: denLogos[slug(name)] || null })))
// logos and names-in-type alternate along the strip so neither bunches up
const ALUMNI = (([l, n]) => l.flatMap((x, i) => n[i] ? [x, n[i]] : [x]).concat(n.slice(l.length)))([ALL.filter(a => a.logo), ALL.filter(a => !a.logo)])

// Craft's rich text as paragraphs (the HTML is cleaned on the server by craft-page.js cleanHtml)
const paras = html => { const p = [...(html || '').matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => m[1]); return p.length ? p : (html ? [html] : []) }
const H = html => ({ __html: html })

// Days left to apply, worked out in the visitor's browser (the page itself is cached for minutes).
function useNow() {
	const [now, setNow] = useState(null)
	useEffect(() => { setNow(Date.now()) }, [])
	return now
}

function Route({ close, pitch }) {
	const [ref, inView] = useInView()
	return (
		<ol ref={ref} className={c('denroute', inView && 'is-in')} aria-label="Start-up Den winners and the next stops">
			{den.winners.map((w, i) => (
				<li key={w.event} style={{ '--i': i }}>
					<span className={c('denroute__stop')}>{w.event}</span>
					<figure className={c('denwin')}>
						<img src={img(w.photo)} width="400" height="400" alt={w.name} loading="lazy" />
						<figcaption><b>{w.company}</b><span>{w.name}, {w.title}</span><p>{w.built}</p></figcaption>
					</figure>
				</li>
			))}
			<li className={c('denroute__next')} style={{ '--i': 4 }}>
				<span className={c('denroute__stop')}>FHS Living {pitch.year}</span>
				<a className={c('denwin denwin--open')} href="#apply"><b>Your start-up</b><span>Pitch on {pitch.day.replace(/\s*[–-]\s*/, ' or ')}.</span><span className={c('denwin__go')}>Apply by {close.day}</span></a>
			</li>
			<li className={c('denroute__prize')} style={{ '--i': 5 }}>
				<span className={c('denroute__stop')}>FHS World 2027</span>
				<div className={c('denwin denwin--prize')}><b>The winner&rsquo;s place</b><span>A direct place in Start-up Den at FHS World 2027.</span></div>
			</li>
		</ol>
	)
}

function Timeline({ now, dates }) {
	const T1 = Date.parse(dates[dates.length - 1].end)
	const pos = t => Math.min(100, Math.max(0, ((t - T0) / (T1 - T0)) * 100))
	const today = now && now < T1 ? pos(now) : null
	return (
		<div className={c('dentime')}>
			<div className={c('dentime__track')} aria-hidden="true">
				{today !== null && <span className={c('dentime__today')} style={{ left: `${today}%` }}><i>Today</i></span>}
				{dates.map(d => <span key={d.at} className={c('dentime__pin')} style={{ left: `${pos(Date.parse(d.at))}%` }}><i>{d.short}</i></span>)}
			</div>
			<ol className={c('dates')}>
				{dates.map(d => <li key={d.at}><b>{d.day}</b><span>{d.what}</span>{d.note && <i>{d.note}</i>}</li>)}
			</ol>
		</div>
	)
}

function Logos() {
	const rows = [ALUMNI.slice(0, Math.ceil(ALUMNI.length / 2)), ALUMNI.slice(Math.ceil(ALUMNI.length / 2))]
	const item = (a, k, hidden) => (
		<li key={k} className={c('denlogo')} aria-hidden={hidden || undefined} title={hidden ? undefined : `${a.name}, ${a.event}`}>
			{a.logo
				? <img src={img(`den/logos/${slug(a.name)}.png`)} width={a.logo.w} height={a.logo.h} alt={hidden ? '' : a.name} loading="lazy" />
				: <span>{a.name}</span>}
		</li>
	)
	return (
		<div className={c('denlogos')}>
			{rows.map((row, r) => (
				<ul key={r} className={c('denlogos__row', r === 1 && 'denlogos__row--rev')}>
					{row.map((a, i) => item(a, `a${i}`, false))}
					{row.map((a, i) => item(a, `b${i}`, true))}
				</ul>
			))}
		</div>
	)
}

// a section's heading and its first paragraph, in the site's two-column head
function Head({ id, s }) {
	const p = paras(s.intro)[0]
	return <div className={c('head')}><h2 className={c('ruled')} id={id}>{s.title}</h2>{p && <p dangerouslySetInnerHTML={H(p)} />}</div>
}

export default function StartupDen({ page, judges, nAdv, share }) {
	const now = useNow()
	const { dates } = page
	const close = dates[0], pitch = dates[dates.length - 1]
	const CLOSE = Date.parse(`${close.end}T23:59:00+01:00`)  // end of the closing day in Paris
	// calendar days from the visitor's today to the closing day (that day itself shows 0, so the line hides)
	const [y, m, d] = close.end.split('-').map(Number)
	const daysLeft = now && now < CLOSE ? Math.round((Date.UTC(y, m - 1, d) - Date.UTC(...(t => [t.getFullYear(), t.getMonth(), t.getDate()])(new Date(now)))) / 864e5) : null
	const [lede, ...proven] = paras(page.proven.intro)
	const lines = page.hero.lines.map((l, i, a) => (i === a.length - 1 && a.length > 1 ? <span key={i} className={c('accent')}>{l}</span> : l))
	return (
		<LivingPage share={share} page="startup-den" title="FHS Living | Start-up Den" description={`Five founders pitch live at FHS Living, Paris, ${pitch.day} ${pitch.year}. Apply by ${close.day} ${close.year}: living and hospitality tech start-ups built for Europe.`}>
			<section className={c('page-hero')} aria-labelledby="hero-h">
				<div className={c('wrap')}>
					<div>
						<FitTitle em={page.hero.em} lines={lines} />
						{paras(page.hero.lede).map((p, i) => <p key={i} className={c(i === 0 && 'lede')} dangerouslySetInnerHTML={H(p)} />)}
						<div className={c('actions')}><a className={c('btn')} href="#apply">How to apply</a><a className={c('btn btn--ghost')} href="#judges">The judges</a></div>
						<p className={c('page-hero__facts denclock')}>
							<span><b>Applications close {close.weekday} {close.day} {close.year}</b></span>
							{daysLeft > 0 && <span className={c('denclock__n')}><b>{daysLeft}</b> {daysLeft === 1 ? 'day' : 'days'} left to apply</span>}
						</p>
					</div>
					<figure className={c('page-hero__fig')}><div className={c('diamond')}><img src={img('dubai/den-winner.jpg')} width="1600" height="900" alt="The Start-up Den winner receiving the trophy on stage at FHS World, Dubai" {...HIGH} /></div></figure>
				</div>
			</section>

			<section className={c('section')} aria-labelledby="cycle-h">
				<div className={c('wrap')}>
					<div className={c('split split--top')}>
						<div>
							<h2 className={c('ruled')} id="cycle-h">{page.proven.title}</h2>
							{lede && <p className={c('lede')} style={{ marginTop: 20 }} dangerouslySetInnerHTML={H(lede)} />}
							{proven.map((p, i) => <p key={i} style={{ marginTop: 16 }} dangerouslySetInnerHTML={H(p)} />)}
						</div>
						<figure className={c('page-hero__fig')}><div className={c('diamond')}><img src={img('dubai/plenary-full.jpg')} width="1600" height="900" alt="A full plenary room at FHS World, Dubai" loading="lazy" /></div></figure>
					</div>
					<Route close={close} pitch={pitch} />
				</div>
			</section>

			<section className={c('section tint')} aria-labelledby="who-h">
				<div className={c('wrap')}>
					<Head id="who-h" s={page.who} />
					<ul className={c('denlimits')}>
						{page.limits.map(f => <li key={f.figure}><b>{f.figure}</b><span>{f.label}</span></li>)}
					</ul>
					<div className={c('denstage')}>
						<p className={c('label')}>Funding stage</p>
						<ol>{STAGES.map(([s, ok]) => <li key={s} className={c(!ok && 'is-out')}>{s}</li>)}</ol>
					</div>
					<div className={c('crit')}>
						{page.criteria.map(k => <div key={k.title}><b>{k.title}</b>{paras(k.text).map((p, i) => <p key={i} dangerouslySetInnerHTML={H(p)} />)}</div>)}
					</div>
					<ul className={c('classlist')} aria-label="The nine living asset classes">
						{facts.asset_classes.map(x => <li key={x.name}>{x.name}</li>)}
					</ul>
				</div>
			</section>

			<section className={c('section band')} id="apply" aria-labelledby="apply-h">
				<div className={c('wrap')}>
					<Head id="apply-h" s={page.apply} />
					<Timeline now={now} dates={dates} />
					<div className={c('denclockface')} role="img" aria-label="Each finalist has five minutes to pitch, then five minutes of questions from the judges">
						<div><b>5 minutes</b><span>Your pitch</span></div>
						<div><b>5 minutes</b><span>Questions from the judges</span></div>
					</div>
					<div className={c('actions')} style={{ marginTop: 40 }}>
						{page.apply.url && (!now || now < CLOSE)
							? <a className={c('btn btn--light')} href={page.apply.url} target="_blank" rel="noopener noreferrer">{page.apply.button}</a>
							: <p style={{ margin: 0 }}>{page.apply.url ? 'Applications for this edition have closed.' : 'The application form opens here shortly.'}</p>}
					</div>
				</div>
			</section>

			<section className={c('section')} aria-labelledby="score-h">
				<div className={c('wrap')}>
					<Head id="score-h" s={page.scoring} />
					<ul className={c('denlist denlist--cols')}>
						{page.scoring.items.map((x, i) => <li key={i} dangerouslySetInnerHTML={H(x)} />)}
					</ul>
				</div>
			</section>

			<section className={c('section tint')} id="judges" aria-labelledby="judges-h">
				<div className={c('wrap')}>
					<Head id="judges-h" s={page.judges} />
					<ul className={c('directory')}>
						{judges.map(j => {
							const card = (
								<figure>
									<div className={c('window')}>{j.photo && <img src={j.photo} width="360" height="440" alt={j.name} loading="lazy" />}</div>
									<figcaption><b>{j.name}</b><span>{j.title}</span><span>{j.company}</span><span className={c('focus')}>Start-up Den judge</span></figcaption>
								</figure>
							)
							return <li key={j.name} className={c('person')}>{j.slug ? <Link href={`${R.speakers}/${j.slug}`} prefetch={false}><a>{card}</a></Link> : card}</li>
						})}
						<li className={c('person denjudge--tba')}><div className={c('window')}><span>More judges to be announced</span></div></li>
					</ul>
				</div>
			</section>

			<section className={c('section')} aria-labelledby="receive-h">
				<div className={c('wrap')}>
					<div className={c('head')}><h2 className={c('ruled')} id="receive-h">{page.receive.title}</h2></div>
					<div className={c('prize')}>
						{page.receive.groups.map(g => (
							<div key={g.title}>
								{g.title && <h3>{g.title}</h3>}
								{/winner/i.test(g.title) && (
									<div className={c('denticket')}>
										<span className={c('label')}>Admit one</span>
										<b>Start-up Den at FHS World 2027</b>
										<span>A direct place on stage, United Arab Emirates</span>
									</div>
								)}
								<ul className={c('denlist')}>{g.items.map((x, i) => <li key={i} dangerouslySetInnerHTML={H(x)} />)}</ul>
							</div>
						))}
					</div>
				</div>
			</section>

			<section className={c('section section--tight')} aria-labelledby="alumni-h">
				<div className={c('wrap')}>
					<Head id="alumni-h" s={page.alumni} />
				</div>
				<Logos />
			</section>

			<section className={c('section tint section--tight')} aria-label="Keep reading">
				<div className={c('wrap')}><div className={c('close')}>
					<div><h3>See where the pitches sit</h3><p>Two days on where capital is moving and how deals get done.</p><Link href={R.programme} prefetch={false}><a className={c('btn btn--ghost')}>The programme</a></Link></div>
					<div><h3>The room you pitch to</h3><p>Investors, developers, operators and {nAdv} Founding Advisors.</p><Link href={R['who-is-in-the-room']} prefetch={false}><a className={c('btn btn--ghost')}>Who&apos;s in the room</a></Link></div>
				</div></div>
			</section>
		</LivingPage>
	)
}
StartupDen.theme = 'living'

export async function getStaticProps() {
	const [{ people }, advisors, page] = await Promise.all([loadSpeakers(), loadAdvisors(), loadDen()])
	// a judge in the Swapcard Speakers group is drawn from Swapcard and links to the speaker page; otherwise ui-living/data/startup-den.json
	const judges = den.judges.map(j => {
		const p = people.find(x => x.name.toLowerCase() === j.name.toLowerCase())
		return p ? { name: p.name, title: p.title, company: p.company, photo: p.photo, slug: p.slug } : { ...j, slug: null }
	})
	return { props: { share: await loadShare(), page, judges, nAdv: advisors.people.length }, revalidate: REVALIDATE }
}
