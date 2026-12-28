"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { exchangeDerivOAuthCode } from "@/services/derivOAuth";
import { useConsoleStore } from "@/stores/consoleStore";

function DerivCallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const addEntry = useConsoleStore((s) => s.addEntry);

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying Deriv OAuth PKCE authorization...");

  useEffect(() => {
    const code = params.get("code");
    const state = params.get("state");
    const errorDesc = params.get("error_description") || params.get("error");

    if (errorDesc) {
      setStatus("error");
      setMessage(`Deriv authorization failed: ${errorDesc}`);
      return;
    }

    if (!code || !state) {
      setStatus("error");
      setMessage("Missing OAuth authorization code or state parameter.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const user = await exchangeDerivOAuthCode(code, state);
        if (cancelled) return;
        addEntry({
          level: "success",
          category: "system",
          message: `Connected Deriv account ${user.active_account?.login_id ?? user.deriv_user_id}`,
        });
        setStatus("success");
        setMessage("Deriv account connected! Redirecting to Trade Insight workspace...");
        setTimeout(() => router.replace("/"), 900);
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "OAuth exchange failed.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params, router, addEntry]);

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div
        className="w-full max-w-md rounded-2xl border p-7 text-center"
        style={{
          backgroundColor: "var(--ti-bg-surface)",
          borderColor: "var(--ti-border-strong)",
        }}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
          {status === "loading" && <Loader2 className="h-6 w-6 animate-spin" />}
          {status === "success" && <CheckCircle2 className="h-6 w-6 text-emerald-500" />}
          {status === "error" && <AlertTriangle className="h-6 w-6 text-rose-500" />}
        </div>

        <h1 className="mt-4 text-lg font-extrabold">
          {status === "loading"
            ? "Connecting Deriv Account"
            : status === "success"
            ? "Authorization Complete"
            : "Authorization Issue"}
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-[var(--ti-text-secondary)]">
          {message}
        </p>

        {status === "error" && (
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Return to Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DerivCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-xs text-[var(--ti-text-secondary)]">
          Completing Deriv OAuth...
        </div>
      }
    >
      <DerivCallbackInner />
    </Suspense>
  );
}
