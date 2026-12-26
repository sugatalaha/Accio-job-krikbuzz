export default function LeaderboardCard({ entries = [] }) {
  return (
    <div className="mt-5 rounded-xl border border-slate-800 bg-[#0d1b2d] p-4">
      <h3 className="m-0 mb-3 text-sm font-bold">Live leaderboard</h3>
      {entries.length ? entries.slice(0, 5).map((entry, index) => (
        <div key={`${entry.name}-${index}`} className="flex items-center justify-between border-b border-slate-800 py-2 text-sm last:border-0">
          <span><b className="mr-2 text-slate-500">{index + 1}</b>{entry.name}</span>
          <span className="tabular font-bold text-amber-300">{entry.points} pts</span>
        </div>
      )) : <p className="m-0 text-xs text-slate-500">No picks scored yet.</p>}
    </div>
  );
}
