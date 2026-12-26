export default function BallFeed({ balls, catchingUp }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="m-0 text-base font-bold">Live feed</h2>
        <span className="text-xs text-slate-500">Newest first</span>
      </div>
      {catchingUp && (
        <div className="mb-3 rounded-lg border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-xs text-amber-200" role="status">
          Catching up on missed deliveries…
        </div>
      )}
      <div className="grid gap-2">
        {balls.length ? (
          balls.slice().reverse().map((ball) => (
            <article key={ball.seq} className="grid grid-cols-[38px_1fr_auto] gap-3 rounded-xl border border-slate-800 bg-[#0d1b2d] p-3">
              <div className="text-center">
                <b className="tabular text-xs text-slate-500">#{ball.seq}</b>
                <div className="mt-1 text-[10px] text-slate-500">{ball.over_num}.{ball.ball_num}</div>
              </div>
              <div className="min-w-0">
                <div className="mb-1 flex gap-2 text-xs text-slate-400">
                  <span>{ball.batter}</span>
                  <span>•</span>
                  <span>{ball.bowler}</span>
                </div>
                <p className="m-0 truncate text-sm text-slate-200">
                  {ball.commentary || <span className="animate-pulse text-slate-500">Generating…</span>}
                </p>
              </div>
              <span className={`self-start rounded-full px-2 py-1 text-xs font-bold ${ball.wicket ? "bg-rose-400/15 text-rose-300" : ball.runs >= 4 ? "bg-amber-300/15 text-amber-200" : "bg-cyan-300/10 text-cyan-200"}`}>
                {ball.wicket ? "W" : `${ball.runs}${ball.runs === 1 ? " run" : " runs"}`}
              </span>
            </article>
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
            No deliveries yet. The feed will appear here live.
          </div>
        )}
      </div>
    </section>
  );
}
