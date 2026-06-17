cat > README.md << 'EOF'
# FASS Email Assistant

A Chrome extension + lightweight backend that drafts personalized, human-sounding email replies inside Gmail, grounded in a specific business's own FAQ library and writing voice.

Unlike generic AI reply tools, this assistant answers with the business's actual details (pricing, scheduling, policies), matches the team's tone, and flags emails that are unusual, emotional, or fall outside the FAQ library so a human can give them extra attention before sending.

> Built initially for a single small business as a real, in-use tool. A separate multi-tenant SaaS version (Penmn) is in development.

## What it does

- Adds a Draft reply button to any open email in Gmail.
- Reads the email and thread, then generates a draft that pulls real answers from a curated FAQ library, matches a saved voice sample, shows which FAQs it used, and flags complex emails for human review.
- Never auto-sends. Every draft is shown for review, with one-click copy.
- A simple admin page ("The Desk") lets non-technical staff edit the FAQ library and voice sample.

## How it's built

- Chrome extension (Manifest V3): injects the button, reads the open email, renders the draft panel.
- Backend (serverless functions on Vercel): holds the API key server-side, composes the prompt from stored FAQs + voice, calls the model, returns a structured draft.
- Storage (Vercel KV): the FAQ library and voice sample, edited via a password-protected admin page.

## Project structure

- api/ — Serverless endpoints (draft generation, FAQ read/write)
- admin/ — "The Desk" admin page
- extension/ — The Chrome extension
- SETUP.md — Step-by-step deployment guide

## Notable design choices

- Human-in-the-loop by default — drafts are never sent automatically, and uncertain ones are flagged.
- Business-grounded, not generic — answers come from a curated FAQ set, and the UI shows which FAQs were used.
- Built for non-technical staff — no code needed to update the assistant's knowledge.

## Roadmap

- Multi-tenant SaaS version (Penmn): per-business accounts, usage metering, caps.
- Insert drafts directly into Gmail's reply box.
- Learning from a growing archive of past replies.

No secrets are stored in this repository. API keys and passwords are configured as environment variables in the deployment platform.
EOF