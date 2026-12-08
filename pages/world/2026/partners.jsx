import { Fragment } from 'react/jsx-runtime'
import _ from 'lodash'

import { gql } from "@apollo/client"
import craftApolloClient from "../../api/apollo"

import Head from 'next/head'
import Script from 'next/script'

import { LenisScroller } from '../../../fuselage/animation/lenis-scroller'

import { EventsBar } from "../../../ui/site/eventsbar"
import { Header } from '../../../ui/site/header'
import { FHS_WORLD as header } from '../../../fixtures/nav'

import { Footer } from '../../../fuselage/theme/2024/world/common/footer/footer'

import { PartnerCategoryGrid, PartnerCategory, PartnerLogoGrid, PartnerLogo } from '../../../fuselage/theme/2024/sa/components/partner-logo/partner-logo'
import { Button } from '../../../fuselage/theme/2024/world/components/button/button'
import { VideoTestimonialCard } from '../video-testimonials'
import { FlagTicker, Flag } from "../../../fuselage/theme/2025/world/blocks/flag-ticker/flag-ticker"

import handleSeomaticMeta from "../../../lib/seomatic"
import { QuerySEO, QueryCoutryPavilions } from "../../../graphql/queries"



// hard-coded partner data
import { partnerData } from '../../../data/legacy/ae/2026/sc-partners'



function Partners() {

	const CUSTOM_ORDERING = [
		
		{ id: 'RmllbGRWYWx1ZV8yOTg2OTk2Mg==', value: 'host-sponsor' },
		{ id: 'RmllbGRWYWx1ZV8zMTE5MTUzOA==', value: 'destination-partner' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2Ng==', value: 'strategic-partner' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2Nw==', value: 'headline-sponsor' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2OA==', value: 'country-pavilion' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2NA==', value: 'sponsor' },
		{ id: 'RmllbGRWYWx1ZV8zMTc3MTQ1Mg==', value: 'exploretech-tech-pavilion' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2Mw==', value: 'exhibitor' },
		{ id: 'RmllbGRWYWx1ZV8yOTM0Mzg2OQ==', value: 'brf-sponsor' },
		{ id: 'RmllbGRWYWx1ZV8zMTUyNDUyOA==', value: 'fhs-egypt-partners' },
		{ id: 'RmllbGRWYWx1ZV8zMTE5MTUzNw==', value: 'supporters' },
		{ id: 'RmllbGRWYWx1ZV8zMTE3NjE2Mw==', value: 'media-partners' },
	]


	return (
		<>

			<Script src="https://bot.leadoo.com/bot/dynamic.js?company=IqbUBErW" strategy="afterInteractive" />
			<Head>
				<link rel="icon" type="image/png" href="/assets/favicons/world/favicon-16x16.png" sizes="16x16" />
            </Head>

			<EventsBar site={'/world'} />
			<Header
				site={`/world`}
				handle={`World`}
				event={header.data.event}
				mainMenu={header.data.mainMenu}
				ctas={header.data.event.headerCtas}
			/>


			


			{/* PARTNERS */}

			<section className='block pb-0'>
				<div className='container center formatted'>
					<p className='fs-1 fw-600'>2026 Partners</p>
				</div>
			</section>

				<PartnerCategoryGrid>
					{
						partnerData.length &&
						_.orderBy(partnerData, x => _.findIndex(CUSTOM_ORDERING, y => x.group.id === y.id)).map((category, index) => {

							// replace SC pavilions category with CMS data
							if (category.group.id === "RmllbGRWYWx1ZV8yOTM0Mzg2OA==") {
								return (
									<PartnerCategory key={index}>
										<div className="block pt-0">
										<h4 className='fs-5 fw-600 c-accent caps pb-xs'>Country Pavilions</h4>
											<PartnerLogoGrid>
												{ 
													countryPavilions.map( pavilion => (
														<div key={pavilion.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
															<Flag flagUrl={pavilion.flag[0].url} /> 
															<p className='fs-5 fw-500 c-primary mt-xxs'>{pavilion.country}</p>
														</div>
													)) 
												}
											</PartnerLogoGrid>
										</div>
									</PartnerCategory>
								)
							}

							return (
								<PartnerCategory key={index}>
									<div className="block pt-0">
										<h4 className='fs-5 fw-600 c-accent caps pb-xs'>{category.group.translations[0].value}</h4>
										<PartnerLogoGrid>
											{
												_.orderBy( category.partners, [(p) => p.name.toLowerCase()] ).map(partner => (
													<a key={partner.id} href={`/world/partners/${partner.id}`}>
														{/* <span style={{ color: `lime`}}>{partner.id}</span> */}
														{
															partner.logoUrl &&
															<PartnerLogo 
																src={ partner.logoUrl } 
																label={``}
															/>
														}
													</a>
												))
											}
										</PartnerLogoGrid>
									</div>
								</PartnerCategory>
							)
						})
					}
				</PartnerCategoryGrid>



			<Footer theme={{ footerBg: 'bg-white' }} />
			<LenisScroller />
		</>
	)
}

Partners.theme = 'world-2024'



export default Partners


