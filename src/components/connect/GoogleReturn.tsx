/** /connect/google — Google's way back after the person said yes (or no). The server finishes it and fills the sheet. */
import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { useApp } from "../../context/AppContext";
import { navigate } from "../../lib/navigation";
import { connectApi, sayError } from "../../os/connect/connectApi";
import { BrandTile } from "../BrandIcon";
import { ConnectShell } from "./ConnectShell";

export const GoogleReturn: React.FC = () => {
  const { language } = useApp();
  const isAr = language === "ar";
  const t = (en: string, ar: string) => (isAr ? ar : en);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; // the code works once
    ran.current = true;
    const q = new URLSearchParams(window.location.search);
    window.history.replaceState({}, "", "/connect/google"); // the code does not stay in the address or history
    const code = q.get("code"), state = q.get("state");
    if (!code || !state) { setError(q.get("error") === "access_denied" ? t("You said no to Google, so nothing was connected.", "رفضت طلب Google، فلم يتم ربط شيء.") : t("Google sent an incomplete answer. Connect again.", "وصل رد ناقص من Google. اربط مرة أخرى.")); return; }
    connectApi.finishGoogle(code, state, language).then((r) => { setSheet(typeof r.url === "string" && /^https:\/\/docs\.google\.com\//.test(r.url) ? r.url : null); setDone(true); }, (e) => setError(sayError(e, isAr)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const back = <Button variant={done && sheet ? "outline" : "brand"} className="min-h-11 w-full" onClick={() => navigate("/app/conn-integrations", true)}>{t("Back to Integrations", "العودة إلى التكاملات")}</Button>;
  return (
    <ConnectShell icon={<BrandTile id="google_sheets" className="size-14 [&_svg]:size-7" />}>
      <div className="space-y-4 text-center" role={error ? "alert" : "status"}>
        {error ? <><h1 className="text-xl font-bold">{t("Google Sheets is not connected", "لم يتم ربط Google Sheets")}</h1><p className="text-sm text-muted-foreground">{error}</p>{back}</>
          : done ? <><h1 className="text-xl font-bold">{t("Your sheet is ready", "ملفك جاهز")}</h1><p className="text-sm text-muted-foreground">{t("It is in your Google Drive. Press Update now in Integrations whenever you want fresh numbers.", "ستجده في Google Drive. اضغط «حدّث الآن» في التكاملات عندما تريد أرقامًا جديدة.")}</p>
            {sheet && <Button variant="brand" className="min-h-11 w-full" nativeButton={false} render={<a href={sheet} target="_blank" rel="noreferrer" />}>{t("Open the sheet", "افتح الملف")}<ExternalLink data-icon="inline-end" /></Button>}{back}</>
            : <><Loader2 className="mx-auto size-6 animate-spin" aria-hidden="true" /><h1 className="text-xl font-bold">{t("Making your sheet…", "جارٍ إنشاء ملفك…")}</h1></>}
      </div>
    </ConnectShell>
  );
};
