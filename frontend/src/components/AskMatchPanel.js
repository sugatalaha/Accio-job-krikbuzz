"use client";

import { useState } from "react";
import { request } from "../lib/api";

export default function AskMatchPanel({ match, requireAuth, onError }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);

  async function ask(e) {
    e.preventDefault();
    if (!question.trim() || !requireAuth()) return;
    setBusy(true);
    try {
      const data = await request(`/api/matches/${match.id}/ask`, {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      setAnswer(data.answer);
    } catch (error) {
      onError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const refused = answer && !/top scorer|runs/i.test(answer);

  return (
    <section>
      <h2 className="mb-1 text-base font-bold">Ask the match</h2>
      <p className="mb-3 text-xs text-slate-500">
        Answers are grounded in this match’s live data.
      </p>
      <form onSubmit={ask} className="rounded-xl border border-slate-800 bg-[#0d1b2d] p-3">
        <textarea
          aria-label="Ask a question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={3}
          placeholder="Who is the top scorer?"
          className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-300"
        />
        <button
          disabled={busy}
          className="mt-2 w-full rounded-lg bg-amber-300 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          {busy ? "Thinking…" : "Ask question"}
        </button>
      </form>
      {answer && (
        <div
          className={`mt-3 rounded-xl border p-4 text-sm ${
            refused
              ? "border-slate-700 bg-slate-900 text-slate-400"
              : "border-cyan-300/20 bg-cyan-300/10 text-cyan-100"
          }`}
          role="status"
        >
          <span className="mb-2 block text-[10px] font-bold uppercase tracking-widest">
            {refused ? "Outside the available data" : "Grounded answer"}
          </span>
          {answer}
        </div>
      )}
    </section>
  );
}
