import { useRouter } from 'next/router'

import { LivingPage } from '../../ui-living/site/page'
import { c } from '../../ui-living/lib/c'
import { MeetWidget, MEET_PATH } from '../../ui-living/sections/meet'
import { loadShare, REVALIDATE } from '../../ui-living/lib/cms'

// The concierge on its own page (Ahmed, 17 Nov 2026), so the team can send the link directly.
//   /living/who-to-meet                 describe who you want to meet (a homepage search arrives as ?q=...)
//   /living/who-to-meet?flow=profile    start from your job title and company; we research it and you correct it
export default function WhoToMeet({ share }) {
	const profile = useRouter().query.flow === 'profile'
	return (
		<LivingPage share={share} page="who-to-meet" path={MEET_PATH} title="FHS Living | Who to meet"
			description="Tell us your brief. Get a shortlist of the companies worth meeting and your plan for both days at FHS Living."
			head={<meta name="robots" content="noindex" />}>
			<section className={c('page-hero')} aria-labelledby="hero-h">
				<div className={c('wrap')}>
					{/* two lines at every width (display type sets on fewer lines: shrink, never add a line); "network together" is ~7.75x the size */}
					<h1 id="hero-h" style={{ fontSize: 'clamp(40px, 6.4vw, 84px)' }}>Let’s build your<br /> <span className={c('accent')}>network</span> together</h1>
					<p className={c('lede')}>{profile
						? 'Tell us your role and company. We suggest who to meet, you check it, and we send your plan for both days.'
						: 'Tell us your brief. We shortlist the companies worth your time and plan both days around them.'}</p>
				</div>
			</section>
			<section className={c('section')} aria-label="Find who to meet">
				<div className={c('wrap')}>
					<MeetWidget />
				</div>
			</section>
		</LivingPage>
	)
}
WhoToMeet.theme = 'living'

export async function getStaticProps() {
	return { props: { share: await loadShare() }, revalidate: REVALIDATE }
}
