import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../lib/errorReporting";

const TEXT = {
  en: { title: "This page hit a problem", body: "Your data is safe. Try again, or open another page. We've been told about it.", retry: "Try again", home: "Go to home" },
  ar: { title: "حدثت مشكلة في هذه الصفحة", body: "بياناتك بأمان. حاول مرة أخرى أو افتح صفحة أخرى. وصلنا بلاغ بالمشكلة.", retry: "حاول مرة أخرى", home: "الرئيسية" },
};

/** A page file from before the latest release: only a reload can fetch the new one. */
const isStaleFile = (e: Error) => /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError/i.test(e.message);

interface Props { children: ReactNode; language?: "en" | "ar"; /** Fills the window: used around the whole app. */ fullScreen?: boolean }
interface State { error: Error | null }

/** Keeps one broken page from taking the whole app down to a blank screen. Give it a `key` to reset on navigation. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, _info: ErrorInfo) { reportError(error, "render"); }

  private retry = () => {
    if (this.state.error && isStaleFile(this.state.error)) window.location.reload();
    else this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    const lang = this.props.language ?? (document.documentElement.lang === "ar" ? "ar" : "en");
    const t = TEXT[lang];
    return (
      <div role="alert" dir={lang === "ar" ? "rtl" : "ltr"} className={`rq-crash${this.props.fullScreen ? " rq-crash-full" : ""}`}>
        <h1>{t.title}</h1>
        <p>{t.body}</p>
        <div>
          <button type="button" onClick={this.retry}>{t.retry}</button>
          <a href="/app">{t.home}</a>
        </div>
      </div>
    );
  }
}
