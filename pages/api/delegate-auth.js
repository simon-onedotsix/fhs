// Is this email on the delegate list for this site's post-event resources? Asked live of HubSpot on every request (no
// copy or cache of the list), so people added to or removed from a list in HubSpot count straight away.
// The page sends its site, never a list ID, so a caller can ask about these lists only.

import { Client } from "@hubspot/api-client"

// HubSpot list per site: change the ID here when a new event's delegate list replaces the old one
const LISTS = {
    world: '3804',
    sa: '3233',
    africa: '2875',
    egypt: '3928',
}

export default async function handler (req, res) {

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        return res.status(405).json({ error: 'Method not allowed' })
    }

    const { email, site } = req.body || {}
    const listId = Object.hasOwn(LISTS, site) ? LISTS[site] : null
    if (!listId) return res.status(400).json({ error: 'Unknown site' })
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Invalid email' })
    }

    const hubspotClient = new Client({ accessToken: process.env.HUBSPOT_ACCESS_TOKEN })

    let contact
    try {
        contact = await hubspotClient.crm.contacts.basicApi.getById(email, ['email'], undefined, undefined, false, 'email')
    } catch (error) {
        // 404 = email not in HubSpot; anything else (e.g. 401 bad token) is our problem, not the user's
        if (error.code !== 404) {
            console.error('HubSpot contact lookup failed:', error.code, error.message)
            return res.status(500).json({ error: 'HubSpot lookup failed' })
        }
    }

    let isOnList = false
    if (contact) {
        // every list the contact is on (the SDK's membershipsApi was unreliable, so the endpoint directly)
        const response = await hubspotClient.apiRequest({
            method: 'GET',
            path: `/crm/v3/lists/records/0-1/${contact.id}/memberships`
        })
        if (!response.ok) {
            console.error('HubSpot list memberships lookup failed:', response.status)
            return res.status(500).json({ error: 'HubSpot lookup failed' })
        }
        const data = await response.json()
        isOnList = data.results.some(m => String(m.listId) === listId)
    }

    res.status(200).json({ isOnList })
}
