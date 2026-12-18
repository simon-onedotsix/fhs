// Server-only helpers for the Christmas gift page (pages/living/europe/christmas/[[...code]].jsx).
//
// Each invited person has a random code in their HubSpot contact (living_christmas_gift_code); their personal link is
// /living/europe/christmas/<code>. The page looks the code up here at request time, so a new person needs only a code
// written to their contact in HubSpot: no build, no release. The link carries no name (names in URLs end up in
// analytics and logs), and a code cannot be edited into someone else's.
//
// Uses the site's existing HUBSPOT_ACCESS_TOKEN (Vercel env, the same key pages/api/delegate-auth.js reads contacts
// with). A code HubSpot does not know is a 404 (Ahmed, 16 Dec 2026: the gift must read as exclusive, so a wrong or
// edited code shows "not found", never the gift). If HubSpot cannot be asked (timeout, error), the page falls back to
// the gift without a name, so a real recipient never sees "not found" because of an outage.

const API = 'https://api.hubapi.com'
const CODE = /^[0-9A-HJKMNP-TV-Z]{6,12}$/  // Crockford base32: no I, L, O or U, so codes read clearly

export function normaliseCode(raw) {
	const s = String(raw || '').trim().toUpperCase()
	return CODE.test(s) ? s : ''
}

// a first name as stored in HubSpot, kept to letters, spaces, hyphens and apostrophes
export function cleanName(raw) {
	const s = String(raw || '').normalize('NFC').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40)
	return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
}

// HUBSPOT_ACCESS_TOKEN is the site's shared key: it reads contacts but may not write them (16 Dec 2026: the opened
// stamp came back 403). HUBSPOT_GIFT_TOKEN is a private app made only for this page (read and write contacts), so
// the shared key keeps its narrow rights. Reads keep the shared key; the stamp uses the gift key.
async function hubspot(path, init = {}, token = process.env.HUBSPOT_ACCESS_TOKEN) {
	if (!token) return null
	const ctrl = new AbortController()
	const timer = setTimeout(() => ctrl.abort(), 4000)  // HubSpot search sometimes takes over 2.5s (16 Dec 2026: 1 in 6)
	try {
		const res = await fetch(API + path, {
			...init,
			signal: ctrl.signal,
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
		})
		if (!res.ok) { console.error('gift: HubSpot', path.split('?')[0], res.status); return null }
		return res.status === 204 ? {} : await res.json()
	} catch (e) {
		console.error('gift: HubSpot request failed', e.name)
		return null
	} finally {
		clearTimeout(timer)
	}
}

// Shared codes: one link for a whole group, held here rather than on a HubSpot contact (Ahmed, 17 Dec 2026: no
// placeholder contacts, and these links are not tracked). Code -> the name the page greets and, where it differs from
// everyone else's "before 25 December", the registration deadline. Opens are not stamped.
const SHARED = {
	AQ7KK0P: { name: 'ISHC', deadline: 'by 31 December' },  // ISHC members, sent by Jonathan; extended by Ahmed, 18 Dec 2026
}

// the contact holding this code; false when HubSpot answered and nobody holds it; null when HubSpot could not be asked
export async function findGiftContact(code) {
	if (!code) return false
	if (SHARED[code]) return { id: '', firstName: SHARED[code].name, deadline: SHARED[code].deadline || '', opened: '' }
	const ask = () => hubspot('/crm/v3/objects/contacts/search', {
		method: 'POST',
		body: JSON.stringify({
			filterGroups: [{ filters: [{ propertyName: 'living_christmas_gift_code', operator: 'EQ', value: code }] }],
			properties: ['firstname', 'living_christmas_gift_opened'],
			limit: 2,
		}),
	})
	const data = (await ask()) || (await ask())  // one retry: a slow answer should not cost a real name or a 404
	if (!data) return null  // HubSpot not reachable: the unnamed gift, not a 404
	const hits = data.results || []
	if (hits.length === 0) return false  // no such code: 404
	if (hits.length !== 1) return null  // (never expected) a duplicate code: the unnamed gift
	return { id: hits[0].id, firstName: cleanName(hits[0].properties?.firstname), opened: hits[0].properties?.living_christmas_gift_opened || '' }
}

// record the first time the box is opened (later opens keep the first time)
export async function markGiftOpened(contact) {
	if (!contact || !contact.id || contact.opened) return  // no id: a shared code, nothing to stamp
	const token = process.env.HUBSPOT_GIFT_TOKEN
	if (!token) { console.error('gift: no HUBSPOT_GIFT_TOKEN, open not stamped for contact', contact.id); return }
	const done = await hubspot(`/crm/v3/objects/contacts/${contact.id}`, {
		method: 'PATCH',
		body: JSON.stringify({ properties: { living_christmas_gift_opened: String(Date.now()) } }),
	}, token)
	if (!done) console.error('gift: open not stamped for contact', contact.id)
}
