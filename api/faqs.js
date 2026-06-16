// api/faqs.js
// The admin page uses this to read and save the FAQ library + voice sample.
// GET  -> returns the current FAQs and voice sample
// POST -> saves new FAQs and/or voice sample
//
// SECURITY NOTE: This is protected by a simple shared password (ADMIN_PASSWORD
// env var) so only your staff can edit FAQs. It is intentionally simple. If you
// later need real per-user logins, this is the file to upgrade.

import { kv } from "@vercel/kv";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-password");
  if (req.method === "OPTIONS") return res.status(200).end();

  // Check the admin password on every request.
  const provided = req.headers["x-admin-password"];
  if (provided !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Wrong password." });
  }

  try {
    if (req.method === "GET") {
      const faqs = (await kv.get("faqs")) || [];
      const voiceSample = (await kv.get("voiceSample")) || "";
      return res.status(200).json({ faqs, voiceSample });
    }

    if (req.method === "POST") {
      const { faqs, voiceSample } = req.body || {};
      if (Array.isArray(faqs)) {
        // Keep only well-formed entries.
        const clean = faqs
          .filter((f) => f && typeof f.question === "string" && typeof f.answer === "string")
          .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
          .filter((f) => f.question && f.answer);
        await kv.set("faqs", clean);
      }
      if (typeof voiceSample === "string") {
        await kv.set("voiceSample", voiceSample.trim());
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Use GET or POST" });
  } catch (err) {
    return res.status(500).json({ error: "Server error", detail: String(err) });
  }
}
