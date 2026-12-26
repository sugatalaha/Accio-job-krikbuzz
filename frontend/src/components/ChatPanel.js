"use client";

import { useEffect, useState } from "react";
import { request } from "../lib/api";

export default function ChatPanel({ match, messages, requireAuth, onSend, onError }) {
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const id = setInterval(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  async function submit(e) {
    e.preventDefault();
    if (!draft.trim() || cooldown || !requireAuth()) return;
    const text = draft;
    try {
      const data = await request(`/api/matches/${match.id}/chat`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      setDraft("");
      setFeedback("");
      onSend(data);
    } catch (error) {
      if (error.status === 422) setFeedback(error.message);
      else if (error.status === 429) {
        setCooldown(10);
        setFeedback("Slow down — chat is limited to 5 messages every 10 seconds.");
      } else onError(error.message);
    }
  }

  return (
    <section>
      <div className="mb-3">
        <h2 className="m-0 text-base font-bold">Match chat</h2>
        <p className="mt-1 text-xs text-slate-500">Live with the Krikbuzz crowd · 5 / 10s</p>
      </div>
      <div className="flex min-h-[260px] flex-col rounded-xl border border-slate-800 bg-[#0d1b2d] p-3">
        <div className="min-h-0 flex-1 space-y-3 overflow-auto">
          {messages.length ? messages.map((message) => (
            <div key={message.id} className="text-sm">
              <b className="mr-2 text-cyan-300">{message.name || "Fan"}</b>
              <span className="text-slate-300">{message.text}</span>
            </div>
          )) : <p className="mt-8 text-center text-xs text-slate-500">Be the first to say something.</p>}
        </div>
        {feedback && <p className="mb-2 mt-3 text-xs text-rose-300" role="alert">{feedback}</p>}
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <input aria-label="Chat message" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder="Say something…" className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-300" />
          <button disabled={!draft.trim() || cooldown} className="rounded-lg bg-cyan-300 px-3 text-xs font-bold text-slate-950 disabled:opacity-40">
            {cooldown ? `${cooldown}s` : "Send"}
          </button>
        </form>
      </div>
    </section>
  );
}
