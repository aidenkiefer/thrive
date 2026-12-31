# 04 — SEO URL Migration Map

Maps live WordPress URLs to planned Next.js routes. **Status:** Draft — built from [01-current-site-audit.md](./01-current-site-audit.md) crawl (2026-06-20). Final redirects require Google Search Console audit to prioritize high-traffic URLs.

Redirects are configured in `next.config.ts` → `redirects()`.

---

## Priority mapping (named routes)

| Live URL | New URL | Status | Priority | Notes |
|---|---|---|---|---|
| `/im-new/` | `/plan-a-visit` | implemented | High | Primary "Plan a Visit" page; high ad/visitor traffic |
| `/teaching/` | `/sermons` | implemented | High | Watch & Listen hub; consider keeping `/teaching/` as alias |
| `/sermons/` | `/sermons` | same-path | — | Verify slug parity during export |
| `/sermons/[slug]/` | `/sermons/[slug]` | same-path | — | Verify slug parity during export |
| `/events/` | `/events` | same-path | — | Same path |
| `/upcoming-events/` | `/events` | implemented | High | MEC index; permanent (308 from Next.js), same rule serves the trailing-slash form |
| `/upcoming-events/[slug]/` | `/events/[slug]` | implemented | High | MEC prefix change — all ~62 events |
| `/groups/` | `/groups` | same-path | — | Same path |
| `/kids/` | `/kids-youth` | implemented | High | Path change |
| `/youth-alpha/` | `/ministries/youth-alpha` | pending | Medium | Hold redirect until a published ministry record returns 200 and owner confirms current dates/form |
| `/about/` | `/about` | same-path | — | Same path |
| `/give/` | `/give` | same-path | — | Same path |
| `/get-connected/` | `/get-connected` | same-path | — | Same path as the legacy WordPress page, so no redirect is needed (see `docs/audit/2026-11/pages/get-connected.md`) |
| `/prayer/` | `/get-connected#prayer` | implemented, temporary (owner decision 2026-11-07) | Medium | 302; prayer section on the Get Connected page; delivery waits for the prayer form registry |
| `/expresso/` | `/plan-a-visit#services` | implemented (owner decision 2026-11-07) | Medium | 301; services fragment exists on the Plan a Visit page |
| `/volunteering/` | `/get-connected` | implemented, temporary (owner decision 2026-11-07) | Low | 302; keep volunteering intent clear on destination |

---

## Sermon taxonomy redirects

Live site uses singular taxonomy paths not in planned IA. Options:

1. **301 to `/sermons`** with query/filter params (requires filter UI)
2. **301 to `/sermons/series/[slug]`** for series only; others to `/sermons`
3. **Keep taxonomy routes** as optional archive pages

| Live pattern | Redirect | Status | Count |
|---|---|---|---|
| `/series/[slug]/` | `/sermons/series/[slug]` | implemented | Per series |
| `/speaker/[slug]/` | TBD | pending-audit | Per speaker |
| `/topics/[slug]/` | `/sermons` | implemented, temporary | Temporary until topic filters exist |
| `/book/[slug]/` | `/sermons` | implemented, temporary | Temporary until book filters exist |
| `/service-type/[slug]/` | `/sermons` | implemented, temporary | Temporary until service-type filters exist |

---

## Campaign / landing page redirects

Live campaign pages at root slugs. Map to `landing_pages` table or named routes:

| Live slug | Suggested handling | Status |
|---|---|---|
| `/joydrop/` | `outreach` entity or landing page | pending-audit |
| `/pantry/` | Landing page linked to Pack the Pantry event | pending-audit |
| `/plug/` | `recurring_events` or landing page | pending-audit |
| `/la-vina/` | `ministries` entity | pending-audit |
| `/prayer-walk/` | `outreach` entity | pending-audit |
| `/greenthumbs/` | Landing page | pending-audit |
| `/sokm/` | Landing page or ministry | pending-audit |
| `/feel-the-power/`, `/fuelthefire/`, `/fasting/` | Landing pages — check ad traffic in Search Console | pending-audit |
| `/easter/`, `/christmas-guide/` | Seasonal landing pages — may expire | pending-audit |

**Google Ads:** Confirm active campaign destination URLs against this list before launch. Conversion ID: `AW-16575196430`.

---

## Do not migrate

| URL pattern | Reason |
|---|---|
| `*.wpenginepowered.com/*` | Stale staging links in WP nav |
| `*.myftpupload.com/*` | Stale GoDaddy staging links |
| `/news/` | Empty WordPress placeholder |
| `/wp-admin/*`, `/wp-json/*` | WordPress infrastructure |
| `/communications/` | Internal staff form — not public |

## Legacy inventory audit (2026-12-30, issue #183)

Source: the 1,003-row private WordPress inventory (kept outside Git), compared with `next.config.ts` redirects, App Router routes and the published slugs read from the live database (slug-only SELECT). Redirect counts include permanent and temporary rules. "Dependent" rows wait on the #182 data delta; they are not broken.

| Pattern | Rows | Result |
|---|---:|---|
| `/sermons/[slug]/` (published) | 120 | Works at same path |
| `/sermons/[slug]/` (new Nov-Dec 2026 sermons) | 5 | Dependent on #182 |
| `/upcoming-events/[slug]/` (published) | 80 | Redirects to `/events/[slug]` (target exists) |
| `/upcoming-events/[slug]/` (four Christmas events) | 4 | Dependent on #182 |
| `/series/[slug]/` | 22 | Redirects to `/sermons/series/[slug]` (all 22 published) |
| `/topics/[slug]/`, `/book/[slug]/`, `/service-type/[slug]/` | 431 / 228 / 1 | Temporary redirect to `/sermons` |
| Root pages with a route or rule (home, `/about/`, `/give/`, `/sermons/`, `/events/`, `/groups/`, `/get-connected/`, `/thrive-flames/`, `/im-new/`, `/teaching/`, `/kids/`, `/prayer/`, `/expresso/`, `/volunteering/`, `/upcoming-events/`) | 15 | Same path or redirected |
| Root campaign and utility pages (`/joydrop/`, `/pantry/`, `/plug/`, `/la-vina/`, `/prayer-walk/`, `/greenthumbs/`, `/sokm/`, `/feel-the-power/`, `/fuelthefire/`, `/fasting/`, `/easter/`, `/christmas-guide/`, `/youth-alpha/`, `/goldengoose/`, `/pjs/`, `/vbs/`, `/the_chosen/`, `/free-movie-night/`, `/group-form-sign-up/`, `/updated-contact-info/`) | 20 | Would 404 until #55/#57 owner destinations |
| WordPress infrastructure or placeholders (`/communications/`, `/news/`, `/sample-page/`, `/hello-world/`, `/portfolio-item/`) | 5 | Would 404; intended (410 or 404 acceptable) |
| `/speaker/[slug]/` | 17 | Would 404 |
| `/tag/[slug]/` | 40 | Would 404 |
| `/mec-category/[slug]/` | 12 | Would 404 |
| `/author/admin/`, `/category/uncategorized/`, `/portfolio-item/*` | 3 | Would 404 |

Recommended dispositions for the owner (no blanket redirect to the homepage):

- Speaker archives: temporary redirect to `/sermons` until a speaker filter exists, or leave 404. Low traffic expected; confirm in Search Console.
- Tags (40) and MEC categories (12): temporary redirect to `/sermons` and `/events` respectively, or let them 404. These are thin archive pages.
- Author, category, `/news/` and WordPress sample pages: let 404 (or 410).
- Campaign root pages: map one by one once #57 lists the active Ads destinations. `/pantry/`, `/feel-the-power/`, `/fuelthefire/` and `/youth-alpha/` have same-named events or ministries, but whether the page should become the event detail is an owner choice, so none were redirected here.
- Campaign/Ads priorities (#57) remain an owner input.

Trailing slash: Next.js first normalizes `/x/` to `/x` (308), then applies the rule, so a slashed legacy URL takes two hops. A single hop for slashed URLs would need a trailing-slash policy change and was not made.

---

## Search Console checklist (before launch)

- [ ] Export top 100 URLs by clicks (last 12 months)
- [ ] Export top 100 URLs by impressions
- [ ] Cross-reference with sermon slugs, event slugs, and campaign pages above
- [ ] Flag any live URL with >50 clicks/month missing from this map
- [ ] Verify `/im-new/` and `/teaching/` traffic (likely highest non-homepage pages)
- [ ] Confirm active Google Ads landing page URLs

---

## Implementation

```typescript
// next.config.ts — example format (populate after Search Console audit)
async redirects() {
  return [
    { source: '/im-new', destination: '/plan-a-visit', permanent: true },
    { source: '/im-new/:path*', destination: '/plan-a-visit', permanent: true },
    { source: '/teaching', destination: '/sermons', permanent: true },
    { source: '/upcoming-events/:slug', destination: '/events/:slug', permanent: true },
    { source: '/kids', destination: '/kids-youth', permanent: true },
    { source: '/topics/:slug', destination: '/sermons', permanent: false },
    { source: '/book/:slug', destination: '/sermons', permanent: false },
    { source: '/service-type/:slug', destination: '/sermons', permanent: false },
  ]
}
```

Campaign and undecided named-route redirects remain pending until A2 recommendations and owner approval.
