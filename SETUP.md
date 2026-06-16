# Inbox Draftsmith — Setup Guide

This turns your VS Code skeleton into two things:

1. **A backend + admin page** (hosted on Vercel) — holds your API key, your FAQ
   library, and your business "voice." Staff edit FAQs through a simple web page.
2. **A Chrome extension** — adds a **✦ Draft reply** button inside Gmail. Click it
   on any open email and it writes a personalized draft your team can copy and send.

Your Anthropic API key lives **only** on the backend, so staff never see it and it
can't be stolen from the extension.

```
Gmail → ✦ Draft reply button → Your Vercel backend (key + FAQs) → Anthropic → draft
```

---

## What you need (one-time)

- A free **Vercel** account (vercel.com)
- An **Anthropic API key** (console.anthropic.com)
- **Node.js** installed (you likely already have it for VS Code)
- **Google Chrome**

---

## Part 1 — Deploy the backend

1. Open a terminal in this project folder and install Vercel's CLI:
   ```
   npm install -g vercel
   ```

2. Log in and deploy:
   ```
   vercel
   ```
   Accept the defaults. When it finishes, it gives you a URL like
   `https://your-project.vercel.app`. **Copy it** — you'll need it twice.

3. **Add the storage** (this is what lets staff save FAQs):
   - In the Vercel dashboard, open your project → **Storage** → **Create** → **KV**.
   - Click **Connect** to attach it to this project. Vercel sets the connection
     variables automatically. No code changes needed.

4. **Add your secrets.** In the Vercel dashboard: **Settings → Environment Variables**.
   Add these two, then redeploy (`vercel --prod`):

   | Name                | Value                                      |
   |---------------------|--------------------------------------------|
   | `ANTHROPIC_API_KEY` | your Anthropic key (starts with `sk-ant-`) |
   | `ADMIN_PASSWORD`    | any password you choose for staff          |

5. Deploy the production version:
   ```
   vercel --prod
   ```

✅ Your backend is live. Visit your URL in a browser — you should see **The Desk**
(the FAQ admin page). Sign in with the `ADMIN_PASSWORD` you set.

---

## Part 2 — Add your FAQs and voice

1. Go to your Vercel URL and sign in.
2. Under **The voice**, paste one or two of your best real email replies so drafts
   sound like your team.
3. Under **The answers**, add the questions your team gets often with the real
   answers (dates, pricing, program details). Click **Save changes**.

You can come back and edit these any time — changes take effect on the next draft.

---

## Part 3 — Install the Chrome extension

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `extension` folder from this project.
4. The extension appears in your toolbar. Click its icon, paste your Vercel URL
   (e.g. `https://your-project.vercel.app`), and click **Save**.

✅ Open Gmail, open any email, and you'll see the **✦ Draft reply** button. Click it.

---

## Rolling it out to non-technical staff

Each staff member does just two things:
1. Install the extension (Part 3, steps 1–3 — or publish it to the Chrome Web Store
   later so it's one click).
2. Click the icon once and paste the same Vercel URL.

They never touch the API key or the code. They just click **✦ Draft reply**.

---

## How it goes beyond a basic auto-reply

- It reads the **actual open email** (and earlier messages in the thread).
- It blends in your **FAQ library** and **voice sample**, then adapts to the
  specific message instead of pasting a canned answer.
- It **flags** emails that are complex, emotional, or unusual (a ⚑ banner on the
  draft) so staff give those extra attention.
- It **never auto-sends** — every draft is shown for review and editing first.

---

## Troubleshooting

- **Button doesn't appear:** make sure an email is actually open (not just the
  inbox list). Gmail occasionally changes its layout; reload the tab.
- **"Could not reach the backend":** re-check the URL in the extension popup — it
  should have no trailing slash and start with `https://`.
- **"Wrong password" on the admin page:** that's your `ADMIN_PASSWORD` env var.
- **Drafts ignore your FAQs:** confirm you clicked **Save changes** on The Desk and
  that KV storage is connected in Vercel.

---

## Where to change things later

| You want to...                        | Edit this file                  |
|---------------------------------------|---------------------------------|
| Change how drafts are written         | `api/draft.js` (SYSTEM_PROMPT)  |
| Change the admin page look or fields  | `admin/index.html`              |
| Change the Gmail button or panel      | `extension/content.js` / `.css` |
| Switch models or token limits         | `api/draft.js`                  |
