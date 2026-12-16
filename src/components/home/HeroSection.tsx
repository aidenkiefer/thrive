import Link from 'next/link'
import { Button } from '@/components/ui'
import { PageHero } from '@/components/content/PageHero'
import { SITE } from '@/components/content/site-info'

/**
 * Homepage hero.
 * Lead from the FigJam website review; tagline from SITE.tagline.
 * Photo: PHOTOS.worship (audited).
 */
export function HeroSection() {
  return (
    <PageHero
      size="large"
      photo="worship"
      eyebrow="Welcome to Thrive Vineyard"
      title={SITE.tagline}
      lead="We believe God still speaks, heals, restores, and changes lives. Come experience His presence, grow in faith, and find a church where individuals and families can thrive."
      actions={
        <>
          <Button href="/plan-a-visit" variant="accent" className="min-h-11 px-6">
            Plan Your Visit
          </Button>
          {/* Secondary-on-dark: Button 'secondary' is dark-on-light, so use a local white outline. */}
          <Link
            href="/sermons"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/50 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm press hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-900"
          >
            Watch a Message
          </Link>
        </>
      }
    />
  )
}
