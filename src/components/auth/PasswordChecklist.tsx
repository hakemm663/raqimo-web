import React from "react";
import { Check, X } from "lucide-react";
import { PASSWORD_RULES, evaluatePassword, passwordStrength } from "../../lib/passwordPolicy";

/** Live password-rule checklist + strength meter, mirroring Supabase's policy. */
export const PasswordChecklist: React.FC<{ password: string; isAr: boolean }> = ({
  password,
  isAr,
}) => {
  const results = evaluatePassword(password);
  const score = passwordStrength(password); // 0–4 (character variety)
  const lengthOk = results["len"];

  const bars = 4;
  const meterLabel = !password
    ? ""
    : score <= 1
    ? isAr ? "ضعيفة" : "Weak"
    : score === 2
    ? isAr ? "متوسطة" : "Fair"
    : score === 3
    ? isAr ? "جيدة" : "Good"
    : isAr ? "قوية" : "Strong";

  const meterColor =
    score <= 1 ? "bg-rose-500" : score === 2 ? "bg-amber-500" : score === 3 ? "bg-brand-teal" : "bg-emerald-500";

  return (
    <div className="mt-2 space-y-2">
      {/* Strength meter */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex gap-1">
          {Array.from({ length: bars }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                password && lengthOk && i < score ? meterColor : "bg-white/10"
              }`}
            />
          ))}
        </div>
        {meterLabel && (
          <span className="text-[10px] font-mono text-white/65 min-w-[42px] text-right rtl:text-left">
            {meterLabel}
          </span>
        )}
      </div>

      {/* Rule checklist */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
        {PASSWORD_RULES.map((rule) => {
          const ok = results[rule.id];
          // Before typing, rules are neutral; once typing starts, each rule is
          // green (met) or red (not met) and flips live as the user types.
          const state = !password ? "idle" : ok ? "ok" : "bad";
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-[10.5px] font-mono transition-colors ${
                state === "ok" ? "text-emerald-400" : state === "bad" ? "text-rose-400" : "text-white/60"
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  state === "ok" ? "bg-emerald-500/15" : state === "bad" ? "bg-rose-500/15" : "bg-white/5"
                }`}
              >
                {state === "ok" ? (
                  <Check className="w-2.5 h-2.5" />
                ) : state === "bad" ? (
                  <X className="w-2.5 h-2.5" />
                ) : (
                  <span className="w-1 h-1 rounded-full bg-white/40" />
                )}
              </span>
              <span>{isAr ? rule.labelAr : rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
