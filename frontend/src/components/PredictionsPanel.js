"use client";

import { useEffect, useState } from "react";
import { request } from "../lib/api";
import LeaderboardCard from "./LeaderboardCard";

export default function PredictionsPanel({ match, balls, requireAuth, onError }) {
  const [bucket, setBucket] = useState("0-5");
  const [entries, setEntries] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const over = Math.floor(balls.length / 6) + 1;
  const innings = match?.innings || 1;
  const locked = balls.some((ball) => ball.innings === innings && ball.over_num === over - 1);

  const refresh = () => request(`/api/matches/${match.id}/leaderboard`).then((data) => setEntries(data.leaderboard || [])).catch(() => {});

  const completedOvers = Math.floor(balls.length / 6);

  useEffect(() => {
    if (match) refresh();
  }, [match?.id, completedOvers]);

  async function submit() {
    if (!requireAuth()) return;
    setBusy(true);
    setMessage("");
    try {
      await request(`/api/matches/${match.id}/predictions`, {
        method: "POST",
        body: JSON.stringify({ innings, over, bucket }),
      });
      setMessage("Pick locked in.");
      refresh();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="mb-3">
        <h2 className="m-0 text-base font-bold">Next-over prediction</h2>
        <p className="mt-1 text-xs text-slate-500">Over {over} · Pick the total runs bucket</p>
      </div>
      <div className="rounded-xl border border-slate-800 bg-[#0d1b2d] p-4">
        <div className="mb-4 flex items-center justify-between">
          <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${locked ? "bg-slate-700 text-slate-400" : "bg-emerald-400/10 text-emerald-300"}`}>
            {locked ? "Locked" : "Open"}
          </span>
          <span className="text-xs text-slate-500">Your pick: <b className="text-slate-200">{bucket}</b></span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {["0-5", "6-10", "11+"].map((option) => <button disabled={locked || busy} onClick={() => setBucket(option)} key={option} className={`rounded-lg border py-3 text-sm font-bold transition ${bucket === option ? "border-amber-300 bg-amber-300 text-slate-950" : "border-slate-700 text-slate-300 hover:border-slate-500"}`}>{option}</button>)}
        </div>
        <button disabled={locked || busy} onClick={submit} className="mt-3 w-full rounded-lg bg-cyan-300 py-2.5 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? "Saving…" : "Submit prediction"}
        </button>
        {message && <p className="mb-0 mt-3 text-xs text-amber-200" role="status">{message}</p>}
      </div>
      <LeaderboardCard entries={entries} />
    </section>
  );
}
