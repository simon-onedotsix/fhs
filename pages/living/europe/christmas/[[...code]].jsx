import { LivingPage } from '../../../../ui-living/site/page'
import { GiftExperience } from '../../../../ui-living/sections/gift'
import { normaliseCode, findGiftContact, markGiftOpened } from '../../../../ui-living/lib/gift-lookup'
import { loadShare } from '../../../../ui-living/lib/cms'

// The Christmas gift page. Personal links: /living/europe/christmas/<code>, one random code per person, kept in their
// HubSpot contact (living_christmas_gift_code; the full link is in living_christmas_gift). The first name is looked up
// at request time, so adding a person needs no build. No code, or an unknown one, shows the same page without a name.
// When the box is opened the page calls itself with ?opened=1, which stamps living_christmas_gift_opened on the contact
// (a click is needed, so mail scanners that prefetch links do not count as opens). Personal: kept out of search engines.
export default function Christmas({ name, code, share }) {
	return (
		<LivingPage share={share} page="craft" path="/living/europe/christmas" title="FHS Living | A Christmas gift for you"
			description="A Christmas gift from FHS Living, 23–24 February 2027 at Pullman Paris Montparnasse."
			head={<meta name="robots" content="noindex, nofollow" />}>
			<GiftExperience name={name} code={code} />
		</LivingPage>
	)
}
Christmas.theme = 'living'

export async function getServerSideProps({ params, query, res }) {
	res.setHeader('Cache-Control', 'private, no-store')  // a personal page: never cached by the CDN or shared
	const parts = params?.code || []
	if (parts.length > 1) return { notFound: true }
	const code = normaliseCode(parts[0])
	const contact = code ? await findGiftContact(code) : null
	if (contact && query.opened) await markGiftOpened(contact)
	return { props: { share: await loadShare().catch(() => null), name: contact?.firstName || '', code: contact ? code : '' } }
}
