import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installErrorReporting } from './lib/errorReporting';

installErrorReporting();

const font = document.querySelector<HTMLLinkElement>("link[data-font]");
if (font) { const css = document.createElement("link"); css.rel = "stylesheet"; css.href = font.href; document.head.append(css); }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
