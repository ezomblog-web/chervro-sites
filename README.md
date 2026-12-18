# chervro.com

Website and certificate register for Chervro Global Consult Ltd.

Hosted on Cloudflare Pages, deployed from this repository.
Setup instructions are in DEPLOY.md.

## What is in here

| Path | What it is |
|---|---|
| `index.html` | The public website |
| `verify/` | Public certificate verification page. Anyone with a certificate number or QR code lands here |
| `certificates/` | The staff desk, where certificates are issued. Locked behind Cloudflare Access |
| `functions/` | The server. Cloudflare Pages Functions that read and write the register |
| `schema.sql` | The register's table. Run once when setting up the database |
| `assets/` | Shared certificate design, fonts, QR library |
| `images/` | Website photos and gallery |
| `_headers` | Security headers and caching rules |

## How the certificate system works

1. Brandy signs in at `chervro.com/certificates/` with her Cloudflare Access account.
2. She fills in the candidate's name, programme, dates and remarks, and presses Issue.
3. The server allocates the certificate number, in the form `CHV-2026-0001-J7MH`, and
   writes it into the register. The year and sequence run in order. The last four
   characters are random, so nobody can guess a valid number by counting upwards.
4. The certificate is drawn on screen with a QR code already live, ready to print or
   save as PDF.
5. Anyone who scans that QR lands on `chervro.com/verify/?id=...` and sees the
   candidate's name, programme, dates and whether the certificate still stands.

## Security notes for whoever maintains this

**The register is the credential, not the paper.** A convincing forgery of the printed
certificate is still worthless, because the forger cannot write to the register. An
employer who scans the code gets the truth from the server.

**Never change `publicSite` in `assets/chervro-cert.js`.** It is the address printed
into every QR code. Every certificate already in circulation points at it. If the
domain ever has to move, the old address must keep redirecting to the new one.

**The desk is protected by Cloudflare Access**, which blocks unauthenticated requests
at Cloudflare's edge. The code in `functions/_shared.js` checks the Access token a
second time, so that a policy accidentally removed or misconfigured cannot silently
leave the write endpoints open.

**Candidate data never goes out in bulk.** `/api/verify` returns exactly one
certificate for an exact certificate number, and never returns the email address.
Only a signed-in staff account can list the register.

**Revoke, do not delete**, unless the certificate number should never have existed.
Revoking keeps the number resolvable and tells whoever scans it that the certificate
was withdrawn, which is what an employer needs to know. Deleting makes the number
vanish, and a scan then looks the same as a scan of a number that was never issued.
