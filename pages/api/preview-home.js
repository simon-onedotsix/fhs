import preview from '../../lib/preview'

// always the home page, whatever slug Craft sends
export default (req, res) => preview(req, res, '/', '')
