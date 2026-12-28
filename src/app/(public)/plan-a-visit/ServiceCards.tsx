// Local MDX components for /plan-a-visit.
// Source: src/lib/constants/service-times.ts (names, times, locations, descriptions, pause flags)
// and docs/audit/2026-11/pages/plan-a-visit.md (step 4 wording on service length and location).
// Pause state is NEVER hardcoded here: it always comes from SERVICE_TIMES.isPaused.
import { SERVICE_TIMES } from '@/lib/constants/service-times'

export function ServiceCards() {
  return (
    <div className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200 md:grid md:grid-cols-2 md:gap-8 md:divide-y-0">
      {SERVICE_TIMES.map((service) => (
        <article key={service.name} className="py-3">
          <h3 className="flex flex-wrap items-baseline gap-x-3 text-xl font-semibold text-neutral-950">
            <span className="font-sans tabular-nums text-brand-800">
              {service.isPaused ? 'Paused' : service.time}
            </span>
            <span>{service.name}</span>
          </h3>
          <p className="mt-1 font-medium text-neutral-950">{service.location}</p>
          <p className="text-neutral-700">{service.description}</p>
          {service.isPaused && service.pauseNote && (
            <p role="note" className="mt-2 text-sm font-medium text-brand-800">
              {service.pauseNote}
            </p>
          )}
        </article>
      ))}
    </div>
  )
}

/** Audited service lengths and locations. */
const AUDITED_DETAILS: Record<string, (time: string) => string> = {
  'Express(o)': (time) =>
    `Our Express(o) service starts at ${time} and lasts around 45 minutes and is located in the cafe downstairs.`,
  'Family Worship': (time) =>
    `Our family worship service starts at ${time} and lasts 80–90 minutes.`,
}

export function ServiceDetails() {
  return (
    <>
      {SERVICE_TIMES.map((service) => {
        if (service.isPaused) {
          return (
            <p key={service.name}>
              <strong className="font-medium text-neutral-950">{service.name}:</strong>{' '}
              {service.pauseNote}
            </p>
          )
        }
        const detail = AUDITED_DETAILS[service.name]
        return <p key={service.name}>{detail ? detail(service.time) : service.description}</p>
      })}
    </>
  )
}
