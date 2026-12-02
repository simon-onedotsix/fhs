// Craft's preview targets call /api/[site/]preview?secret=…&slug={uri}&token=…; anyone else gets a 401
// A slug is path segments only: no leading slash, no "//" and no backslash, so the redirect stays on this site
export const safeSlug = slug => typeof slug === 'string' && /^([\w-]+(\/[\w-]+)*)?$/.test(slug)

export default function preview (req, res, base, slug = req.query.slug ?? '') {
	const { secret, token } = req.query
	if (!process.env.PREVIEW_SECRET || secret !== process.env.PREVIEW_SECRET || !token) {
		return res.status(401).json({ message: 'Invalid preview request' })
	}
	if (!safeSlug(slug)) {
		return res.status(400).json({ message: 'Invalid slug' })
	}
	res.setPreviewData({ token, xcraft: req.query['x-craft-live-preview'] }, { maxAge: 60 })
	res.redirect(`${base}${slug}`)
}
