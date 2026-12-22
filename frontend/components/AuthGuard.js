"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const publicPaths = ["/login", "/signup"];

export default function AuthGuard({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const isPublicPath = publicPaths.includes(pathname);

  useEffect(() => {
    if (isPublicPath) {
      setChecking(false);
      return;
    }

    const token = window.localStorage.getItem("krikbuzz_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    setChecking(false);
  }, [isPublicPath, router]);

  if (isPublicPath || !checking) return children;

  return (
    <main>
      <p>Checking authentication…</p>
    </main>
  );
}
