import Link from 'next/link'

import { LivingPage } from '../../ui-living/site/page'
import { c } from '../../ui-living/lib/c'
import { FitTitle } from '../../ui-living/sections/fit'
import { img } from '../../ui-living/lib/format'
import { R } from '../../ui-living/lib/routes'
import { Passes, passOffer, bookBefore } from '../../ui-living/sections/passes'
import { RunningOrder } from '../../ui-living/sections/running-order'

import { loadDen, loadPasses, loadProgramme, loadSpeakers, REVALIDATE, loadShare } from '../../ui-living/lib/cms'
import { HIGH } from '../../ui-living/lib/attrs'
import { denJudges } from '../../ui-living/lib/startup-den'
import den from '../../ui-living/data/startup-den.json'

// the Start-up Den slot shows its judges when Swapcard lists no speakers for it
const isDen = t => new RegExp(den.session, 'i').test(t)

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
					<RunningOrder days={programme.days} sessions={programme.sessions} status={programme.status} />
				</div>
			</section>

			{judges.length > 0 && <section className={c('section section--tight')} aria-labelledby="den-h">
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
			</section>}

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
	const [programme, passes, { people }, denPage] = await Promise.all([loadProgramme(), loadPasses(), loadSpeakers(), loadDen()])
	// the judges are the profiles in the Start-up Den page's "judges" module in Craft (none there: no judges shown here either)
	const judges = denJudges(denPage, people)
	// each speaker card links to the speaker's page when they are in the Speakers group; the Den shows its judges
	const slug = Object.fromEntries(people.map(p => [p.name.toLowerCase(), p.slug]))
	const sessions = programme.sessions.map(x => ({
		...x,
		people: !x.people.length && isDen(x.title) && judges.length ? judges.map(j => ({ name: j.name, title: j.title, company: j.company, photo: j.photo, slug: j.slug, label: 'Judge' }))
			: x.people.map(p => ({ ...p, slug: slug[p.name.toLowerCase()] || null })),
	}))
	return { props: { share: await loadShare(), programme: { ...programme, sessions }, judges, delegate: passOffer(pass(passes, 'Delegate')), investor: passOffer(pass(passes, 'Investor')) }, revalidate: REVALIDATE }
}
