/**
 * Password policy — mirrors the Supabase Auth project setting
 * (minimum length 8 + requires lower, upper, digit and symbol). Keep this in
 * sync with the dashboard's Auth → Policies configuration so the live rules the
 * user sees match what Supabase will actually enforce on signUp/updateUser.
 */

export interface PasswordRule {
  id: string;
  /** English label. */
  label: string;
  /** Arabic label. */
  labelAr: string;
  test: (pw: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "len", label: "At least 8 characters", labelAr: "٨ أحرف على الأقل", test: (pw) => pw.length >= 8 },
  { id: "lower", label: "A lowercase letter", labelAr: "حرف صغير (a-z)", test: (pw) => /[a-z]/.test(pw) },
  { id: "upper", label: "An uppercase letter", labelAr: "حرف كبير (A-Z)", test: (pw) => /[A-Z]/.test(pw) },
  { id: "digit", label: "A number", labelAr: "رقم (0-9)", test: (pw) => /\d/.test(pw) },
  {
    id: "symbol",
    label: "A symbol (!?@#…)",
    labelAr: "رمز (!?@#…)",
    test: (pw) => /[^A-Za-z0-9]/.test(pw),
  },
];

/** Which rules the given password satisfies. */
export function evaluatePassword(pw: string): Record<string, boolean> {
  return PASSWORD_RULES.reduce<Record<string, boolean>>((acc, r) => {
    acc[r.id] = r.test(pw);
    return acc;
  }, {});
}

/** True only when every rule passes — the same bar Supabase enforces. */
export function isPasswordValid(pw: string): boolean {
  return PASSWORD_RULES.every((r) => r.test(pw));
}

/** 0–4 strength score for the meter (length rule doesn't count toward strength). */
export function passwordStrength(pw: string): number {
  if (!pw) return 0;
  return ["lower", "upper", "digit", "symbol"].filter(
    (id) => PASSWORD_RULES.find((r) => r.id === id)!.test(pw)
  ).length;
}
