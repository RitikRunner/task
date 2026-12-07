"use client";

import { useEffect, useState } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { NotesWorkspace } from "@/components/NotesWorkspace";
import { api, getStoredToken, setStoredToken } from "@/lib/api";
import type { User } from "@/lib/types";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    api
      .me()
      .then((profile) => setUser(profile))
      .catch(() => setStoredToken(null))
      .finally(() => setCheckingSession(false));
  }, []);

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Restoring session...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return <NotesWorkspace user={user} onLogout={handleLogout} />;
}
