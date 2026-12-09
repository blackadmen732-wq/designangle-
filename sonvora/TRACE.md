# TRACE: recording history

The timestamped, append-only history of every recording on SONVORA. Built on what already
existed: the server's upload time, the SHA-256 the Studio computes before upload, and the
review system. Status: **draft, tested on a local database, not applied.**

## Built

| Piece | Where |
| --- | --- |
| History table, written only by database triggers, never editable (even by an admin update) | `supabase/migrations/20261208160000_trace_history.sql` |
| Entries: submitted (hash, declarations, uses, credit terms), usage-rights changes (before/after), credit terms accepted, details, status, cover | same |
| Hash chain: each entry = SHA-256(prev_hash \| recording \| kind \| UTC time \| data) | same; `trace_verify(track)` recomputes it |
| Identical file from another account → flagged for a reviewer (`trace_matches`), never decided | same; shown on `studio/review.html` |
| Recording history panel and "Download proof of submission" in the Studio | `studio/index.html`, `studio/studio.js` |
| Signed receipt (Ed25519) from the server's own history | `supabase/functions/trace-receipt` |

To switch signing on, generate a key once and store it as a function secret:

```
node -e "const {generateKeyPairSync}=require('crypto');const k=generateKeyPairSync('ed25519');console.log(k.privateKey.export({type:'pkcs8',format:'der'}).toString('base64'))"
```

Save the output as the `TRACE_SIGNING_KEY` secret of the `trace-receipt` function. Publish the
public key (returned with every receipt) on the site so anyone can check a receipt. Without the
key, receipts are downloaded and clearly marked "NOT SIGNED".

## Not built yet

- **New audio versions** (v1.1, v1.2 …): today a new file is a new upload. A "replace audio" flow
  would add a `version` entry to the same history without touching the original entry.
- **Acoustic fingerprint:** only byte-identical files are matched. Re-encoded or edited copies
  need an audio fingerprint (VERISOUND or a dedicated fingerprinter).
- **Independent timestamp (RFC 3161).** Plan: once a day, hash the latest chain head of every
  recording into one digest and send only that digest to a public Time-Stamp Authority; store the
  signed token. One request a day, no audio or personal data leaves SONVORA. Free public TSAs
  exist (for example those run by certificate authorities for code signing, and FreeTSA); check
  each one's terms and reliability before relying on it. Not paid infrastructure.
- **Evidence after deletion.** Today history is deleted with the song or account, as the privacy
  notice promises. Keeping it for disputes is a legal decision (artist-agreement.html, open questions).

## Rules

- First upload is evidence, not proof of authorship. Disputes are decided by people, with
  sessions, stems, registrations and other evidence.
- Uploading never transfers copyright. The receipt says so.
- Never show another artist's history to anyone but that artist and reviewers.
