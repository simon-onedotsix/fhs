// Production URLs of the FHS Living pages, keyed by the prototype's page names (HANDOVER §1).
export const R = {
	index: '/living',
	paris: '/living/europe',
	programme: '/living/programme',
	passes: '/living/purchase-pass',
	venue: '/living/travel-and-accommodation',
	investors: '/living/investors',
	'who-is-in-the-room': '/living/founding-advisors',
	partners: '/living/partners',
	// the Start-up Den pitch competition (menu label "Startups", Ahmed, 15 Dec 2026)
	'startup-den': '/living/startup-den',
	register: '/living/register-interest',
	about: '/living/about',
	contact: '/living/contact',
	'content-library': '/living/content-library',
	// also the slug of the Craft page that holds the cases: listing it here keeps pages/living/[slug].jsx off it
	'case-studies': '/living/case-studies',
	// the 3D site (01_Website/living3), a static page behind a rewrite in next.config.js: link to it with a plain <a>
	experience: '/living/experience',
	// Swapcard's Speakers group; a speaker's page is /living/speakers/<name>, a partner's /living/partners/<name>
	speakers: '/living/speakers',
}

export const SITE = 'https://futurehospitality.com'
