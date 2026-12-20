# DesignAngle ↔ DesignFox Integration Contract (v1)

This document defines the permanent boundary and live API contract between
**DesignAngle** (Creative Intelligence) and **DesignFox** (Functional Intelligence).

It is the reference for separating the two repositories without breaking
existing websites or the owner dashboard.

---

## 1. Permanent Ownership Boundary

Ask one question for every capability: *Does its primary purpose improve design
and user experience, or does it power underlying business operations?*

| Repository | Role | Owns |
|---|---|---|
| **DesignAngle** (`blackadmen732-wq/designangle-`) | **Creative Intelligence** | Websites, mobile/desktop UI, animations, visual effects, design tokens (`tokens/tokens.css`), visual/a11y/motion critics, site generators, creative skills, and the **Owner Dashboard visual interface** (`portal/app/index.html`). |
| **DesignFox** (`blackadmen732-wq/designfox-`) | **Functional Intelligence** | Supabase database (`mk_*` schema), RLS policies, authentication, edge functions, analytics ingestion, lead storage, address/routing/scheduling/financial engines, general AI agents, MCP integrations, and business automation. |

**Explicit non-goals during separation:**
- **DesignAngle's design system stays untouched.** No design principles, components, or visual critics are imported from DesignFox.
- **SONVORA (`sonvora/`, `specs/001-sonvora-launch/`) stays untouched** in `designangle-` during this cleanup to avoid disrupting the active deployment (`sonvoramusic.com`).
- Source-only transfer is independent of deployment. Do not delete or modify live database objects or deploy the checked-in legacy backend.

---

## 2. CRITICAL SAFETY WARNING — Outdated Collector in Git

> **DO NOT DEPLOY the legacy collector snapshot in DesignFox (`tech/functions/collect/index.ts`) to Supabase.**

The transferred copy of `tech/functions/collect/index.ts` is **stale** compared to the live deployment and schema:
- It does **not** enforce a required `phone` field on `kind: "lead"`.
- It **omits** `phone`, `email`, `address`, `city`, `zip`, `road_miles`, `drive_minutes`, and `in_area` when inserting into `mk_leads`.

Deploying that stale copy would silently drop customer contact details, addresses, and distance estimates from live enquiries.

**Required recovery gate (before any live backend replacement or redeployment):**
1. Recover access to Supabase project **`mhahkbssltukjhusjsjf`** (`https://mhahkbssltukjhusjsjf.supabase.co`).
2. Export the live deployed source of all four edge functions (`collect`, `settings`, `service-area`, `load-zips`) plus a full schema dump of the `mk_*` tables and functions (`mk_drive_minutes`, `mk_zip_points`, `mk_site_daily`, RLS policies, column grants).
3. Commit and verify them inside DesignFox.
4. Verify live compatibility before redeploying anything. GitHub source cleanup is independent.

---

## 3. Public Website Contract (v1 — Backward-Compatible)

Every built DesignAngle website communicates with DesignFox through **three HTTP endpoints** derived from a single per-site configuration block injected by `build.js`:

```js
window.DA_TRACK = {
  endpoint: 'https://<designfox-host>/functions/v1/collect',
  siteId: '<mk_sites.id UUID>'
};
```

Base URL derivation (used by `template/site.js` and `template/track.js`):
- `collect`: `cfg.endpoint`
- `service-area`: `cfg.endpoint.replace(/\/collect$/, '/service-area')`
- `settings`: `cfg.endpoint.replace(/\/collect$/, '/settings')`

All three endpoints must remain backward-compatible for every existing website.

### 3.1 `POST <base>/collect`

Called by `template/track.js` (anonymous analytics via `navigator.sendBeacon` / `fetch`) and `template/site.js` (enquiry form submission).

- **Content-Type:** `text/plain;charset=UTF-8` containing a JSON object (CORS-safelisted so `sendBeacon` does not trigger preflight drops on outbound link clicks).
- **Body limit:** `4000` bytes (`413` if exceeded).
- **CORS:** `access-control-allow-origin: *`, methods `POST, OPTIONS`.
- **Validation:** Valid UUID `siteId` belonging to `mk_sites` (`404` if unknown), valid `kind` (`400` if unknown), `405` on non-POST.

#### A. Anonymous Event Payload (`template/track.js`)

Accepted `kind` values: `"view" | "call_tap" | "form_submit" | "book_click" | "menu_view"`.

```json
{
  "siteId": "00000000-0000-0000-0000-000000000000",
  "kind": "call_tap",
  "path": "/",
  "referrer": "google.com",
  "device": "phone",
  "visitor": "a1b2c3d4e5f6",
  "meta": { "number": "+15550001234" }
}
```

- `visitor` is a daily rotating random ID stored in `sessionStorage` (no cookies, no cross-day tracking; respects `Do Not Track`).
- `call_tap` records a button tap only — **never** a completed phone call.
- **Success response:** `204 No Content`.

#### B. Lead Enquiry Payload (`template/site.js`)

```json
{
  "siteId": "00000000-0000-0000-0000-000000000000",
  "kind": "lead",
  "name": "Jordan Lee",
  "phone": "(614) 555-0199",
  "email": "jordan@example.com",
  "address": "412 Oak St",
  "city": "Dublin",
  "zip": "43017",
  "requested": "AC Repair",
  "preferred": "Tuesday, 25 Nov, 10:00 – 12:00",
  "message": "Carrier unit blowing warm air",
  "distance": {
    "miles": 14,
    "minutes": 25,
    "in_area": true,
    "estimate": true
  }
}
```

- **Required fields:** `name` and `phone` (reject with `400` if either is missing).
- `distance` may be `null` if service-area lookup was disabled or unavailable.
- **Success response:** `204 No Content` (or any `2xx`; the form only shows confirmation after `r.ok`, with a 12-second client timeout).

---

### 3.2 `GET <base>/service-area`

Called by `template/site.js` when a visitor enters a 5-digit ZIP code or taps "Use my current location".

- **Query parameters:**
  - By ZIP: `?siteId=<uuid>&zip=<5-digit-zip>`
  - By coordinates: `?siteId=<uuid>&lat=<number>&lon=<number>`
- **Response (`200 OK`, `application/json`):**

```json
{
  "status": "in_area",
  "zip": "43017",
  "road_miles": 14,
  "drive_minutes": 25,
  "message": "Yes, we cover 43017 — about 14 mi (roughly 25 min)."
}
```

- `status`: `"in_area" | "outside_area" | "not_configured"` (plus unknown/invalid ZIP handling).
- When called with `lat`/`lon`, the response must include the resolved `zip` so the form can populate the ZIP field.
- Distances and drive times must be phrased as estimates until backed by routed/calibrated data.
- On network error or non-2xx, the website clears the status line gracefully without blocking form submission.

---

### 3.3 `GET <base>/settings`

Called by `template/site.js` on page load to apply owner-edited live details without rebuilding static HTML.

- **Query parameters:** `?siteId=<uuid>`
- **Response (`200 OK`, `application/json`):**

```json
{
  "phone": "(614) 555-0100",
  "hours": [
    ["Mon – Fri", "08:00 – 18:00"],
    ["Saturday", "09:00 – 14:00"]
  ],
  "notice": "Closed Thursday for Thanksgiving."
}
```

- All fields are optional; `notice` must be omitted or `null` once `notice_until` has passed.
- On failure or timeout, the website keeps the static phone number and hours baked into the HTML.

---

## 4. Owner Dashboard Data Contract (v1)

The Owner Dashboard **visual interface** stays in DesignAngle (`portal/app/index.html` today; design tokens synced via `node tools/tokens.js --sync`, audited offline using `tools/panel-sample.js`). Its **data and auth backend** belongs to DesignFox.

| Operation | Backend Resource | Notes |
|---|---|---|
| **Auth** | Supabase Auth (`signInWithPassword`, `getSession`, `onAuthStateChange`, `signOut`) | All queries rely on Postgres RLS via `mk_account_users`; browser holds publishable key only. |
| **Account & Plan** | `SELECT *, mk_plans(*) FROM mk_accounts` | Determines business name, active plan, and unlocked feature keys (`menu`, `orders`, `payments`, `inbox`, `campaigns`, `automation`, `assistant`, `pipeline`). |
| **Site** | `SELECT * FROM mk_sites WHERE account_id = ...` | Domain, `is_live`, optional `photo_url` (falls back to `https://<domain>/og.webp`). |
| **Daily Analytics** | `SELECT * FROM mk_site_daily WHERE day >= <60d ago> ORDER BY day` | UTC day buckets: `day`, `visitors`, `views`, `call_taps`, `book_clicks`. |
| **Enquiries (Read)** | `SELECT * FROM mk_leads` (latest 50 + exact counts for current and previous 30-day windows) | Displays `name`, `phone`, `email`, `contact`, `address`, `city`, `zip`, `requested`, `preferred`, `message`, `road_miles`, `drive_minutes`, `in_area`, `created_at`. |
| **Enquiries (Owner Update)** | `UPDATE mk_leads SET status, scheduled_at, owner_note` | Column-level grant restricts owners to these 3 columns only; customer-submitted fields are immutable evidence. |
| **Change Requests** | `SELECT / INSERT mk_edit_requests` | `account_id`, `body`, `scope` (`small` \| `quoted`), `status`, `created_at`. |
| **Live Site Settings** | `SELECT / UPSERT mk_site_settings` (`onConflict: 'site_id'`) | `site_id`, `phone`, `hours` (array of `[label, value]` pairs), `notice`, `notice_until` (required whenever `notice` is non-empty; audited to `mk_settings_log`). |

---

## 5. Non-Negotiable Rules Enforced Across Both Repos

1. **A phone-button tap is not a phone call.** `call_tap` lives in `mk_events`; real tracked calls live in `mk_calls`. Never report taps as calls.
2. **A lead requires a name and a phone number.** Rejected server-side if missing.
3. **No automated SMS without registration and consent.** Requires approved `mk_messaging_registration` and matching per-purpose `mk_message_consent`.
4. **Distances are estimates and labeled as such** until backed by verified road routing.
5. **Customer-submitted enquiry fields are immutable evidence.** Owners may only edit scheduling/status/notes.
6. **Public vs. Private API separation (v2+).** DesignAngle static websites may only call public endpoints (address validation, service zone/quote, available arrival windows, booking hold/confirm). Internal DesignFox financial data (labor costs, margins, technician pay, full fleet schedules) must remain strictly behind authenticated server/dashboard APIs.

---

## 6. Repository Separation Map

Remove duplicate checked-in source only after verifying its copy in DesignFox. Do not alter the live Supabase project.

| Path in `designangle-` | Status | Final Owner |
|---|---|---|
| `build.js`, `DESIGN.md`, `tokens/`, `template/site.css`, `sites/`, `app-style/`, `brief/`, `rules/`, `docs/research/`, `docs/phone/`, `docs/web/`, `tools/`, `.claude/` | Keep as-is | **DesignAngle** |
| `template/track.js`, API calls in `template/site.js` | Keep as thin v1 client adapter | **DesignAngle** (calls **DesignFox**) |
| `portal/app/index.html`, `tools/panel-sample.js` | Keep visual UI in DesignAngle (path resolver in `tools/panel-path.js` supports relocating to `app-style/panel/index.html` or `dashboard/index.html` later) | **DesignAngle UI** ← **DesignFox API** |
| `portal/schema.sql`, `portal/functions/`, `portal/README.md`, `portal/CLAUDE.md`, `OFFER.md`, `docs/SCALE-AND-TERMS.md`, `docs/RUNBOOK.md` | **Source transferred; live service unchanged** | **DesignFox** |
| `sonvora/`, `specs/001-sonvora-launch/`, `.github/workflows/sonvora-*.yml` | Untouched | **Unchanged for now** |
 

The source transfer is verified at DesignFox commit `47f22e4556a0a65fcb3da09765b925cd4736bf9b` ([PR #20](https://github.com/blackadmen732-wq/designfox-/pull/20)). The visual dashboard, design system, website integrations and SONVORA remain unchanged. This branch removes duplicate checked-in backend source, not any live service.
