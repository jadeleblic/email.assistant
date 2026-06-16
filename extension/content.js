// content.js
// Runs inside Gmail. It (1) adds a "Draft reply" button when an email is open,
// (2) reads the open email's text, (3) sends it to your backend, and (4) shows
// the returned draft in a small panel staff can copy from.
//
// Gmail's HTML is not built for extensions, so we keep the email-reading logic
// defensive and fall back gracefully if Gmail changes its layout.

(() => {
  "use strict";

  // The button is re-checked as the user navigates Gmail (it's a single-page app).
  const POLL_MS = 1200;

  // Find the toolbar area of an open email so we can place our button near
  // Gmail's own Reply/Forward controls. We look for the role="main" region.
  function getOpenEmailContainer() {
    const main = document.querySelector('div[role="main"]');
    if (!main) return null;
    // Heuristic: an open email shows a message body in a div[role="listitem"]
    // or the classic ".a3s" message-body class. If none, no email is open.
    const body = main.querySelector(".a3s, div[role='listitem'] .ii");
    return body ? main : null;
  }

  // Extract readable text from the currently open email.
  function readOpenEmailText() {
    const bodies = document.querySelectorAll('div[role="main"] .a3s');
    if (!bodies.length) return "";
    // The last .a3s is usually the most recent message in the thread.
    const latest = bodies[bodies.length - 1];
    const text = (latest.innerText || "").trim();

    // Build light thread context from earlier messages, if present.
    let context = "";
    if (bodies.length > 1) {
      context = [...bodies]
        .slice(0, -1)
        .map((b) => (b.innerText || "").trim())
        .filter(Boolean)
        .join("\n\n---\n\n");
    }
    return { text, context };
  }

  // Insert our button into the toolbar if it's not already there.
  function ensureButton() {
    const container = getOpenEmailContainer();
    if (!container) return;
    if (container.querySelector("#draftsmith-btn")) return;

    // Place the button near the top of the open message area.
    const anchor = container.querySelector(".a3s")?.closest("div[role='listitem']") || container;

    const btn = document.createElement("button");
    btn.id = "draftsmith-btn";
    btn.className = "draftsmith-btn";
    btn.textContent = "✦ Draft reply";
    btn.addEventListener("click", onDraftClick);

    // Insert at the very top of the message area.
    anchor.parentNode.insertBefore(btn, anchor);
  }

  async function onDraftClick() {
    const cfg = await getConfig();
    if (!cfg.backendUrl) {
      showPanel({ error: "No backend URL set. Click the extension icon to add your server address." });
      return;
    }

    const { text, context } = readOpenEmailText();
    if (!text) {
      showPanel({ error: "Couldn't find an open email to reply to. Open an email first." });
      return;
    }

    showPanel({ loading: true });

    try {
      const resp = await fetch(cfg.backendUrl.replace(/\/$/, "") + "/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailText: text, threadContext: context }),
      });
      if (!resp.ok) {
        const detail = await resp.text();
        showPanel({ error: "Server error (" + resp.status + "). " + detail.slice(0, 200) });
        return;
      }
      const data = await resp.json();
      showPanel({ result: data });
    } catch (e) {
      showPanel({ error: "Could not reach the backend. Check the URL and your connection." });
    }
  }

  // ---- The floating result panel ----
  function showPanel(state) {
    let panel = document.getElementById("draftsmith-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "draftsmith-panel";
      document.body.appendChild(panel);
    }

    if (state.loading) {
      panel.innerHTML = `
        <div class="ds-head"><span>Drafting…</span><div class="ds-head-btns"><button class="ds-min" title="Minimize">–</button><button class="ds-close" title="Close">×</button></div></div>
        <div class="ds-body ds-muted">Reading the email and writing a reply that matches your voice…</div>`;
    } else if (state.error) {
      panel.innerHTML = `
        <div class="ds-head"><span>Something went wrong</span><div class="ds-head-btns"><button class="ds-min" title="Minimize">–</button><button class="ds-close" title="Close">×</button></div></div>
        <div class="ds-body ds-err">${escapeHtml(state.error)}</div>`;
    } else {
      const r = state.result || {};
      const flag = r.needsReview
        ? `<div class="ds-flag">⚑ Flagged for review — ${escapeHtml(r.reviewReason || "give this one extra attention.")}</div>`
        : "";
      // "Drew from your FAQs" — only shown when a FAQ was actually used.
      // When nothing matched we show nothing, to keep the panel clean.
      const faqUsed = (Array.isArray(r.usedFaqLabels) && r.usedFaqLabels.length)
        ? `<div class="ds-faqused">
             <span class="ds-faqused-label">Drew from your FAQs</span>
             ${r.usedFaqLabels.map((q) => `<span class="ds-faqchip">${escapeHtml(q)}</span>`).join("")}
           </div>`
        : "";
      // The "basis" explanation is tucked behind a toggle so the draft gets
      // the spotlight. Click "Why this draft?" to expand it.
      const basis = r.basis
        ? `<details class="ds-why"><summary>Why this draft?</summary><p>${escapeHtml(r.basis)}</p></details>`
        : "";
      panel.innerHTML = `
        <div class="ds-head"><span>Draft reply</span><div class="ds-head-btns"><button class="ds-min" title="Minimize">–</button><button class="ds-close" title="Close">×</button></div></div>
        <div class="ds-body">
          ${flag}
          ${faqUsed}
          ${r.subject ? `<div class="ds-subject"><label>Subject</label>${escapeHtml(r.subject)}</div>` : ""}
          <textarea class="ds-draft" spellcheck="true">${escapeHtml(r.draft || "")}</textarea>
          <div class="ds-actions">
            <button class="ds-copy">Copy draft</button>
          </div>
          ${basis}
        </div>`;
      panel.querySelector(".ds-copy").addEventListener("click", () => {
        const ta = panel.querySelector(".ds-draft");
        navigator.clipboard.writeText(ta.value);
        const b = panel.querySelector(".ds-copy");
        b.textContent = "Copied ✓";
        setTimeout(() => (b.textContent = "Copy draft"), 1500);
      });
    }
    // Close fully removes the panel.
    panel.querySelector(".ds-close").addEventListener("click", () => panel.remove());
    // Minimize collapses the panel to a small bar; clicking the bar restores it.
    const minBtn = panel.querySelector(".ds-min");
    if (minBtn) {
      minBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        panel.classList.add("ds-minimized");
      });
    }
    // When minimized, a click anywhere on the panel restores it.
    panel.addEventListener("click", () => {
      if (panel.classList.contains("ds-minimized")) {
        panel.classList.remove("ds-minimized");
      }
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Read the backend URL the user saved in the popup.
  function getConfig() {
    return new Promise((resolve) => {
      chrome.storage.sync.get({ backendUrl: "" }, resolve);
    });
  }

  // Keep checking as the user moves around Gmail.
  setInterval(ensureButton, POLL_MS);
  ensureButton();
})();
