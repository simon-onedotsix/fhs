import Link from 'next/link'

import { LivingPage } from '../../ui-living/site/page'
import { c } from '../../ui-living/lib/c'
import { FitTitle } from '../../ui-living/sections/fit'
import { img, trange } from '../../ui-living/lib/format'
import { R } from '../../ui-living/lib/routes'
import { Passes, passOffer, bookBefore } from '../../ui-living/sections/passes'

import { loadPasses, loadProgramme, loadSpeakers, REVALIDATE, loadShare } from '../../ui-living/lib/cms'
import { HIGH } from '../../ui-living/lib/attrs'
import den from '../../ui-living/data/startup-den.json'

const byStart = (a, b) => (a.start > b.start) - (a.start < b.start)

// Swapcard keeps a session's list as one run of text ("... Circle 1 - Who carries ... Circle 2 - ..."): the intro,
// then one bullet per item (Lyza, 30 Nov 2026: The Living Lab "more similar to the description layout on Swapcard")
const ITEM = /\s*(?=\bCircle \d+\s*[-–:])/
function Desc({ text, inline }) {
	const Tag = inline ? 'span' : 'p'
	const [intro, ...items] = text.split(ITEM)
	if (items.length < 2) return <Tag className={c('slot__desc')}>{text}</Tag>
	return (
		<>
			{intro && <Tag className={c('slot__desc')}>{intro}</Tag>}
			<ul>{items.map(x => <li key={x}>{x.replace(/^Circle (\d+)\s*[-–:]\s*/, 'Circle $1: ')}</li>)}</ul>
		</>
	)
}

// the Start-up Den slot names its judges when Swapcard lists no speakers for it
const isDen = t => new RegExp(den.session, 'i').test(t)
const who = (title, names, judges) => (names?.length ? names.join(', ') : isDen(title) ? `Judges: ${judges.map(j => j.name).join(', ')}` : null)

export default function Programme({ programme, judges, delegate, investor, share }) {
	return (
		<LivingPage share={share} page="programme" title="FHS Living | Programme, 23–24 February 2027" description="The FHS Living Paris running order: keynotes and panels in the mornings, then roundtables, masterclasses and hosted investor meetings.">
			<section className={c('page-hero')} aria-labelledby="hero-h">
				<div className={c('wrap')}>
					<div>
						<FitTitle em={8.75} lines={['Built around', <>capital <span className={c('accent')}>deployment.</span></>]} />
						<p className={c('lede')}>Every session answers a question capital allocators, developers and operators are working on now. The stage opens each day. Roundtables and matched meetings follow.</p>
						<div className={c('actions')}><Link href={R.passes} prefetch={false}><a className={c('btn')}>Register to attend</a></Link><a className={c('btn btn--ghost')} href="#running-order">The running order</a></div>
					</div>
					<figure className={c('page-hero__fig')}><div className={c('diamond')}><img src={img('dubai/stage-panel.jpg')} width="1600" height="792" alt="A panel on the FHS Living stage at FHS World, Dubai" {...HIGH} /></div></figure>
				</div>
			</section>

			<section className={c('section')} id="running-order" aria-labelledby="ro-h">
				<div className={c('wrap')}>
					<div className={c('head')}><h2 className={c('ruled')} id="ro-h">The running order.</h2><p>All times are Paris time. Hosted investor meetings run alongside the sessions on both days.</p></div>
					<div className={c('prog')}>
						{programme.days.map(d => (
							<div key={d.n}>
								<div className={c('prog__head')}><span className={c('prog__n')} aria-hidden="true">{d.n}</span><div><h3>{d.date}</h3><p>{d.theme}</p></div></div>
								<ul className={c('slots')}>
									{[...d.items].sort(byStart).map(it => (
										<li key={it.start + it.title} className={c('slot', it.format === 'Break' ? 'slot--break' : it.format === 'Meetings' && 'slot--meet')}>
											<time>{trange(it.start, it.end)}</time>
											<div>
												<h4>{it.title}</h4>
												{it.description && <Desc text={it.description} />}
												{who(it.title, it.speakers, judges) && <p className={c('slot__who')}>{who(it.title, it.speakers, judges)}</p>}
												{it.parallel && <ul>{it.parallel.map((x, i) => <li key={x}>{x}{it.parallelDescriptions?.[i] && <Desc text={it.parallelDescriptions[i]} inline />}{who(x, it.parallelSpeakers?.[i], judges) && <span className={c('slot__who')}>{who(x, it.parallelSpeakers?.[i], judges)}</span>}</li>)}</ul>}
												{it.format !== 'Break' && <span className={c('fmt')}>{it.format}</span>}
											</div>
										</li>
									))}
								</ul>
							</div>
						))}
					</div>
					<p className={c('note-line')}>{programme.status} Speakers are announced as they are confirmed. Session titles may change as the programme develops.</p>
				</div>
			</section>

			<section className={c('section section--tight')} aria-labelledby="den-h">
				<div className={c('wrap')}>
					<div className={c('head')}><h2 className={c('ruled')} id="den-h">The Start&#8209;up<br />Den judges.</h2><p>Judging the FHS Living Start-up Den on Day One.</p></div>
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
					</ul>
				</div>
			</section>

			<section className={c('section tint')} aria-labelledby="talk-h">
				<div className={c('wrap split')}>
					<div>
						<h2 className={c('ruled')} id="talk-h">Talk to the programme team.</h2>
						<p className={c('lede')} style={{ marginTop: 20 }}>Tanja Millner leads the FHS Living programme and its speakers. Send her a session idea or a speaker you think the room should hear.</p>
					</div>
					<div className={c('contact-card contact-card--lg')}><img src={img('team/tanja.jpg')} width="600" height="600" alt="" loading="lazy" /><span><b>Tanja Millner</b>Programme and speakers, The Bench<a className={c('link')} href="mailto:tanja.millner@thebench.com">tanja.millner@thebench.com</a></span></div>
				</div>
			</section>

			<section className={c('section band')} aria-labelledby="pass-h">
				<div className={c('wrap')}>
					<div className={c('head')}><h2 className={c('ruled')} id="pass-h">Every session, every meeting, one pass.</h2><p>{bookBefore(delegate)}</p></div>
					<Passes delegate={delegate} investor={investor} />
				</div>
			</section>
		</LivingPage>
	)
}
Programme.theme = 'living'

const pass = (passes, title) => passes.passes.find(x => x.title.startsWith(title))

export async function getStaticProps() {
	const [programme, passes, { people }] = await Promise.all([loadProgramme(), loadPasses(), loadSpeakers()])
	// a judge in the Swapcard Speakers group is drawn from Swapcard and links to the speaker page; otherwise ui-living/data/startup-den.json
	const judges = den.judges.map(j => {
		const p = people.find(x => x.name.toLowerCase() === j.name.toLowerCase())
		return p ? { name: p.name, title: p.title, company: p.company, photo: p.photo, slug: p.slug } : { ...j, slug: null }
	})
	return { props: { share: await loadShare(), programme, judges, delegate: passOffer(pass(passes, 'Delegate')), investor: passOffer(pass(passes, 'Investor')) }, revalidate: REVALIDATE }
}
