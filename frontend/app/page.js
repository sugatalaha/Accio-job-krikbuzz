"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  WS = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000";
export default function Home() {
  const [match, setMatch] = useState(null),
    [balls, setBalls] = useState([]),
    [status, setStatus] = useState("Connecting…");
  useEffect(() => {
    let socket,
      retry,
      alive = true;
    const load = async () => {
      const r = await fetch(`${API}/api/matches`, { credentials: "include" });
      const d = await r.json();
      setMatch(d.matches[0]);
      const b = await (
        await fetch(`${API}/api/matches/demo/balls?since=0`, {
          credentials: "include",
        })
      ).json();
      setBalls(b.balls);
      connect(b.balls.at(-1)?.seq || 0);
    };
    const connect = (since) => {
      socket = new WebSocket(`${WS}/ws?matchId=demo&since=${since}`);
      socket.onopen = () => setStatus("Live");
      socket.onmessage = (e) => {
        const x = JSON.parse(e.data);
        if (x.type === "ball")
          setBalls((old) =>
            old.some((b) => b.seq === x.seq)
              ? old
              : [...old, x].sort((a, b) => a.seq - b.seq),
          );
      };
      socket.onclose = () => {
        if (alive) {
          setStatus("Reconnecting…");
          retry = setTimeout(() => connect(balls.at(-1)?.seq || 0), 1000);
        }
      };
    };
    load();
    return () => {
      alive = false;
      clearTimeout(retry);
      socket?.close();
    };
  }, []);
  if (!match)
    return (
      <main>
        <p>Loading Krikbuzz…</p>
      </main>
    );
  const runs = balls.reduce((n, b) => n + b.runs, 0),
    wickets = balls.filter((b) => b.wicket).length,
    legal = balls.length,
    overs = Math.floor(legal / 6) + "." + (legal % 6);
  return (
    <main>
      <header>
        <span className="logo">KRIKBUZZ</span>
        <div className="header-actions">
          <span className="live">● {status}</span>
          <Link className="login-link" href="/login">
            Log in
          </Link>
        </div>
      </header>
      <section className="score">
        <p>
          {match.team_a} vs {match.team_b}
        </p>
        <h1>
          {runs}/{wickets}
        </h1>
        <span>{overs} overs · live match</span>
      </section>
      <section>
        <h2>Ball-by-ball</h2>
        {balls.length ? (
          <div className="feed">
            {balls
              .slice()
              .reverse()
              .map((b) => (
                <article key={b.seq}>
                  <b>#{b.seq}</b>
                  <span>
                    {b.over_num}.{b.ball_num} · {b.batter}
                  </span>
                  <strong>{b.wicket ? "W" : b.runs}</strong>
                  <p>{b.commentary}</p>
                </article>
              ))}
          </div>
        ) : (
          <p>No deliveries yet.</p>
        )}
      </section>
    </main>
  );
}
