import Link from 'next/link'

import { LivingPage } from '../../../ui-living/site/page'
import { c } from '../../../ui-living/lib/c'
import { FitTitle, twoLines } from '../../../ui-living/sections/fit'
import { img } from '../../../ui-living/lib/format'
import { R } from '../../../ui-living/lib/routes'
import { NEW_TAB } from '../../../ui-living/lib/attrs'

import facts from '../../../ui-living/data/facts.json'
import { loadPartners, partnerList, REVALIDATE, loadShare } from '../../../ui-living/lib/cms'

// Swapcard keeps a LinkedIn profile as typed: a full address, "linkedin.com/company/x", "company/x" or just "x" (Sally,
// 30 Nov 2026: Landsberg's "landsberg-residential-consulting" linked back to this page). A bare name is a company page.
const linkedinUrl = p => {
	const s = p.trim().replace(/^https?:\/\//i, '').replace(/^(www\.)?linkedin\.com\/?/i, '').replace(/^\/+/, '')
	return /^https?:\/\//i.test(p.trim()) && /linkedin\.com/i.test(p) ? p.trim()
		: `https://www.linkedin.com/${/^(company|in|showcase|school)\//i.test(s) ? s : `company/${s}`}`
}

// One partner from Swapcard on a URL of its name, as Simon's /world/partners/<id> but named: logo, tier, the profile
// text when Swapcard has one and the partner's website.
export default function Partner({ f, x, share }) {
	return (
		<LivingPage share={share} page="partners" path={`${R.partners}/${x.slug}`} title={`${x.name} | FHS Living`}
			description={`${x.name}, ${x.tier} of FHS Living, Paris, ${f.event.dates}.`}>
			<section className={c('page-hero cs-hero')} aria-labelledby="hero-h">
				<div className={c('wrap')}>
					<div>
						<p className={c('label accent')}>{x.tier}</p>
						{twoLines(x.name) ? <FitTitle {...twoLines(x.name)} /> : <h1 id="hero-h">{x.name}</h1>}
						<p className={c('lede')}>{x.tier} of FHS Living, Paris, {f.event.dates}.</p>
						<div className={c('actions')}>
							{x.url && <a className={c('btn')} href={x.url} {...NEW_TAB}>Visit website</a>}
							{x.linkedin && <a className={c('btn btn--ghost')} href={linkedinUrl(x.linkedin)} {...NEW_TAB}>LinkedIn</a>}
							<Link href={R.partners} prefetch={false}><a className={c('link')}>All partners</a></Link>
						</div>
					</div>
					<figure className={c('pr-logo')}><img src={img(/^https?:/.test(x.logo) ? x.logo : `partners/${x.logo}`)} width={x.w} height={x.h} alt={x.name} /></figure>
				</div>
			</section>

			{x.about && (
				<section className={c('section')} aria-label={`About ${x.name}`}>
					<div className={c('wrap')}><div className={c('pr-about')} dangerouslySetInnerHTML={{ __html: x.about }} /></div>
				</section>
			)}
		</LivingPage>
	)
}
Partner.theme = 'living'

export async function getStaticPaths() {
	return { paths: partnerList(await loadPartners()).map(x => ({ params: { slug: x.slug } })), fallback: 'blocking' }
}

export async function getStaticProps({ params }) {
	const x = partnerList(await loadPartners()).find(p => p.slug === params.slug)
	if (!x) return { notFound: true, revalidate: REVALIDATE }
	return { props: { share: await loadShare(), f: facts, x }, revalidate: REVALIDATE }
}
