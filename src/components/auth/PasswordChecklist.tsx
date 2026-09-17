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
          <span className="text-[10px] font-mono text-white/50 min-w-[42px] text-right rtl:text-left">
            {meterLabel}
          </span>
        )}
      </div>

      {/* Rule checklist */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
        {PASSWORD_RULES.map((rule) => {
          const ok = results[rule.id];
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-[10.5px] font-mono transition-colors ${
                ok ? "text-emerald-400" : "text-white/40"
              }`}
            >
              {ok ? (
                <Check className="w-3 h-3 shrink-0" />
              ) : (
                <X className="w-3 h-3 shrink-0 opacity-60" />
              )}
              <span>{isAr ? rule.labelAr : rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
