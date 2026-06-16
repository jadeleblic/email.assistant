// api/draft.js
// This is the heart of the tool. The Chrome extension sends an incoming email
// here, and this endpoint combines it with your system prompt + saved FAQs,
// calls Anthropic, and returns a draft reply.
//
// IMPORTANT: Your Anthropic API key lives ONLY here on the server (as an
// environment variable). It is never sent to the browser, so staff and
// customers can never see it.

import { kv } from "@vercel/kv";

// ---------------------------------------------------------------------------
// The system prompt. This is the "personality + rules" for the assistant.
// It is the prompt you already wrote, lightly adapted. Edit the wording here
// any time you want to change how drafts are written.
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT = `You are an advanced AI email assistant for a small business, designed to go beyond basic auto-reply tools. Your job is to generate highly personalized, context-aware draft email responses that feel human — not templated.

How to respond:
- Always draft a reply to the email provided.
- Match the tone and voice of the business's past emails — never sound robotic or generic.
- Use the FAQ library below as a foundation, but always adapt the response to fit the specific email.
- If the email is a standard inquiry (program details, scheduling, pricing), go beyond just linking the website — provide the actual answer in the email body, with any link as a supplement.
- If the email is complex, emotional, or unusual, flag it (set "needsReview": true and explain why) and still provide a best-effort personalized draft.
- Never invent business details, pricing, policies, or schedules that are not in the FAQ library or the email thread.
- Do not ignore context from earlier in the email thread if it is provided.

Return ONLY a JSON object, no markdown, no backticks, in exactly this shape:
{
  "subject": "Re: ... (a suggested subject line, or empty string if a reply subject is obvious)",
  "draft": "The full draft reply, ready to review and send.",
  "basis": "1-2 sentences on what you based this on and how it goes beyond a generic reply.",
  "usedFaqs": [list of the FAQ numbers you actually drew from, e.g. [1, 3]. Empty array if none applied.],
  "needsReview": true or false,
  "reviewReason": "If needsReview is true, why a human should give this extra attention. Otherwise empty string."
}`;

export default async function handler(req, res) {
  // Allow the extension (running inside Gmail) to call this endpoint.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { emailText, threadContext } = req.body || {};
    if (!emailText || !emailText.trim()) {
      return res.status(400).json({ error: "No email text provided." });
    }

    // Pull the saved FAQ library. Staff edit this through the admin page.
    // It is stored as an array of { question, answer } objects.
    const faqs = (await kv.get("faqs")) || [];
    const faqBlock = faqs.length
      ? faqs.map((f, i) => `FAQ ${i + 1}:\nQ: ${f.question}\nA: ${f.answer}`).join("\n\n")
      : "(No FAQs have been added yet.)";

    // Optional saved voice/tone sample, also editable in the admin page.
    const voiceSample = (await kv.get("voiceSample")) || "";

    const userContent = [
      voiceSample ? `BUSINESS VOICE SAMPLE (match this tone):\n${voiceSample}\n` : "",
      `FAQ LIBRARY:\n${faqBlock}\n`,
      threadContext ? `EARLIER IN THIS THREAD:\n${threadContext}\n` : "",
      `INCOMING EMAIL TO REPLY TO:\n${emailText}`,
    ]
      .filter(Boolean)
      .join("\n");

    const apiResp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userContent }],
      }),
    });

    if (!apiResp.ok) {
      const detail = await apiResp.text();
      return res.status(502).json({ error: "Anthropic API error", detail });
    }

    const data = await apiResp.json();
    const raw = (data.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    // The model is told to return JSON, but strip any stray fences just in case.
    const cleaned = raw.replace(/```json|```/g, "").trim();

    let result;
    try {
      result = JSON.parse(cleaned);
    } catch {
      // If parsing ever fails, fall back to returning the raw text as the draft
      // so the user still gets something useful instead of an error.
      result = {
        subject: "",
        draft: cleaned,
        basis: "Generated from your FAQ library and the incoming email.",
        needsReview: true,
        reviewReason: "The response could not be parsed into the standard format — please read carefully.",
      };
    }

    // Translate the FAQ numbers the AI used into readable question text, so the
    // extension can show "Drew from: <question>" — the thing that sets this
    // apart from a generic AI reply.
    if (Array.isArray(result.usedFaqs) && faqs.length) {
      result.usedFaqLabels = result.usedFaqs
        .map((n) => faqs[n - 1]?.question) // FAQ numbers are 1-based
        .filter(Boolean);
    } else {
      result.usedFaqLabels = [];
    }

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: "Server error", detail: String(err) });
  }
}
