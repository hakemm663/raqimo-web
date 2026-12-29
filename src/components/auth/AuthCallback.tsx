import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { navigate } from "../../lib/navigation";
import { RaqimoLogo } from "../RaqimoLogo";
import { useApp } from "../../context/AppContext";
import { authMessage, type AuthFailure } from "../../lib/authMessages";

/**
 * /auth/callback — completes an OAuth (Google) or email-link sign-in.
 *
 * With `detectSessionInUrl: true` the Supabase client parses tokens from the URL
 * automatically on load; for the PKCE flow we also call exchangeCodeForSession
 * as a fallback. Any provider error (?error / error_description in the query or
 * hash fragment) is surfaced clearly instead of silently dropping the user.
 */
export const AuthCallback: React.FC = () => {
  const { language } = useApp();
  const isAr = language === "ar";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // A recovery link (Supabase's default "reset password" email sends a link,
    // not an OTP code) establishes a short-lived recovery session and fires
    // PASSWORD_RECOVERY. Route the user to the "set new password" step instead
    // of the dashboard.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && !cancelled) {
        navigate("/auth?recovery=1", true);
      }
    });

    const say = (e?: AuthFailure | null) => authMessage(e, isAr, ["We could not finish signing you in. Please try again.", "تعذّر إكمال تسجيل الدخول. حاول مرة أخرى."]);

    const readError = (): AuthFailure | null => {
      const q = new URLSearchParams(window.location.search);
      const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const desc =
        q.get("error_description") || h.get("error_description") || q.get("error") || h.get("error");
      return desc ? { code: q.get("error_code") || h.get("error_code") || q.get("error") || h.get("error") || undefined, message: desc.replace(/\+/g, " ") } : null;
    };

    const complete = async () => {
      const providerError = readError();
      if (providerError) {
        if (!cancelled) setError(say(providerError));
        return;
      }

      // Did this page load actually carry an auth return? A bare /auth/callback
      // (back button, bookmark, refresh after the URL was cleaned) has nothing
      // to complete — send it to sign-in instead of showing an error.
      const hadAuthParams =
        /(?:access_token|refresh_token|type=recovery)/.test(window.location.hash) ||
        /[?&]code=/.test(window.location.search);

      // initialize() resolves once detectSessionInUrl has processed the URL and
      // returns the real reason if that failed (expired link, reused code…).
      const { error: initErr } = await supabase.auth.initialize();
      const { data: existing } = await supabase.auth.getSession();
      if (existing.session) {
        finish();
        return;
      }

      // PKCE fallback: exchange the ?code=… for a session.
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const { data: ex, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (ex?.session) { finish(); return; }
        if (!cancelled) setError(say(exErr || initErr));
        return;
      }

      if (!hadAuthParams && !initErr) {
        if (!cancelled) navigate("/auth", true);
        return;
      }

      if (initErr) {
        if (!cancelled) setError(say(initErr));
        return;
      }

      // Session saving can trail initialize() slightly on slow devices — wait
      // for SIGNED_IN (up to 8s) before declaring failure.
      const deadline = Date.now() + 8000;
      while (!cancelled && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 400));
        const { data } = await supabase.auth.getSession();
        if (data.session) { finish(); return; }
      }
      if (!cancelled) setError(say());
    };

    const finish = () => {
      if (cancelled) return;
      // Recovery link (implicit flow) exposes type=recovery in the URL hash.
      const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      if (h.get("type") === "recovery" || h.get("type") === "invite") {
        // An employee invite link: the new member sets their own password first.
        navigate("/auth?recovery=1", true);
        return;
      }
      // Strip the callback URL from history and land on the dashboard.
      navigate("/app", true);
    };

    complete();
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, [isAr]);

  return (
    <div className="min-h-screen rq-canvas rq-auth flex items-center justify-center text-white font-sans p-4">
      <div className="w-full max-w-sm text-center space-y-5">
        <RaqimoLogo className="w-12 h-12 mx-auto" />
        {error ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-start gap-2 text-left rtl:text-right">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => navigate("/auth", true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-brand hover:bg-brand-hover text-white text-xs font-bold font-mono"
            >
              <span>{isAr ? "العودة لتسجيل الدخول" : "Back to sign in"}</span>
              <ArrowRight className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} />
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-white/65 font-mono">
              {isAr ? "جارٍ إكمال تسجيل الدخول..." : "Completing sign-in..."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
