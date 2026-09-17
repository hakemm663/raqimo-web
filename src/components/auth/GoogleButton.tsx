import React from "react";

/** "Continue with Google" button using the brand Google mark from /public. */
export const GoogleButton: React.FC<{
  onClick: () => void;
  label: string;
  disabled?: boolean;
}> = ({ onClick, label, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="w-full py-3 rounded-2xl bg-white hover:bg-white/90 text-[#1F1F1F] font-bold text-xs transition-all flex items-center justify-center gap-2.5 border border-black/5 disabled:opacity-60"
  >
    <img src="/google_icon.png" alt="" className="w-4 h-4 shrink-0" draggable={false} />
    <span>{label}</span>
  </button>
);
