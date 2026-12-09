---
name: legal-drafting
description: How to write and change SONVORA's and CINEVORA's legal pages (terms, privacy notice, artist agreement, creator licence, copyright and AI policies, guardian consent, TRACE receipts). Use before editing any of sonvora/terms.html, privacy.html, artist-agreement.html, license.html, copyright.html, ai-policy.html, guidelines.html, or any text that grants, limits or records rights. Drafts only; a qualified lawyer reviews before anything is in force.
---

# Legal drafting for SONVORA

Claude is not a lawyer and these pages are not legal advice. The job is to write clear, honest
drafts that match what the product actually does, mark them as drafts, and list every question a
lawyer must answer. A lawyer then turns them into the real thing. Never present a draft as final,
reviewed, compliant or "legally safe".

## Ground rules

1. **Describe the product as built.** Read the code before writing a clause: the migration,
   the edge function, the page. If a page would promise something the code does not do (an age
   check, a deletion, a signature, a timestamp authority), either build it first or write it as
   "planned" in the open questions. Never promise it as fact.
2. **One source of truth per rule.** Usage rights live in `sonvora/rights.js` and
   `supabase/functions/listen/index.ts`; the pages quote them. If the code and a page disagree,
   the page is wrong until the owner says otherwise. Change both together.
3. **Every legal page stays a draft** until the owner says a lawyer has approved it: keep the
   "Draft for legal review" kicker, the dated draft line, and the "Open questions for legal
   review" section. Add new questions there instead of guessing an answer.
4. **Never invent facts:** no company name, address, registration number, jurisdiction, DPO,
   insurance, partner, certification or statistic. Leave a clear placeholder and an open question.
5. **Plain English.** Short sentences, "you" and "we", the words people use. Define a term once.
   Every clause should be understandable by a 16-year-old artist.
6. **Same words everywhere.** A use, a right or a role has one name across the product and every
   page (see the glossary). Renaming means changing all of them in the same commit.
7. **Licences keep their terms.** Any change applies to new licences and new uploads only. Write
   that explicitly whenever a clause can change.
8. **Cite, do not paraphrase from memory,** for any statute or regulator (COPPA, GDPR Art. 8, UK
   Children's Code, DMCA, Florida contract law for minors, EU AI Act). Link the official source,
   say it was checked on a date, and leave the interpretation to the lawyer.

## SONVORA's founding rules (the owner's decisions; do not weaken)

- Artists keep their copyright. No transfer to SONVORA, no exclusivity; they may post anywhere.
  SONVORA receives only the non-exclusive permissions needed to host, screen, review, play and
  issue licences.
- **Usage rights** are the artist's, per recording, opt-in: social media videos, films and
  animations, games, monetized content, commercial advertising, AI-assisted production,
  AI-generated visuals, music modifications.
- **Never licensed through SONVORA:** AI model training, voice cloning, redistributing the
  recording on its own. Say plainly that terms cannot stop a third party who breaks them.
- **Mandatory dual attribution:** every SONVORA licence requires credit to the artist and to
  SONVORA. The artist cannot switch it off; it applies only to licences SONVORA issues. Credits go
  in captions, descriptions or end credits; no on-screen watermark is required.
- People decide. VERISOUND screening and TRACE matches are evidence for a human reviewer, never a
  verdict. Being first to upload is evidence, not proof of authorship.
- Artist accounts: 16 or older. Under-18s need guardian authorisation before licensing (the
  process is pending legal review). Under 13: no accounts. Ages and birthdays are never public.
- Downloads are free and need no account. Counts are honest; nothing is fabricated.

## Glossary (use exactly these words)

| Term | Meaning |
| --- | --- |
| recording | the uploaded audio file |
| song / composition | the music and lyrics, which may have other owners |
| usage rights | the uses an artist allows for one recording |
| licence | what a creator receives at download: a number (LIC-…), the uses, the terms version |
| credit / credits | the required lines naming the artist and SONVORA |
| track tag | `#SON00421`, from the recording's ID `SON-00421` |
| screening | VERISOUND's private check, evidence only |
| review | a person's decision on a recording |
| TRACE record | the timestamped history of a recording's submissions and changes |

## Workflow for any legal change

1. List what changed in the product (files, migrations) and which pages it touches.
2. Update every affected page in one commit; bump each page's "Draft of <date>" line.
3. Add questions to "Open questions for legal review"; never resolve them yourself.
4. Run `node tools/check.js` on the changed pages and the public tests.
5. In the report to the owner, list the open questions added, plainly, and say again that a
   lawyer must review before launch.

## Page map

| Page | Holds |
| --- | --- |
| terms.html | who may use SONVORA, ages, accounts, conduct, ending |
| artist-agreement.html | what artists keep and grant, usage rights, credit terms, review, TRACE |
| license.html | the creator licence: uses, protected uses, required credits, keeping terms |
| privacy.html | what is collected, why, how long; downloads, PULSE, CINEVORA, ages |
| copyright.html | claims, disputes, counter-notices, duplicate recordings |
| ai-policy.html | AI in music (declared), AI uses creators may be allowed, no training |
| guidelines.html | what may be uploaded |
