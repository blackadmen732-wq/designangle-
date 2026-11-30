// What a lead must carry, and what is stored of it.
//
// Kept apart from index.ts so the rules can be tested without Deno or a database:
//   node --experimental-strip-types tools/test-collect.mjs
//
// Rule 4 (portal/CLAUDE.md): a lead needs a name and a phone number. The collector refuses one
// without them, so a miswired form fails loudly instead of filling the owner's list with
// enquiries nobody can answer.
// Rule 5: distances are estimates. The site's service-area lookup sends one with the enquiry;
// it is stored as the estimate it is, and only when its numbers are sane.

export const clip = (v: unknown, n: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, n);
  return s ? s : null;
};

const digits = (s: string | null): string => (s ?? "").replace(/\D/g, "");

const whole = (v: unknown, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : null;

export type LeadResult = { error: string } | { row: Record<string, unknown> };

export function leadRow(body: Record<string, unknown>, siteId: string): LeadResult {
  const name = clip(body.name, 120);
  if (!name) return { error: "Missing name" };

  // The website forms send the number as `phone`; an older form sent it as `contact`.
  const phone = clip(body.phone, 40) ?? clip(body.contact, 40);
  if (digits(phone).length < 7) return { error: "Missing phone" };

  const d = body.distance && typeof body.distance === "object"
    ? body.distance as Record<string, unknown>
    : null;

  return {
    row: {
      site_id: siteId,
      name,
      phone,
      contact: clip(body.contact, 160),
      email: clip(body.email, 160),
      address: clip(body.address, 200),
      city: clip(body.city, 120),
      zip: clip(body.zip, 20),
      requested: clip(body.requested, 120),
      preferred: clip(body.preferred, 120),
      message: clip(body.message, 2000),
      road_miles: d ? whole(d.miles, 5000) : null,
      drive_minutes: d ? whole(d.minutes, 6000) : null,
      in_area: d && typeof d.in_area === "boolean" ? d.in_area : null,
    },
  };
}
