# Contract: `POST /functions/v1/join` (deployed; unchanged by this feature)

## Request (JSON)

| Field | Type | Rules |
|---|---|---|
| role | string | `artist` or `creator` |
| artist_name | string | 1–80 chars; required for artist |
| email | string | valid; required |
| handle | string | optional, max 40, spaces removed, leading @ allowed |
| song | string | optional, max 80 (artist) |
| original | boolean | must be true for artist: "I write or own the rights" |
| consent | boolean | must be true |
| website | string | honeypot; when filled, the request answers 200 and stores nothing |

The origin must be in the allowlist (sonvora.vercel.app, localhost); any other origin gets 403.

## Responses

- `200 {status:"joined"}`: stored, or merged into the existing (role, email) entry. Empty fields
  never erase saved ones.
- `422 {error:"invalid", fields:{name: message}}`: the messages are shown beside the fields.
- `429`: per-network or per-email hourly limit reached.
- other: shown as "That did not send. Please try again."
