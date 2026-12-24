"use client";

import { useEffect, useState } from "react";

export default function AuthGuard({ children }) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // The match centre is intentionally readable without an account. Actions
    // that need identity open the inline auth modal instead.
    setChecking(false);
  }, []);

  if (!checking) return children;

  return (
    <main>
      <p>Checking authentication…</p>
    </main>
  );
}
