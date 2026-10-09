import React, { useState } from "react";
import { useApp } from "../context/AppContext";
import { NotificationBell } from "./NotificationBell";
import {
  Bell,
  Sparkles,
  Globe,
  CheckCircle2,
  Smartphone,
  Menu,
  CreditCard,
  Zap,
  LogOut,
  User,
  ShieldCheck,
  Sun,
  Moon,
} from "lucide-react";
import { formatCurrency } from "../utils/formatters";
import { homeNetCash } from "./lib/homeMetrics";

export const Header: React.FC<{
  onOpenFlutterArch?: () => void;
  onOpenLanding?: () => void;
  onToggleMobileMenu?: () => void;
}> = ({ onOpenFlutterArch, onOpenLanding, onToggleMobileMenu }) => {
  const {
    language,
    setLanguage,
    isDark,
    setIsDark,
    business,
    setActiveTab,
    home,
    isDataLoading,
    dataError,
    setIsSubscriptionModalOpen,
    user,
  } = useApp();

  const isAr = language === "ar";
  const accountName = user?.email ? user.email.split("@")[0] : "";
  const ownerDisplay = (isAr ? business.ownerNameAr || business.ownerName : business.ownerName) || accountName || (isAr ? "بك" : "there");
  const businessDisplay = business.businessName || (isAr ? "مؤسستك" : "Your business");
  const avatarInitial = (business.ownerName || accountName || "R").charAt(0).toUpperCase();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  return (
    <header className="h-20 border-b border-line flex items-center justify-between px-4 sm:px-6 lg:px-8 bg-canvas/80 backdrop-blur-xl sticky top-0 z-30 transition-colors">
      {/* Left: Mobile Menu Button + User Welcome */}
      <div className="flex items-center gap-3">
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/80 border border-line flex items-center justify-center transition-colors"
            title={isAr ? "القائمة" : "Open menu"}
            aria-label={isAr ? "فتح القائمة" : "Open menu"}
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div className="relative shrink-0 hidden sm:block">
          <button
            onClick={() => setActiveTab("settings")}
            className="w-10 h-10 rounded-full bg-brand-gradient ring-1 ring-white/10 hover:ring-white/30 flex items-center justify-center text-white text-sm font-bold transition-shadow"
            title={isAr ? "الملف التعريفي والإعدادات" : "Profile & Settings"}
          >
            {avatarInitial}
          </button>
          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-canvas rounded-full" />
        </div>

        <div>
          <h2 className="text-base lg:text-lg font-normal text-white/75">
            {isAr ? "أهلاً، " : "Hello, "}
            <span className="font-semibold text-white">
              {ownerDisplay}
            </span>
          </h2>
          <p className="text-xs text-white/55 flex items-center gap-1.5 mt-0.5">
            <span className="truncate max-w-[120px] sm:max-w-[200px]">
              {businessDisplay}
            </span>
            <span>•</span>
            {dataError ? (
              <span className="text-amber-400 font-medium shrink-0">{isAr ? "غير متصل" : "Offline"}</span>
            ) : isDataLoading ? (
              <span className="text-white/65 font-medium shrink-0">{isAr ? "جارٍ المزامنة…" : "Syncing…"}</span>
            ) : (
              <span className="text-brand-teal font-medium flex items-center gap-0.5 shrink-0">
                <CheckCircle2 className="w-3 h-3 inline" aria-hidden="true" />
                {isAr ? "متزامن" : "Synced"}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Right: Net Cash Flow & Controls */}
      <div className="flex items-center gap-2 sm:gap-3 lg:gap-5">
        {/* Net cash this month (money received − money spent), from the server.
            Hidden entirely when the backend has no figure — never "+undefined". */}
        {home && homeNetCash(home) !== null && (
          <div className="text-right rtl:text-left hidden md:block">
            <p className="text-xs text-white/55">
              {isAr ? "صافي النقد هذا الشهر" : "Net cash this month"}
            </p>
            <p className={`text-base lg:text-lg font-bold tabular-nums ${homeNetCash(home)! >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {homeNetCash(home)! > 0 ? "+" : ""}{formatCurrency(homeNetCash(home)!, home.currency_code, isAr)}
            </p>
          </div>
        )}

        {/* Theme Toggle (light / dark) */}
        <button
          onClick={() => setIsDark(!isDark)}
          className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-line text-white/80 flex items-center justify-center transition-colors"
          title={isDark ? (isAr ? "الوضع الفاتح" : "Switch to light") : (isAr ? "الوضع الداكن" : "Switch to dark")}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-brand" />}
        </button>

        {/* Language Switcher */}
        <button
          onClick={() => setLanguage(language === "en" ? "ar" : "en")}
          className="h-10 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-line text-white/80 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title={language === "en" ? "التبديل إلى العربية" : "Switch to English"}
          aria-label={language === "en" ? "التبديل إلى العربية" : "Switch to English"}
        >
          <Globe className="w-3.5 h-3.5 text-white/60" />
          <span>{language === "en" ? "العربية" : "EN"}</span>
        </button>

        {/* Paymob Upgrade Button */}
        <button
          onClick={() => setIsSubscriptionModalOpen(true)}
          className="h-10 px-3.5 rounded-xl bg-brand-blue/10 hover:bg-brand-blue/20 border border-brand-blue/30 text-brand-blue text-xs font-semibold transition-colors hidden sm:flex items-center gap-1.5"
          title={isAr ? "إدارة الاشتراك" : "Manage subscription"}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>{isAr ? "الخطط" : "Plans"}</span>
        </button>

        {/* iOS & Android Mobile Apps Trigger */}
        {onOpenFlutterArch && (
          <button
            onClick={onOpenFlutterArch}
            className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-line flex items-center justify-center text-white/80 transition-colors"
            title={isAr ? "تطبيق iOS و Android" : "iOS & Android Mobile Apps"}
          >
            <Smartphone className="w-4 h-4" />
          </button>
        )}

        {/* Live notifications bell + panel */}
        <NotificationBell />
      </div>
    </header>
  );
};
