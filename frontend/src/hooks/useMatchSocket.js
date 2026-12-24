"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { WS, request } from "../lib/api";

export function useMatchSocket(matchId, initialBalls = [], onEvent) {
  const [status, setStatus] = useState("Connecting…");
  const lastSeq = useRef(initialBalls.at(-1)?.seq || 0);
  const seen = useRef(new Set(initialBalls.map((ball) => ball.seq)));
  const retry = useRef(null);
  const socket = useRef(null);
  const alive = useRef(true);

  const catchUp = useCallback(async () => {
    try {
      const data = await request(`/api/matches/${matchId}/balls?since=${lastSeq.current}`);
      data.balls?.forEach((ball) => { if (!seen.current.has(ball.seq)) { seen.current.add(ball.seq); lastSeq.current = Math.max(lastSeq.current, ball.seq); onEvent({ type: "ball", ...ball }); } });
    } catch { /* socket retry remains the source of truth */ }
  }, [matchId, onEvent]);

  useEffect(() => {
    alive.current = true;
    let delay = 700;
    const connect = () => {
      if (!alive.current) return;
      setStatus("Reconnecting…");
      const ws = new WebSocket(`${WS}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current}`);
      socket.current = ws;
      ws.onopen = () => { delay = 700; setStatus("Live"); };
      ws.onmessage = ({ data }) => {
        try {
          const event = JSON.parse(data);
          if (event.type === "ball") {
            if (seen.current.has(event.seq)) return;
            seen.current.add(event.seq); lastSeq.current = Math.max(lastSeq.current, event.seq);
          }
          onEvent(event);
        } catch { /* ignore malformed frames */ }
      };
      ws.onclose = async () => {
        if (!alive.current) return;
        setStatus("Reconnecting…");
        await catchUp();
        retry.current = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 8000);
      };
      ws.onerror = () => ws.close();
    };
    connect();
    return () => { alive.current = false; clearTimeout(retry.current); socket.current?.close(); };
  }, [matchId, onEvent, catchUp]);
  return { status, lastSeenSeq: lastSeq.current };
}
