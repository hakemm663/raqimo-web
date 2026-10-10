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
    className="w-full h-12 rounded-2xl bg-white hover:bg-[#F3F5F7] text-[#1F1F1F] font-semibold text-sm transition-colors flex items-center justify-center gap-3 border border-black/10 disabled:opacity-60"
  >
    <img src="/google_icon.png" alt="" className="w-5 h-5 shrink-0" draggable={false} />
    <span>{label}</span>
  </button>
);
