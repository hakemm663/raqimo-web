import React from "react";
import { ConfirmDialog } from "./ConfirmDialog";

/** The one question before leaving, for every Sign out button. */
export const SignOutDialog: React.FC<{ open: boolean; isAr: boolean; onStay: () => void; onLeave: () => void }> = ({ open, isAr, onStay, onLeave }) => (
  <ConfirmDialog open={open} brandCancel title={isAr ? "تسجيل الخروج من رقيمو؟" : "Sign out of Raqimo?"}
    description={isAr ? "بياناتك محفوظة في حسابك. يمكنك تسجيل الدخول مرة أخرى في أي وقت." : "Your data stays safe in your account. You can sign back in any time."}
    confirmLabel={isAr ? "تسجيل الخروج" : "Sign out"} cancelLabel={isAr ? "إلغاء" : "Cancel"} onCancel={onStay} onConfirm={onLeave} />
);
