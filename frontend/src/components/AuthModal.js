"use client";

import { useState } from "react";
import { request } from "../lib/api";

export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await request(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      localStorage.setItem("krikbuzz_token", data.token);
      localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));
      onAuthenticated(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0d1b2d] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="font-black tracking-[.16em] text-amber-300">KRIKBUZZ</span>
          <button onClick={onClose} aria-label="Close" className="text-xl text-slate-400 hover:text-white">
            ×
          </button>
        </div>
        <h2 id="auth-title" className="mt-6 text-xl font-bold">
          {mode === "login" ? "Welcome back" : "Join the live match"}
        </h2>
        <p className="mt-1 text-sm text-slate-400">Sign in to predict, chat, and ask the match.</p>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          {mode === "signup" && (
            <input
              required
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 outline-none focus:border-amber-300"
            />
          )}
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 outline-none focus:border-amber-300"
          />
          <input
            required
            minLength={6}
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 outline-none focus:border-amber-300"
          />
          {error && <p className="m-0 text-sm text-rose-300" role="alert">{error}</p>}
          <button disabled={busy} className="rounded-lg bg-amber-300 py-2.5 font-bold text-slate-950 disabled:opacity-50">
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
        <button
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError("");
          }}
          className="mt-4 w-full text-center text-xs text-slate-400 hover:text-cyan-300"
        >
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </button>
      </div>
    </div>
  );
}
