# Deploying chervro.com to Cloudflare

Follow these in order. The order matters in two places and those are flagged.

Budget about 45 minutes, plus waiting time for the nameserver change in Step 1.

---

## Before you start: two things to be careful about

**1. Email.** Moving chervro.com's nameservers to Cloudflare moves its DNS. If the MX
records are not copied across correctly, mail to info@chervro.com stops arriving.
Cloudflare imports existing records automatically, but check the MX records yourself
before you switch the nameservers over at Namecheap.

**2. The old Netlify site.** Leave it running until Cloudflare is live on chervro.com.
Then take the domain off Netlify. Do not delete the Netlify site on day one; it is a
free fallback for a week.

---

## Step 1: Put chervro.com on Cloudflare

1. Sign in at dash.cloudflare.com. Create an account if there isn't one.
2. **Add a domain** → type `chervro.com` → choose the **Free** plan.
3. Cloudflare scans the existing DNS and shows you what it found. **Read this list
   properly.** Confirm you can see:
   - the MX records for email
   - any TXT records (SPF, DKIM, Google verification)
   - the A or CNAME records pointing at Netlify
4. If any MX or TXT record is missing from that list, add it by hand now, copying it
   from Namecheap's Advanced DNS tab. Do not skip this.
5. Cloudflare gives you two nameservers, something like `xxx.ns.cloudflare.com`.
6. Go to Namecheap → Domain List → chervro.com → Manage → **Nameservers** →
   change from "Namecheap BasicDNS" to **Custom DNS** → paste both Cloudflare
   nameservers → save.
7. Wait. It usually completes in under an hour, sometimes up to 24. Cloudflare emails
   you when the domain is Active. The site stays up on Netlify the whole time.

Do not continue past Step 5 until Cloudflare shows chervro.com as **Active**.

---

## Step 2: Put the files on GitHub

The zip is split into three folders because GitHub's web uploader takes a maximum of
100 files per upload. Extract the zip first.

1. Go to github.com → **New repository**.
2. Name it `chervro-site`. Set it to **Private**. Do not tick "Add a README".
   Create the repository.
3. On the empty repository page, click **uploading an existing file**.
4. Open `UPLOAD-1-first`, select everything inside it (Ctrl+A), and drag it onto the
   GitHub page. Wait for all 36 files to list. Type `Site and certificate system`
   as the commit message and press **Commit changes**.
5. Click **Add file → Upload files** again. Open `UPLOAD-2-second`, select everything
   inside (that is the `images` folder), drag it on, commit.
6. Repeat once more with `UPLOAD-3-third`, and commit.

When you are done, the repository should show `index.html`, `assets`, `certificates`,
`functions`, `images`, `verify`, and the loose files at the top level. If you see a
folder called `UPLOAD-1-first` in the repository, you dragged the folder instead of its
contents. Delete it and redo that step.

---

## Step 3: Create the Pages project

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** tab →
   **Connect to Git**.
2. Authorise GitHub and pick `chervro-site`.
3. Build settings:
   - Framework preset: **None**
   - Build command: **leave empty**
   - Build output directory: **leave empty** (or `/`)
4. **Save and Deploy.**

It deploys in about a minute and gives you a `chervro-site.pages.dev` address. Open it.
The website should look right. `/verify/` will load but say the register is
unreachable, because the database does not exist yet. That is expected.

---

## Step 4: Create the register database

1. Cloudflare dashboard → **Storage & Databases** → **D1 SQL Database** →
   **Create database**.
2. Name it exactly `chervro-certs`. Create.
3. Open it and go to the **Console** tab.
4. Open `schema.sql` from the repository, copy everything in it, paste it into the
   console, and press **Execute**.
5. Go to the **Tables** tab. You should now see a `certificates` table with no rows.

---

## Step 5: Connect the database to the website

This is the step people miss, and nothing works without it.

1. Workers & Pages → `chervro-site` → **Settings** → **Bindings**.
2. **Add binding** → **D1 database**.
   - Variable name: `DB` (capital D, capital B, exactly this)
   - D1 database: `chervro-certs`
3. Save. **Add the same binding for both Production and Preview.**
4. Go to **Deployments**, find the latest one, and use **Retry deployment**.
   Bindings only take effect on a new deployment.

Now open `chervro-site.pages.dev/verify/?id=CHV-2026-0001-TEST`. It should say the
certificate is not in the register. That means the database is connected.

---

## Step 6: Point chervro.com at the Pages project

**Do this before Step 7.** Cloudflare will not let you add a custom domain to a Pages
project if an Access policy is already on that domain.

1. Workers & Pages → `chervro-site` → **Custom domains** → **Set up a domain**.
2. Enter `chervro.com`. Continue. Cloudflare creates the DNS record itself.
3. Repeat for `www.chervro.com`.
4. Wait a few minutes for the certificate to issue, then open https://chervro.com.

Once this works, go to Netlify and remove chervro.com from the old site, so the two
are not fighting over the domain.

---

## Step 7: Lock the certificate desk

1. Cloudflare dashboard → **Zero Trust**. If this is the first time, it asks you to
   pick a team name. Choose something like `chervro`. **Write down the team domain it
   gives you**, which will be `chervro.cloudflareaccess.com`. You need it in Step 8.
   Choose the **Free** plan, which covers up to 50 users.
2. **Access** → **Applications** → **Add an application** → **Self-hosted**.
3. Application name: `Chervro Certificate Desk`
4. Session duration: **24 hours**
5. Public hostname:
   - Subdomain: leave empty
   - Domain: `chervro.com`
   - Path: `certificates`
6. Add a second public hostname on the same application:
   - Domain: `chervro.com`
   - Path: `api/admin`
7. Next. Create a policy:
   - Policy name: `Chervro staff`
   - Action: **Allow**
   - Include → **Emails** → add Brandy's email address, and yours
8. Save. On the application's **Overview** tab, copy the **Application Audience (AUD)
   Tag**. It is a long string of letters and numbers. You need it in Step 8.

Test it now: open chervro.com/certificates/ in a private browsing window. You should
get a Cloudflare sign-in page asking for an email, then a one-time code by email, and
only then the desk. If it loads the desk without asking, the policy is not applied yet.
Wait a minute and try again in a fresh private window.

---

## Step 8: Finish the security setup

Cloudflare Access is already blocking the desk at this point. These two variables make
the server verify the sign-in a second time, so that a policy accidentally deleted or
changed later cannot quietly leave the certificate register open to anyone.

1. Workers & Pages → `chervro-site` → **Settings** → **Variables and Secrets**.
2. Add, for **Production**:
   - `ACCESS_TEAM_DOMAIN` = `chervro.cloudflareaccess.com` (from Step 7.1)
   - `ACCESS_AUD` = the Application Audience Tag (from Step 7.8)
3. Add the same two for **Preview**.
4. **Deployments** → **Retry deployment** on the latest.

Test the desk once more after the redeploy. If it signs in and loads records, both
layers are working.

---

## Step 9: The one thing to set before the first real certificate

Open `assets/chervro-cert.js` in the GitHub repository and find `registration:` near
the top. Put Chervro's RC number in it:

```js
registration: "RC 1234567",
```

Use the real number from the CAC certificate. It prints in small type at the foot of
every certificate. It is currently blank, so nothing prints, which is correct until the
real number is in.

While you are in that file, check that `publicSite` reads `https://chervro.com`. **Never
change it after certificates have gone out.** It is the address burned into every QR
code, and changing it breaks every certificate already in people's hands.

To edit the file on GitHub: open it, press the pencil icon, make the change, and
**Commit changes**. Cloudflare redeploys by itself within a minute.

---

## How to issue a certificate, for Brandy

1. Go to **chervro.com/certificates/** and sign in with your email. Cloudflare sends a
   one-time code. You stay signed in for 24 hours.
2. Fill in the candidate's name, email, programme, training dates, certificate date and
   remarks.
3. Press **Issue certificate**. The certificate number is assigned automatically and the
   certificate appears on screen with a working QR code.
4. Press **Print / Save as PDF** to get the file to send or print. In the print dialogue
   choose **Save as PDF**, Landscape, A4, and switch **Background graphics** on.
5. The congratulation email opens ready to send, with the verification link and QR in it.
6. Anyone who scans the QR code, or types the number at chervro.com/verify/, sees the
   certificate and whether it still stands.

**If a certificate was issued wrongly:** go to the Records tab. Use **Revoke**, not
Delete. Revoking keeps the number working but shows the scanner that the certificate was
withdrawn, which is what an employer needs to see. Only delete a number that should never
have existed at all.

---

## If something goes wrong

| What you see | What it means |
|---|---|
| Verify page says "register unreachable" | The `DB` binding is missing, or you added it but did not redeploy. Redo Step 5. |
| Desk loads with no sign-in prompt | The Access policy is not covering that path. Check the hostname and path in Step 7.5. |
| Desk says "not signed in" after signing in | `ACCESS_AUD` is wrong, or it was added without a redeploy. Recheck Step 8. |
| Website is up but /certificates/ gives a 404 | The `certificates` folder did not upload. Check it is in the GitHub repository. |
| Certificate prints with blank space at the edges | Switch **Background graphics** on in the print dialogue and set margins to None. |
| A QR code goes to the wrong place | `publicSite` in `assets/chervro-cert.js` was changed. Set it back to `https://chervro.com`. |

## What this costs

Nothing, at Chervro's volume. Cloudflare Pages, D1 and Access are all free up to limits
far above what a training company issuing certificates will reach: Access is free for up
to 50 staff accounts, and D1's free tier covers 5 million row reads a day.
