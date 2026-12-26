"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { request } from "../src/lib/api";
import { useMatchSocket } from "../src/hooks/useMatchSocket";
import MatchHeader from "../src/components/MatchHeader";
import ScoreboardCard from "../src/components/ScoreboardCard";
import BallFeed from "../src/components/BallFeed";
import PredictionsPanel from "../src/components/PredictionsPanel";
import ChatPanel from "../src/components/ChatPanel";
import AskMatchPanel from "../src/components/AskMatchPanel";
import AuthModal from "../src/components/AuthModal";

const tabs = [
  ["feed", "Feed"],
  ["predict", "Predict"],
  ["chat", "Chat"],
  ["ask", "Ask"],
];

export default function Home() {
  const [matches, setMatches] = useState([]);
  const [matchId, setMatchId] = useState("demo");
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState("feed");
  const [user, setUser] = useState(null);
  const [auth, setAuth] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [authHydrated, setAuthHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("krikbuzz_user");
      if (saved) setUser(JSON.parse(saved));
    } catch {
      // Ignore invalid local storage data.
    } finally {
      setAuthHydrated(true);
    }
  }, []);

  useEffect(() => {
    Promise.all([request("/api/health"), request("/api/matches")])
      .then(([, data]) => {
        setMatches(data.matches || []);
        const found = data.matches?.find((item) => item.id === "demo") || data.matches?.[0];
        if (found) {
          setMatchId(found.id);
          setMatch(found);
        }
      })
      .catch((error) => setToast(error.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!matchId) return;
    setLoading(true);
    request(`/api/matches/${matchId}/balls?since=0`)
      .then((data) => setBalls(data.balls || []))
      .catch((error) => setToast(error.message))
      .finally(() => setLoading(false));
    request(`/api/matches/${matchId}/chat`)
      .then((data) => {
        setMessages((current) => {
          const merged = new Map(current.map((message) => [message.id, message]));
          data.messages?.forEach((message) => merged.set(message.id, message));
          return [...merged.values()].sort((a, b) => a.id - b.id);
        });
      })
      .catch((error) => setToast(error.message));
    setMessages([]);
  }, [matchId]);

  const onEvent = useCallback((event) => {
    if (event.type === "ball") {
      setBalls((current) =>
        current.some((ball) => ball.seq === event.seq)
          ? current
          : [...current, event].sort((a, b) => a.seq - b.seq),
      );
      setMatch((current) => current
        ? {
            ...current,
            runs: Number(current.runs || 0) + Number(event.runs || 0),
            wickets: Number(current.wickets || 0) + (event.wicket ? 1 : 0),
            legal_balls: Number(current.legal_balls || 0) + 1,
          }
        : current,
      );
    }
    if (event.type === "commentary") {
      setBalls((current) => current.map((ball) =>
        ball.seq === event.seq ? { ...ball, commentary: event.commentary } : ball,
      ));
    }
    if (event.type === "chat") {
      setMessages((current) =>
        current.some((message) => message.id === event.message.id)
          ? current
          : [...current, event.message],
      );
    }
  }, []);

  const socket = useMatchSocket(matchId, balls, onEvent);

  const requireAuth = () => {
    if (user) return true;
    setAuth(true);
    return false;
  };

  async function simulate() {
    if (!requireAuth()) return;
    try {
      await request(`/api/matches/${matchId}/simulate`, { method: "POST" });
    } catch (error) {
      setToast(error.message);
    }
  }

  function changeMatch(id) {
    const next = matches.find((item) => item.id === id);
    setMatchId(id);
    setMatch(next);
  }

  const panel = useMemo(
    () => ({
      feed: <BallFeed balls={balls} catchingUp={socket.status === "Reconnecting…"} />,
      predict: <PredictionsPanel match={match} balls={balls} requireAuth={requireAuth} onError={setToast} />,
      chat: <ChatPanel match={match} messages={messages} requireAuth={requireAuth} onSend={(message) => setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message])} onError={setToast} />,
      ask: <AskMatchPanel match={match} requireAuth={requireAuth} onError={setToast} />,
    }[tab]),
    [tab, match, balls, messages, socket.status],
  );

  if (loading && !match) {
    return (
      <main className="min-h-screen p-4">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-14 rounded-xl bg-slate-800" />
          <div className="mt-4 h-56 rounded-2xl bg-slate-800" />
        </div>
      </main>
    );
  }

  function toggleAuth() {
    if (user) {
      localStorage.removeItem("krikbuzz_token");
      localStorage.removeItem("krikbuzz_user");
      setUser(null);
    } else {
      setAuth(true);
    }
  }

  return (
    <div className="min-h-screen pb-20 md:pb-6">
      <MatchHeader
        matches={matches}
        matchId={matchId}
        onMatchChange={changeMatch}
        status={socket.status}
        user={authHydrated ? user : null}
        onAuth={() => setAuth(true)}
        onLogout={toggleAuth}
        onSimulate={simulate}
      />
      <main className="mx-auto max-w-6xl p-3 md:p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,.75fr)]">
          <div>
            <ScoreboardCard match={match} balls={balls} />
            <div className="mt-5 hidden md:block">{panel.feed}</div>
          </div>
          <aside className="hidden lg:block">
            <div className="mb-3 grid grid-cols-4 rounded-xl border border-slate-800 bg-[#0d1b2d] p-1">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`rounded-lg py-2 text-xs font-semibold ${tab === id ? "bg-slate-700 text-white" : "text-slate-400"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {panel}
          </aside>
          <div className="md:hidden">{panel}</div>
        </div>
      </main>
      <nav className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 border-t border-slate-800 bg-[#07111f]/95 p-1 backdrop-blur md:hidden">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`py-3 text-xs font-bold ${tab === id ? "text-amber-300" : "text-slate-500"}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-rose-400/30 bg-rose-950 px-4 py-3 text-sm text-rose-100 shadow-xl" role="alert">
          {toast}
          <button onClick={() => setToast("")} aria-label="Dismiss error" className="text-lg text-rose-300">×</button>
        </div>
      )}
      {auth && <AuthModal onClose={() => setAuth(false)} onAuthenticated={setUser} />}
    </div>
  );
}
