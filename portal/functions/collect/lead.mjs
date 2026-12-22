// Turns what the website's form sends into one mk_leads row.
// Kept apart from index.ts so tools/test-lead.js can run it without a database.

const clip = (v, n) => {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, n);
  return s || null;
};
const whole = (v, max) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : null;

export function leadRow(body, siteId) {
  const name = clip(body.name, 120);
  if (!name) return { error: "Missing name" };

  // Older sites sent the phone as `contact`. An email there is not a phone.
  const phone = clip(body.phone, 40) ?? clip(body.contact, 40);
  if (!phone || phone.replace(/\D/g, "").length < 7) return { error: "Missing phone" };

  // The visitor's browser reports the distance the service-area check gave it.
  // It is an estimate, and the panel labels it as one.
  const d = body.distance && typeof body.distance === "object" ? body.distance : {};
  return {
    row: {
      site_id: siteId,
      name,
      phone,
      contact: clip(body.contact, 160),
      email: clip(body.email, 160),
      address: clip(body.address, 200),
      city: clip(body.city, 120),
      zip: clip(body.zip, 12),
      requested: clip(body.requested, 120),
      preferred: clip(body.preferred, 120),
      message: clip(body.message, 2000),
      road_miles: whole(d.miles, 5000),
      drive_minutes: whole(d.minutes, 10000),
      in_area: typeof d.in_area === "boolean" ? d.in_area : null,
    },
  };
}
