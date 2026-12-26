"use client";

import { useState } from "react";

export default function MatchHeader({ matches, matchId, onMatchChange, status, user, onAuth, onLogout, onSimulate }) {
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-800 bg-[#07111f]/95 px-3 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="text-sm font-black tracking-[.18em] text-amber-300">
          KRIKBUZZ<span className="text-cyan-300"> LIVE</span>
        </span>
        <select aria-label="Select match" value={matchId} onChange={(e) => onMatchChange(e.target.value)} className="max-w-[145px] truncate rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none focus:ring-2 focus:ring-amber-300">
          {matches.map((match) => <option key={match.id} value={match.id}>{match.team_a} v {match.team_b}</option>)}
        </select>
      </div>
      <div className="relative flex shrink-0 items-center gap-2">
        <span className="hidden rounded-full bg-rose-500/15 px-2 py-1 text-[10px] font-bold tracking-widest text-rose-300 sm:inline">
          <i className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />LIVE
        </span>
        <span aria-live="polite" className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">{status}</span>
        {user?.role === "admin" && <>
          <span className="rounded px-1.5 py-1 text-[9px] font-bold text-amber-300 ring-1 ring-amber-300/30">Admin</span>
          <button onClick={onSimulate} className="rounded-md bg-amber-300 px-1.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-200 sm:px-2">Simulate Ball</button>
        </>}
        <button onClick={() => user ? setProfileOpen((open) => !open) : onAuth()} className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-300 hover:text-amber-300">
          {user ? user.name : "Log in"}
        </button>
        {user && profileOpen && <div className="absolute right-0 top-11 z-30 w-44 rounded-lg border border-slate-700 bg-[#0d1b2d] p-2 shadow-xl">
          <p className="truncate px-2 py-1 text-xs text-slate-400">{user.email}</p>
          <button onClick={() => { setProfileOpen(false); onLogout(); }} className="mt-1 w-full rounded-md px-2 py-2 text-left text-xs text-rose-300 hover:bg-slate-800">Log out</button>
        </div>}
      </div>
    </header>
  );
}
