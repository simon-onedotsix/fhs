import { CorporatePage } from '../ui-corporate/site/page'
import page from '../ui-corporate/html/contact'
import { contactProps, REVALIDATE } from '../ui-corporate/lib/cms'

export default function Contact(p) {
	return <CorporatePage path="/contact" {...p} />
}
Contact.theme = 'global-2024'

export async function getStaticProps() {
	return { revalidate: REVALIDATE, props: await contactProps(page) }
}
