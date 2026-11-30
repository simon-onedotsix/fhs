import Image from 'next/image'

import CSS from './callout.module.css'

export const Callout = () => {
    return (
        <section className={CSS.layout}>

            <div className={CSS.graphic}>
                <Image src={`/assets/img/homepage/brand-pattern-horizontal.jpg`} layout={`fill`} width={1920} height={1000} alt="" priority />
            </div>

            <div className={`${CSS.content} block bg-dark columns-2`}>
                <div className="container pr-lg">
                    <p className='fs-1 fw-500'>Why FHS Africa is the Ideal Platform for Investors</p>
                </div>

                <div className="container formatted">
                    <p>FHS Africa is where global capital meets African opportunity. In 2026, investors made up 19% of the room, representing USD 59.8 billion in assets under management, and JLL reported USD 594 million in business opportunities. In 2027 the forum comes to Kampala, Uganda, on 28-29 April, with an Investment Council, an Executive Investor Breakfast and Project Showcase, and hosted meetings that put investors in front of the right partners</p>
                </div>

            </div>

        </section>
    )
}