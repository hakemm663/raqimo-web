import React, { useState, useRef } from "react";
import { useApp } from "../../context/AppContext";
import { CurrencyCode } from "../../types";
import { ConfirmDialog } from "../ConfirmDialog";
import { invalidateAccess } from "../../os/v2/shared";
import {
  Building2,
  Save,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Zap,
  DollarSign,
  User,
  Trash2,
  AlertTriangle,
  X,
  ShieldCheck,
  Link2,
  Unlink,
  Image as ImageIcon,
  UploadCloud,
} from "lucide-react";

export const SettingsTab: React.FC = () => {
  const {
    language,
    business,
    user,
    signOut,
    deleteAccount,
    googleAuthEnabled,
    isGoogleLinked,
    linkGoogle,
    unlinkGoogle,
    updateBusinessProfile,
    uploadBusinessLogo,
    removeBusinessLogo,
    isSupabaseOnline,
    currency,
  } = useApp();

  const isAr = language === "ar";
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  // Business logo upload.
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoBusy(true);
    setLogoError(null);
    const res = await uploadBusinessLogo(file);
    if (!res.success) setLogoError(res.error || (isAr ? "تعذّر رفع الشعار." : "Couldn't upload the logo."));
    setLogoBusy(false);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const handleLogoRemove = async () => {
    setLogoBusy(true);
    setLogoError(null);
    const res = await removeBusinessLogo();
    if (!res.success) setLogoError(res.error || (isAr ? "تعذّر حذف الشعار." : "Couldn't remove the logo."));
    setLogoBusy(false);
  };

  // Account deletion (irreversible) — gated behind a confirm dialog.
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Google sign-in linking.
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const handleLinkGoogle = async () => {
    setGoogleBusy(true);
    setGoogleError(null);
    const { error } = isGoogleLinked ? await unlinkGoogle() : await linkGoogle();
    if (error) {
      setGoogleError(
        (typeof error === "string" ? error : error?.message) ||
          (isAr ? "تعذّر تحديث ربط Google." : "Couldn't update Google linking.")
      );
      setGoogleBusy(false);
    }
    // On link, the browser redirects to Google; on unlink, the context refreshes
    // the user and this card re-renders.
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    const res = await deleteAccount();
    if (!res.success) {
      setDeleteError(res.error || (isAr ? "تعذّر حذف الحساب." : "Couldn't delete your account."));
      setIsDeleting(false);
      return;
    }
    // On success the context signs out and returns to the landing page; this
    // component unmounts, so no further state updates are needed.
  };

  const [form, setForm] = useState({
    businessName: business.businessName || "",
    businessNameAr: business.businessNameAr || "",
    ownerName: business.ownerName || "",
    ownerNameAr: business.ownerNameAr || "",
    taxNumber: business.taxNumber || "",
    commercialRegister: business.commercialRegister || "",
    phone: business.phone || "",
    address: business.address || "",
    receiptFooter: business.receiptFooter || "",
    defaultCurrency: (business.defaultCurrency || currency || "EGP") as CurrencyCode,
    defaultVatRate: business.defaultVatRate ?? 14,
    bankName: business.bankDetails?.bankName || "",
    accountNumber: business.bankDetails?.accountNumber || "",
    iban: business.bankDetails?.iban || "",
    instaPayHandle: business.bankDetails?.instaPayHandle || "",
    vodafoneCashNumber: business.bankDetails?.vodafoneCashNumber || "",
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    try {
      const res = await updateBusinessProfile({
        businessName: form.businessName,
        businessNameAr: form.businessNameAr,
        ownerName: form.ownerName,
        ownerNameAr: form.ownerNameAr,
        taxNumber: form.taxNumber,
        commercialRegister: form.commercialRegister,
        phone: form.phone,
        address: form.address,
        receiptFooter: form.receiptFooter.trim(),
        defaultCurrency: form.defaultCurrency,
        defaultVatRate: Number(form.defaultVatRate),
        bankDetails: {
          bankName: form.bankName,
          accountNumber: form.accountNumber,
          iban: form.iban,
          instaPayHandle: form.instaPayHandle,
          vodafoneCashNumber: form.vodafoneCashNumber,
        },
      });

      if (!res.success) {
        const msg = typeof res.error === "string" ? res.error : res.error?.message;
        setErrorMessage(msg || (isAr ? "تعذّر حفظ الملف التعريفي." : "Failed to save profile."));
      } else {
        invalidateAccess(); // the till reads the receipt footer from the workspace context
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 4000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Unexpected error saving profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-2xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono">
              {isAr ? "إعدادات المنشأة والحساب" : "BUSINESS & ACCOUNT SETTINGS"}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] text-white/60 font-mono">
              {isSupabaseOnline ? (isAr ? "محفوظ في السحابة" : "Saved to cloud") : (isAr ? "غير متصل" : "Offline")}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
            {isAr ? "الملف التعريفي وبيانات السداد" : "Business Profile & Payment Details"}
          </h2>
          <p className="text-xs text-white/65 mt-1 max-w-xl">
            {isAr
              ? "بيانات الدفع المحددة هنا (إنستاباي، المحافظ الإلكترونية، الحساب البنكي) ستظهر مباشرة على فواتيرك ورسائل التذكير."
              : "Payment details saved here (InstaPay handle, mobile wallet, bank account) appear on your invoices and invoice links so customers know how to pay you."}
          </p>
        </div>

        <button
          onClick={() => setConfirmSignOut(true)}
          className="self-start sm:self-auto flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-bold font-mono transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{isAr ? "تسجيل الخروج" : "Sign Out"}</span>
        </button>
      </div>

      <ConfirmDialog
        isOpen={confirmSignOut}
        title={isAr ? "تسجيل الخروج؟" : "Sign out?"}
        message={isAr ? "ستحتاج إلى تسجيل الدخول مرة أخرى للوصول إلى عملك." : "You'll need to sign in again to get back to your work."}
        confirmLabel={isAr ? "تسجيل الخروج" : "Sign out"}
        cancelLabel={isAr ? "إلغاء" : "Cancel"}
        onConfirm={() => { setConfirmSignOut(false); signOut(); }}
        onCancel={() => setConfirmSignOut(false)}
      />

      {/* Business logo */}
      <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5">
        <div className="flex items-center gap-2 mb-4">
          <ImageIcon className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white font-mono">
            {isAr ? "شعار المنشأة" : "Business logo"}
          </h3>
        </div>
        <div className="flex items-center gap-5 flex-wrap">
          <div className="w-20 h-20 rounded-2xl bg-[#141414] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
            {business.logoUrl ? (
              <img src={business.logoUrl} alt={isAr ? "شعار المنشأة" : "Business logo"} className="w-full h-full object-contain" />
            ) : (
              <ImageIcon className="w-7 h-7 text-white/60" />
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => logoInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold transition-all disabled:opacity-50"
              >
                <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
                <span>{logoBusy ? (isAr ? "جارٍ الرفع…" : "Uploading…") : business.logoUrl ? (isAr ? "تغيير الشعار" : "Change logo") : (isAr ? "رفع شعار" : "Upload logo")}</span>
              </button>
              {business.logoUrl && (
                <button
                  type="button"
                  disabled={logoBusy}
                  onClick={handleLogoRemove}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-bold transition-all disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? "إزالة" : "Remove"}</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-white/60 font-sans max-w-xs">
              {isAr ? "PNG أو JPG أو SVG، بحد أقصى 5 ميجابايت. يظهر على فواتيرك." : "PNG, JPG, WEBP or SVG, up to 5MB. Appears on your invoices."}
            </p>
            {logoError && (
              <p className="text-[11px] text-rose-400 font-sans flex items-center gap-1.5">
                <AlertCircle className="w-3 h-3 shrink-0" /> {logoError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Status Notifications */}
      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center gap-3 text-xs font-bold font-mono animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? "تم حفظ بيانات منشأتك وطرق التحصيل بنجاح."
              : "Your business profile and payment details were saved."}
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center gap-3 text-xs font-bold font-mono">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: Business Identity */}
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/5">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white font-mono">
              {isAr ? "بيانات المنشأة والنشاط" : "Business Identity & Tax Registration"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "اسم النشاط التجاري (إنجليزي)" : "Business Name (English)"}
              </label>
              <input
                type="text"
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                required
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. Acme Creative Agency"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "اسم النشاط التجاري (عربي)" : "Business Name (Arabic)"}
              </label>
              <input
                type="text"
                value={form.businessNameAr}
                onChange={(e) => setForm({ ...form, businessNameAr: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="مثال: وكالة الإبداع الرقمي"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "اسم المالك / المسؤول (إنجليزي)" : "Owner Name (English)"}
              </label>
              <input
                type="text"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                required
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. Karim Fouad"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "اسم المالك / المسؤول (عربي)" : "Owner Name (Arabic)"}
              </label>
              <input
                type="text"
                value={form.ownerNameAr}
                onChange={(e) => setForm({ ...form, ownerNameAr: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="مثال: كريم فؤاد"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "الرقم الضريبي (اختياري)" : "Tax registration number (optional)"}
              </label>
              <input
                type="text"
                value={form.taxNumber}
                onChange={(e) => setForm({ ...form, taxNumber: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. EG-394827104"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "رقم السجل التجاري" : "Commercial Register (CR)"}
              </label>
              <input
                type="text"
                value={form.commercialRegister}
                onChange={(e) => setForm({ ...form, commercialRegister: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. CR-849204"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="receipt-footer" className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "سطر أسفل الإيصال (اختياري)" : "Receipt footer (optional)"}
              </label>
              <textarea
                id="receipt-footer"
                rows={2}
                maxLength={300}
                value={form.receiptFooter}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors resize-y"
                placeholder={isAr ? "مثال: الاستبدال أو الاسترجاع خلال 14 يومًا مع الإيصال." : "e.g. Exchanges and returns within 14 days with this receipt."}
              />
              <p className="text-[11px] text-white/50 mt-1.5">
                {isAr ? "يُطبع أسفل إيصالات البيع والمرتجع في الكاشير." : "Printed at the bottom of till sales and return receipts."} · {form.receiptFooter.length}/300
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 2: Instant Payment & Settlement Information */}
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-emerald-500/20 shadow-xl space-y-4 relative overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <div className="flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white font-mono">
                {isAr ? "طرق الدفع لعملائك (إنستاباي والمحافظ)" : "How customers can pay you (InstaPay & wallets)"}
              </h3>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              {isAr ? "تظهر على الفواتير" : "Auto-invoiced"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-medium text-emerald-400 block mb-1.5 font-mono">
                {isAr ? "معرف إنستاباي (InstaPay Handle / IPA)" : "InstaPay Handle (IPA)"}
              </label>
              <input
                type="text"
                value={form.instaPayHandle}
                onChange={(e) => setForm({ ...form, instaPayHandle: e.target.value })}
                className="w-full bg-[#050505] border border-emerald-500/30 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="yourbusiness@instapay"
              />
              <span className="text-[10px] text-white/60 mt-1 block">
                {isAr ? "يظهر على رابط الفاتورة ليتمكن عميلك من نسخه في تطبيق إنستاباي" : "Shown on your invoice link so customers can copy it into their InstaPay app"}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "رقم محفظة فودافون كاش / أورانج / إتصالات" : "Vodafone Cash / Mobile Wallet"}
              </label>
              <input
                type="text"
                value={form.vodafoneCashNumber}
                onChange={(e) => setForm({ ...form, vodafoneCashNumber: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="+20 100 293 8471"
              />
              <span className="text-[10px] text-white/60 mt-1 block">
                {isAr ? "رقم المحفظة الإلكترونية لاستلام التحويلات" : "E-wallet mobile number for cash transfers"}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "اسم البنك" : "Bank Name"}
              </label>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. Commercial International Bank (CIB)"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "رقم الحساب البنكي" : "Bank Account Number"}
              </label>
              <input
                type="text"
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="1000 4829 3847"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "رقم الآيبان (IBAN)" : "International Bank Account Number (IBAN)"}
              </label>
              <input
                type="text"
                value={form.iban}
                onChange={(e) => setForm({ ...form, iban: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="EG38 0010 0004 8293 8472 9104 29"
              />
            </div>
          </div>
        </div>

        {/* SECTION 3: Financial Defaults & Currency */}
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/5">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white font-mono">
              {isAr ? "العملة الافتراضية والضرائب" : "Currency & Tax Preferences"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "العملة الافتراضية للفواتير" : "Default Billing Currency"}
              </label>
              <select
                value={form.defaultCurrency}
                onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value as CurrencyCode })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="EGP">EGP (ج.م - الجنيه المصري)</option>
                <option value="SAR">SAR (ر.س - الريال السعودي)</option>
                <option value="USD">USD ($ - US Dollar)</option>
                <option value="AED">AED (د.إ - الدرهم الإماراتي)</option>
                <option value="EUR">EUR (€ - Euro)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "نسبة ضريبة القيمة المضافة الافتراضية (%)" : "Default VAT Rate (%)"}
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.defaultVatRate}
                onChange={(e) => setForm({ ...form, defaultVatRate: Number(e.target.value) })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 transition-colors"
              />
              <span className="text-[10px] text-white/60 mt-1 block">
                {isAr ? "14% هي النسبة المعتمدة لمصلحة الضرائب المصرية" : "Standard Egyptian VAT rate is 14%"}
              </span>
            </div>
          </div>
        </div>

        {/* SECTION 4: Contact & Account Info (Read-only Auth) */}
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/5">
            <User className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white font-mono">
              {isAr ? "معلومات الحساب والتواصل" : "Account Authentication & Contact"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "بريد الحساب (للعرض فقط)" : "Account Email (read-only)"}
              </label>
              <input
                type="text"
                value={user?.email || ""}
                disabled
                className="w-full bg-[#050505]/60 border border-white/5 rounded-2xl px-3.5 py-2.5 text-xs text-white/60 font-mono cursor-not-allowed"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "رقم هاتف التواصل والواتساب" : "Contact Phone / WhatsApp"}
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white font-mono placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="+20 100 000 0000"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-medium text-white/65 block mb-1.5 font-mono">
                {isAr ? "العنوان التجاري" : "Business Address"}
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full bg-[#050505] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-emerald-500 transition-colors"
                placeholder="e.g. 15 El-Tahrir St, Dokki, Giza, Egypt"
              />
            </div>
          </div>
        </div>

        {/* Submit Save Button */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all font-mono"
          >
            {isSaving ? (
              <>
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>{isAr ? "جارٍ الحفظ..." : "Saving..."}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isAr ? "حفظ التغييرات الآن" : "Save Profile & Payment Details"}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* SECTION 5: Sign-in methods — link/unlink Google (only when the
          Google provider is actually enabled on the project) */}
      {googleAuthEnabled && (
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-white/5 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/5">
            <ShieldCheck className="w-4 h-4 text-brand-teal" />
            <h3 className="text-sm font-bold text-white font-mono">
              {isAr ? "طرق تسجيل الدخول" : "Sign-in Methods"}
            </h3>
          </div>

          {googleError && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{googleError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#050505] border border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/google_icon.png" alt="" className="w-6 h-6 shrink-0" draggable={false} />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">Google</p>
                <p className="text-[11px] text-white/65 truncate">
                  {isGoogleLinked
                    ? isAr ? "مربوط — يمكنك الدخول عبر Google" : "Connected — you can sign in with Google"
                    : isAr ? "غير مربوط" : "Not connected"}
                </p>
              </div>
            </div>
            {isGoogleLinked ? (
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isAr ? "مربوط" : "Linked"}
                </span>
                <button
                  onClick={handleLinkGoogle}
                  disabled={googleBusy}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 border border-white/10 text-[11px] font-bold font-mono transition-all disabled:opacity-60"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>{isAr ? "إلغاء الربط" : "Unlink"}</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleLinkGoogle}
                disabled={googleBusy}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-[11px] font-bold font-mono transition-all disabled:opacity-60 shrink-0"
              >
                {googleBusy ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>{isAr ? "ربط Google" : "Connect Google"}</span>
              </button>
            )}
          </div>
          <p className="text-[10px] text-white/60 leading-relaxed">
            {isAr
              ? "بعد الربط، يمكنك تسجيل الدخول بضغطة واحدة عبر Google بالإضافة إلى بريدك وكلمة المرور."
              : "Once connected, you can sign in with one tap via Google in addition to your email & password."}
          </p>
        </div>
      )}

      {/* SECTION 6: Danger Zone — permanent account deletion */}
      {(
        <div className="p-6 rounded-3xl bg-[#0F0F0F] border border-rose-500/20 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/5">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-white font-mono">
              {isAr ? "منطقة الخطر" : "Danger Zone"}
            </h3>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs font-bold text-white/80">
                {isAr ? "حذف الحساب نهائيًا" : "Delete your account"}
              </p>
              <p className="text-[11px] text-white/65 mt-1 leading-relaxed">
                {isAr
                  ? "سيتم حذف حسابك وكل المنشآت التي تملكها (الفواتير، العملاء، المصروفات، المدفوعات) نهائيًا. لا يمكن التراجع عن هذا الإجراء."
                  : "This permanently deletes your account and every business you own — invoices, customers, expenses and payments. This cannot be undone."}
              </p>
            </div>
            <button
              onClick={() => { setShowDeleteConfirm(true); setDeleteError(null); }}
              className="self-start shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold font-mono transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? "حذف الحساب" : "Delete Account"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirmation dialog — the second "are you sure?" ask */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md bg-[#0D0D0D] rounded-3xl p-6 sm:p-7 shadow-2xl border border-rose-500/30 text-white relative">
            <button
              onClick={() => !isDeleting && setShowDeleteConfirm(false)}
              className="absolute top-4 right-4 rtl:right-auto rtl:left-4 p-2 rounded-full text-white/60 hover:text-white hover:bg-white/5 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 mb-5">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/15 flex items-center justify-center">
                <AlertTriangle className="w-7 h-7 text-rose-400" />
              </div>
              <h3 className="text-lg font-black text-white">
                {isAr ? "هل أنت متأكد من حذف هذا الحساب؟" : "Are you sure you want to delete this account?"}
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                {isAr
                  ? "هذا الإجراء نهائي ولا يمكن التراجع عنه. سيتم حذف حسابك وكل منشآتك وبياناتك (الفواتير، العملاء، المصروفات، المدفوعات) بشكل دائم."
                  : "This is permanent and cannot be undone. Your account and every business you own — invoices, customers, expenses and payments — will be deleted for good."}
              </p>
            </div>

            {deleteError && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 text-xs font-bold font-mono transition-all disabled:opacity-60"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold font-mono transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{isAr ? "جارٍ الحذف..." : "Deleting..."}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>{isAr ? "حذف الحساب نهائيًا" : "Delete account"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
