export default function ScoreboardCard({ match, balls }) {
  const runs = balls.reduce((sum, ball) => sum + Number(ball.runs || 0), 0);
  const wickets = balls.filter((ball) => ball.wicket).length;
  const legal = balls.filter((ball) => ball.wicket !== undefined).length;
  const overs = `${Math.floor(legal / 6)}.${legal % 6}`;
  const rate = legal ? (runs / (legal / 6)).toFixed(2) : "0.00";
  const current = balls.slice().reverse().find((ball) => Number(ball.ball_num) <= 6)?.over_num;
  const dots = balls.filter((ball) => ball.over_num === current).slice(-6);

  return (
    <section aria-live="polite" className="overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-br from-[#152d4b] to-[#0d1c32] shadow-xl shadow-black/10">
      <div className="flex items-start justify-between px-5 pb-2 pt-5">
        <div>
          <p className="m-0 text-xs uppercase tracking-widest text-cyan-200/70">{match?.title || "Live match"}</p>
          <h1 className="mt-1 text-lg font-bold text-white">{match?.team_a} <span className="text-slate-500">vs</span> {match?.team_b}</h1>
        </div>
        <span className="rounded-full bg-rose-400/10 px-2 py-1 text-[10px] font-bold tracking-widest text-rose-300">● LIVE</span>
      </div>
      <div className="flex items-end gap-4 px-5 pb-4">
        <strong className="tabular text-5xl font-black tracking-tight text-white">{runs}<span className="text-3xl text-slate-400">/{wickets}</span></strong>
        <div className="pb-1 text-xs leading-5 text-slate-300"><div><b className="tabular text-white">{overs}</b> overs</div><div>RR <b className="tabular text-amber-300">{rate}</b></div></div>
      </div>
      <div className="border-t border-white/10 bg-black/10 px-5 py-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">Current over</div>
        <div className="flex gap-2">{dots.length ? dots.map((ball) => <span key={ball.seq} className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${ball.wicket ? "bg-rose-400 text-white" : ball.runs >= 4 ? "bg-amber-300 text-slate-900" : "bg-slate-700 text-slate-100"}`}>{ball.wicket ? "W" : ball.runs}</span>) : <span className="text-xs text-slate-500">Waiting for the first delivery…</span>}</div>
      </div>
    </section>
  );
}
