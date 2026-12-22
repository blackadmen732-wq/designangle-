# HVAC playbook (also plumbing, electrical, roofing)

What to get from the client and what works on a trades website. Facts and structure only: the look still comes from the
brief. Numbers like #09 point to the sourced findings in `docs/research/trades-websites.json`, counted from 00. Gathered
November 2026: re-check a law or a figure before relying on it. The example to start from is `sites/hvac/`.

## Before you build: get these from the client (never guess)

| Fact | Why | Where it goes |
|---|---|---|
| **Florida license number** | Required by law on all advertising, the website included (FS 489.119). Check it on myfloridalicense.com (#09) | `license` in `content.js` (footer). `launch-check` blocks launch without it |
| Main phone (not a tracking number) | The data Google reads must keep the real number. Call tracking may only swap the visible number by script (#22) | `seo.telephone` |
| Hours, and whether 24/7 emergency service is **really** offered | Only say "24/7" if true (#00) | `contact.hours` |
| Service area (cities), exactly as on their Google profile | Site and profile must match. Hide the street address if the profile hides it (#15) | the contact section; `form.serviceArea` adds the ZIP check |
| Their booking or quote tool (ServiceTitan, Housecall Pro, Jobber), if any | Leads land where the crew already works (#04, #06, #07) | `booking` for Mercelo; otherwise a link to their tool |
| Real reviews (Google, word for word, first name, date) | 97% read reviews; fake ones are illegal (#16, #19) | testimonials, newest first (#17) |
| Real photos: crew, branded trucks, finished jobs | A real crew photo beat stock by 45% in one test (#20) | hero and services |
| Prices they're willing to show (diagnostic fee, free estimates, "from" prices) | Pricing transparency builds trust, with real numbers only (#05) | products |
| Financing offered? Which lender and terms? | Raises close rates; hide it if they don't offer it (#24) | plain text, only if they offer it |
| Brands: authorized dealer (with dealer kit) or just "brands we service"? | Logos only for authorized dealers (#25) | plain text otherwise |

## The first phone screen (#00–#03)

1. **Headline = trade + city**, e.g. "AC repair in Hialeah, *today*." Two lines max.
2. **Tap-to-call button** with the real number as text (`tel:+1…`), visible without scrolling. On emergency trades it's
   the main, filled button (#02).
3. **A second way in** right next to it: "Book online" (their booking tool) or "Get a free quote" (#03).
4. Hours or "24/7" (only if true), the license number nearby, and the Google rating if it's 4+ with 20+ reviews.
5. Sticky call bar on phones: `layout: 'counter'`.

## Sections, in order

hero → trust strip (license, years in business, warranty, rating: **only real facts**) → services with "from" prices →
why us (crew photo) → real reviews (newest first, link to the Google profile) → financing (if offered) → service area
→ quote/contact (4–5 fields max: name, phone, ZIP, service, note #08) → footer with license, hours, phone.

## Do / don't

- **Do** use the most specific type: `HVACBusiness`, `Plumber`, `Electrician`, `RoofingContractor` (#10). 
- **Don't** add review stars markup: Google doesn't show stars for a business's own reviews (#12).
- **Don't** mass-produce city pages that only swap the city name: Google treats them as spam (#14). A city page needs
  real local jobs, reviews and photos.
- **Don't** write "Google Guaranteed" (retired Oct 2025). Write "Google Verified" only if they have it (#21).
- **Don't** filter who gets asked for reviews (review gating is banned) (#18).
- **Speed:** hero loads first, never lazy (#28). Phone targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (#27). No video
  or heavy motion on the first phone screen (#26).
- **Accessibility:** Florida had about 961 website-accessibility lawsuits in 2025 (#23). `tools/check.js` must pass.
