// What the FHS Living team edits outside the code: the Founding Advisors, pass prices, articles, the travel page,
// the case studies, the Start-up Den page's words and the share image (SEOmatic) in Craft, partners and the programme in Swapcard. Read when the app is built ("Deploy FHS
// frontend"), and again by each Living page on the live site at most every REVALIDATE seconds, so an edit shows within
// about 5 minutes without a deploy. Each loader returns the shape of its saved snapshot in ui-living/data plus `source`.
// When a source cannot be read, the build falls back to that snapshot, so an outage never stops the build for every
// event, and a refresh on the live site fails, so Next keeps serving the page's last good version.
import { gql } from '@apollo/client'
import craftApolloClient from '../../pages/api/apollo'
import { parseCases, slugify } from './cases'
import { parseProgramme } from './programme'
import { parseDen } from './startup-den'
import { cleanHtml } from './craft-page'
import denPageSaved from '../data/startup-den-page.json'
import advisorsSaved from '../data/advisors.json'
import passesSaved from '../data/passes.json'
import librarySaved from '../data/library.json'
import partnersSaved from '../data/partners.json'
import casesSaved from '../data/cases.json'
import programmeSaved from '../data/programme.json'
import speakersSaved from '../data/speakers.json'
import speakerOrder from '../data/speaker-order.json'

// seconds between a Living page's refreshes on the live site (Next's incremental static regeneration)
export const REVALIDATE = 300
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build'

const SITE = process.env.SITE_HANDLE_LIVING || 'fhsLiving'
// the editorial rules the prototype applies to the roster (site/tools/build.py)
const FOCUS_FIX = { 'Co-living': 'Co-Living', 'Hotel & Resorts': 'Hotels & Resorts', 'Mixed-Use': 'Mixed Use', 'Student Accommodation': 'Student Accommodation (PBSA)' }
const CLASSES = Object.keys(advisorsSaved.counts)
// house style for text written in the CMS: no em dashes, a spaced en dash instead
const tidy = s => s.replace(/\s*—\s*/g, ' – ')
const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const byName = (a, b) => fold(a.name).localeCompare(fold(b.name), 'en')

async function craft(query) {
	const { data } = await craftApolloClient().query({ query: gql(query), fetchPolicy: 'no-cache' })
	return data
}

// At build: one read per build worker, shared by every page that needs it. On the live site: a fresh read each refresh.
function loader(name, read, saved) {
	const live = () => read().then(data => ({ ...data, source: 'live' }))
	if (process.env.NODE_ENV === 'production' && !BUILDING) return live
	let pending
	return () => pending || (pending = live().catch(e => {
		console.warn(`FHS Living: ${name} from the saved snapshot (${e.message})`)
		return { ...saved, source: 'snapshot' }
	}))
}

// Swapcard's organiser API; `query` is given the Living 2027 event's id
async function swapcard(query) {
	const event = process.env.SWAPCARD_EVENT_ID_LIVING_2027
	if (!event || !process.env.SWAPCARD_AUTH_KEY) throw new Error('Swapcard is not configured in this environment')
	const res = await fetch('https://developer.swapcard.com/event-admin/graphql', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Authorization: process.env.SWAPCARD_AUTH_KEY },
		body: JSON.stringify({ query: query(event) }),
	})
	const { data, errors } = await res.json()
	if (errors) throw new Error(errors[0].message)
	return data
}

export const loadAdvisors = loader('Founding Advisors', async () => {
	const d = await craft(`{ group: entry(site: "${SITE}", section: "profileGroups", id: "310153") { ... on profileGroups_default_Entry {
		profiles { ... on profiles_profile_Entry { slug title focus geographies
			avatar { url @transform(width: 720, height: 880, mode: "crop", position: "top-center") }
			positions { ... on positions_BlockType { jobTitle organisation } } } } } } }`)
	const saved = Object.fromEntries(advisorsSaved.people.map(p => [p.slug, p.photo]))
	const people = d.group.profiles.filter(p => p.title).map(p => {
		const pos = (p.positions || [])[0] || {}
		return {
			name: p.title.trim().replace(/\b(Dr|Prof|Mr|Mrs|Ms)\. /g, '$1 '),
			slug: p.slug,
			title: tidy((pos.jobTitle || '').trim()),
			company: tidy((pos.organisation || '').trim()),
			focus: (p.focus || '').split('\n').map(f => f.trim()).filter(Boolean).map(f => FOCUS_FIX[f] || f).filter(f => CLASSES.includes(f)),
			geographies: (p.geographies || '').trim(),
			// our eye-aligned portrait where we have one; an advisor added later shows the CMS photo
			photo: saved[p.slug] || (p.avatar || [])[0]?.url || null,
		}
	})
	if (!people.length) throw new Error('the roster came back empty')
	return {
		people,
		counts: Object.fromEntries(CLASSES.map(k => [k, people.filter(p => p.focus.includes(k)).length])),
		order: CLASSES,
		featured: advisorsSaved.featured.filter(slug => people.some(p => p.slug === slug)),
	}
}, advisorsSaved)

export const loadPasses = loader('pass prices', async () => {
	const d = await craft(`{ entry(site: "*", id: 321756) { fhisContentBlocks { ... on fhisContentBlocks_passes_BlockType {
		passes { ... on passes_passNew_BlockType { passTitle passTaxRate passButtonUrl passPriceBands { startDate endDate value } } } } } } }`)
	const today = new Date().toISOString().slice(0, 10)
	const passes = d.entry.fhisContentBlocks.flatMap(b => b.passes || []).map(p => {
		const bands = p.passPriceBands.map(b => ({ start: b.startDate.slice(0, 10), end: b.endDate.slice(0, 10), ex_vat: Math.round(Number(b.value) / (1 + p.passTaxRate / 100)) }))
		const current = bands.find(b => b.start <= today && today < b.end) || bands[bands.length - 1]
		return { title: p.passTitle, url: p.passButtonUrl, vat_rate: p.passTaxRate, bands, current, next: bands.find(b => b.start >= current.end) || null }
	})
	if (!passes.length) throw new Error('no passes on entry 321756')
	return { read: today, cms_entry: 321756, passes }
}, passesSaved)

// Articles as the CMS lists them, newest first, then the AI event reports we link to (they live outside the CMS)
export const loadLibrary = loader('content library', async () => {
	const d = await craft(`{ entries(site: "${SITE}", section: "contentLibrary", orderBy: "postDate DESC") { ... on contentLibrary_article_Entry {
		slug title postDate excerpt contentTypes { title }
		contentLibraryHero { url @transform(width: 1200) width @transform(width: 1200) height @transform(width: 1200) } } } }`)
	const saved = Object.fromEntries(librarySaved.items.map(i => [i.url, i]))
	const items = d.entries.map(e => {
		const url = `/living/content-library/${e.slug}`
		const hero = (e.contentLibraryHero || [])[0]
		const mine = saved[url]
		return {
			category: (e.contentTypes || [])[0]?.title || 'Article',
			date: new Date(e.postDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Europe/London' }),
			title: tidy(e.title),
			excerpt: tidy((e.excerpt || '').replace(/<[^>]+>/g, '').trim()),
			url,
			...(mine ? { image: mine.image, w: mine.w, h: mine.h } : hero ? { image: hero.url, w: hero.width, h: hero.height } : { image: 'photo/exhibition.jpg', w: 1600, h: 958 }),
		}
	})
	if (!items.length) throw new Error('no articles')
	return { items: [...items, ...librarySaved.items.filter(i => /^https?:/.test(i.url))] }
}, librarySaved)

// Partner tiers in the order of the Swapcard partner-group field, as Simon's original page grouped them
export const loadPartners = loader('partners', async () => {
	const data = await swapcard(event => `{
		event(id: "${event}") { fieldDefinitions { ... on SelectFieldDefinition { id optionsValues { id value translations { language value } } } } }
		exhibitors(eventId: "${event}", page: 1, pageSize: 200) { name logoUrl websiteUrl htmlDescription socialNetworks { type profile }
			fields { ... on SelectField { id } } }
	}`)
	const groups = data.event.fieldDefinitions.find(f => f.id === 'RmllbGREZWZpbml0aW9uXzI5NjgyNg==').optionsValues
	const saved = Object.fromEntries(partnersSaved.tiers.flatMap(t => t.items).map(i => [i.name.toLowerCase(), i]))
	const tiers = groups.map(g => {
		const items = data.exhibitors.filter(x => x.fields.some(f => f.id === g.id))
			.map(x => ({
				name: x.name.trim(), slug: slugify(x.name),
				url: x.websiteUrl ? (/^https?:\/\//.test(x.websiteUrl) ? x.websiteUrl : `https://${x.websiteUrl}`) : null,
				about: x.htmlDescription && x.htmlDescription.replace(/<[^>]+>/g, '').trim() ? tidy(clean(x.htmlDescription)) : null,
				linkedin: (x.socialNetworks || []).find(s => s.type === 'LINKEDIN')?.profile || null,
				// a new partner shows its Swapcard logo, drawn whole inside a 160 x 64 box (object-fit, living.module.css)
				logo: x.logoUrl, w: 160, h: 64,
				// our trimmed logo, sized to equal visual weight (site/tools/size_partner_logos.py), where we have one; a copy cut
				// from a Swapcard file (`from`) gives way when the partner uploads a new logo there
				...(s => (s && (!s.from || s.from === x.logoUrl) ? s : {}))(saved[x.name.toLowerCase()]),
			}))
			.sort(byName) // alphabetical within a tier (Sally, 3 Nov 2026)
		// the group's English name in Swapcard ("Headline Partners"), singular when it holds one partner
		const label = ((g.translations || []).find(t => t.language === 'en_US') || {}).value?.trim() || g.value
		return { tier: items.length === 1 ? label.replace(/([^s])s$/, '$1') : label, items }
	}).filter(t => t.items.length)
	if (!tiers.length) throw new Error('no partner groups')
	return { tiers }
}, partnersSaved)

// every partner once, with its tier in the singular ("Media Partner") and the slug of its page /living/partners/<slug>
export const partnerList = ({ tiers }) => tiers.flatMap(t => t.items.map(x => ({ ...x, slug: x.slug || slugify(x.name), tier: t.tier.replace(/([^s])s$/, '$1') })))

// Swapcard's profile text is the partner's own HTML: keep the text and its formatting, drop anything that could run.
// An allowlist: every tag is rebuilt from its name alone, so none of the partner's attributes survive except a link's
// http(s)/mailto href, and any other < or > is escaped as text
const KEEP = new Set(['p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'a'])
const esc = s => s.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function cleanTag(t) {
	const m = /^<(\/?)([a-z][a-z0-9]*)\b([^>]*)>$/i.exec(t)
	const name = m && m[2].toLowerCase()
	if (!KEEP.has(name)) return ''
	if (m[1]) return name === 'br' ? '' : `</${name}>`
	if (name !== 'a') return `<${name}>`
	const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(m[3])
	const url = href && (href[1] ?? href[2] ?? href[3]).trim()
	return url && /^(https?:\/\/|mailto:)/i.test(url) ? `<a href="${esc(url)}" rel="nofollow noopener">` : '<a>'
}
function clean(html) {
	// split keeps each tag at an odd index (a < starts one only before a letter, /, ! or ?, as in browsers); the text
	// between is escaped
	return html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '').split(/(<[a-z/!?][^>]*>)/i)
		.map((t, i) => i % 2 ? cleanTag(t) : t.replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('')
}

// The Paris running order as the programme team keeps it in Swapcard (rules in ./programme.js)
export const loadProgramme = loader('programme', async () => {
	const d = await swapcard(event => `{ event(id: "${event}") { beginsAt }
		plannings(eventId: "${event}", page: 1, pageSize: 500) { id title place type beginsAt endsAt isPrivate description
			planningSpeakerRoles { role { planningLabel } speakers { firstName lastName jobTitle organization photoUrl } } } }`)
	return parseProgramme(d.plannings, d.event.beginsAt, programmeSaved)
}, programmeSaved)

// The people in the Living 2027 event's "Speakers" group in Swapcard, by surname as on Simon's speaker pages, each with
// the Paris sessions they are on (Swapcard lists a person's sessions across every event, so only this event's count)
const readSpeakers = loader('speakers', async () => {
	const g = await swapcard(event => `{ event(id: "${event}") { groups { id name } } plannings(eventId: "${event}", page: 1, pageSize: 500) { id isPrivate } }`)
	const group = g.event.groups.find(x => /^speakers$/i.test(x.name.trim()))
	if (!group) throw new Error('no Speakers group')
	const ours = new Set(g.plannings.filter(p => !p.isPrivate).map(p => p.id))
	const d = await swapcard(event => `{ eventPerson(eventId: "${event}", cursor: { first: 500 }, filters: [{ shouldBeInGroups: "${group.id}" }]) {
		nodes { firstName lastName jobTitle organization photoUrl biography speakerOnPlannings { id title beginsAt endsAt } } } }`)
	const people = d.eventPerson.nodes.filter(p => p.firstName || p.lastName).map(p => {
		const name = `${(p.firstName || '').trim()} ${(p.lastName || '').trim()}`.trim()
		return {
			name, slug: slugify(name), surname: (p.lastName || '').trim(),
			title: tidy((p.jobTitle || '').trim()), company: tidy((p.organization || '').trim()), photo: p.photoUrl || null,
			bio: (p.biography || '').trim() ? tidy(p.biography.trim()) : null,
			sessions: (p.speakerOnPlannings || []).filter(s => ours.has(s.id)).sort((a, b) => (a.beginsAt > b.beginsAt) - (a.beginsAt < b.beginsAt))
				.map(s => ({ title: s.title.trim(), date: s.beginsAt.slice(0, 10), start: s.beginsAt.slice(11, 16), end: s.endsAt.slice(11, 16) })),
		}
	})
	if (!people.length) throw new Error('no speakers')
	return { people: people.sort((a, b) => fold(a.surname).localeCompare(fold(b.surname), 'en') || byName(a, b)) }
}, speakersSaved)

// the team's running order (data/speaker-order.json) first, then everyone else by surname; live or from the snapshot
const RANK = new Map(speakerOrder.order.map((n, i) => [fold(n), i]))
// A company name typed in capitals in Swapcard reads as shouting (design principles rule 7: no all caps on anything over
// about four words; Ahmed, 23 Nov 2026): three or more words in capitals are set in title case, short words like AG stay.
const SMALL = new Set(['of', 'and', 'the', 'for', 'at', 'in', 'on', 'by', 'to'])
export const orgCase = s => {
	if (!s) return s
	const w = s.split(' ')
	if (w.length < 3 || /[a-z]/.test(s) || !/[A-Z]{2}/.test(s)) return s
	return w.map((x, i) => (x.length <= 2 && !SMALL.has(x.toLowerCase())) ? x : (i > 0 && SMALL.has(x.toLowerCase())) ? x.toLowerCase() : x.charAt(0) + x.slice(1).toLowerCase()).join(' ')
}
const rank = p => (RANK.has(fold(p.name)) ? RANK.get(fold(p.name)) : RANK.size)
export const loadSpeakers = async () => {
	const d = await readSpeakers()
	return { ...d, people: [...d.people].sort((a, b) => rank(a) - rank(b)).map(p => ({ ...p, company: orgCase(p.company) })) } // a stable sort keeps the surname order among the rest
}

// The "Where to stay" text the team keeps on Craft's Travel & Accommodation page. Outlook SafeLinks wrappers,
// pasted from email, are unwrapped to the real address so no mailbox details reach the public page.
export const loadTravel = loader('travel page', async () => {
	const d = await craft(`{ entry(site: "${SITE}", slug: "travel-and-accommodation") { ... on ${SITE}Pages_page_Entry {
		fhisContentBlocks { ... on fhisContentBlocks_flipFlops_BlockType { flipFlops { ... on flipFlops_BlockType { body } } } } } } }`)
	const html = d.entry.fhisContentBlocks.flatMap(b => b.flipFlops || []).map(f => f.body).join('\n')
	if (!html.trim()) throw new Error('no text')
	return { html: tidy(html).replace(/https:\/\/[a-z0-9]+\.safelinks\.protection\.outlook\.com\/\?url=([^&"]+)[^"]*/g, (_, u) => decodeURIComponent(u)) }
}, { html: null })

// The case studies: Craft's "Case studies" Living page (slug case-studies), one Flip Flops module per case, written,
// hidden and reordered there (format in ./cases.js). Until that page is published, previews and local review show
// the saved drafts; production shows only what Craft publishes.
const DRAFTS_OK = process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development'
export const loadCases = loader('case studies', async () => {
	const [{ people }, d] = await Promise.all([loadAdvisors(), craft(`{ entry(site: "${SITE}", slug: "case-studies") {
		... on ${SITE}Pages_page_Entry { fhisContentBlocks {
			... on fhisContentBlocks_text_BlockType { textBlocks { ... on textBlocks_BlockType { body } } }
			... on fhisContentBlocks_flipFlops_BlockType { anchorId flipFlops { ... on flipFlops_BlockType { caption body hero {
				card: url @transform(width: 1200, height: 900, mode: "crop") tile: url @transform(width: 800, height: 1000, mode: "crop")
				og: url @transform(width: 1200, height: 630, mode: "crop") } } } } } } } }`)])
	if (!d.entry) {
		if (DRAFTS_OK) throw new Error('the Craft page is not published yet')
		return { lead: null, cases: [] }
	}
	return parseCases(d.entry.fhisContentBlocks, people, CLASSES, tidy)
}, casesSaved)

// The Start-up Den page's words: Craft's "Start-up Den" Living page (slug startup-den, entry 343948), one module per
// part of the page (format in ./startup-den.js). While that page is switched off in Craft the site shows the words
// saved with the code (data/startup-den-page.json, written by site/tools/seed_startup_den.mts); once it is on, an edit
// shows within about 5 minutes.
const readDen = loader('Start-up Den page', async () => {
	const d = await craft(`{ entry(site: "${SITE}", section: "${SITE}Pages", slug: "startup-den") { ... on ${SITE}Pages_page_Entry { fhisContentBlocks {
		__typename
		... on fhisContentBlocks_text_BlockType { anchorId textBlocks { ... on textBlocks_BlockType { body } } }
		... on fhisContentBlocks_impactFigures_BlockType { anchorId impactFigures { ... on impactFigures_BlockType { figure label } } }
		... on fhisContentBlocks_profilesCarousel_BlockType { anchorId heading text profiles { ... on profiles_profile_Entry { title
			positions { ... on positions_BlockType { jobTitle organisation } }
			avatar { url @transform(width: 720, height: 880, mode: "crop", position: "top-center") } } } } } } } }`)
	return d.entry ? { blocks: d.entry.fhisContentBlocks } : { ...denPageSaved, off: true }
}, denPageSaved)
export async function loadDen() {
	const d = await readDen()
	try {
		return { ...parseDen(d.blocks, cleanHtml), source: d.off ? 'saved (page off in Craft)' : d.source }
	} catch (e) {
		// a module emptied or a date mistyped in Craft: on the live site the refresh fails and Next keeps the last good
		// page; a build (every event at once) must not stop, so it uses the saved words
		if (process.env.NODE_ENV === 'production' && !BUILDING) throw e
		console.warn(`FHS Living: ${e.message}; Start-up Den from the saved words`)
		return { ...parseDen(denPageSaved.blocks, cleanHtml), source: 'snapshot' }
	}
}

// The picture shown when a Living link is shared (LinkedIn, Facebook, WhatsApp, X): ONE image for every Living page
// (Ahmed, 16 Dec 2026). The team sets it in Craft: SEOmatic > Global SEO > site "FHS Living" > SEO Image (SEOmatic crops
// it to 1200x630). While that is empty the pages use the default file named in ../site/page.jsx (SHARE). Returns { url, width, height, alt }
// or null; `null` from Craft means "use the default file".
const readShare = loader('share image', async () => {
	const d = await craft(`{ seomatic(site: "${SITE}", asArray: true) { metaTagContainer } }`)
	const tags = JSON.parse(d.seomatic.metaTagContainer)
	const one = k => { const t = tags[k]; const v = Array.isArray(t) ? t[0] : t; return v && typeof v.content === 'string' ? v.content : null }
	const url = one('og:image')
	return { share: url && /^https:\/\//.test(url) ? { url, width: one('og:image:width'), height: one('og:image:height'), alt: one('og:image:alt') } : null }
}, { share: null })
export async function loadShare() {
	return (await readShare()).share
}
