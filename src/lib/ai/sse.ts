/**
 * A small, incremental Server-Sent Events parser for streams read with
 * `fetch` (EventSource can't POST or send auth headers).
 *
 * Follows the WHATWG "event stream interpretation" rules:
 * https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation
 * - lines end in CRLF, LF or CR (a CRLF split across two chunks counts once);
 * - `:` lines are comments (servers send them as keep-alives);
 * - `data:` lines are joined with "\n"; one leading space after the colon is dropped;
 * - a blank line dispatches the event; an event with no data is dropped;
 * - the event name defaults to "message".
 */

export interface SseMessage {
  event: string;
  data: string;
  id?: string;
}

export interface SseParser {
  /** Feed the next decoded chunk of text. */
  push(chunk: string): void;
  /** End of stream: a trailing event without its blank line is discarded (per spec). */
  end(): void;
}

export function createSseParser(onMessage: (message: SseMessage) => void): SseParser {
  let buffer = "";
  let sawCR = false;
  let first = true;
  let event = "";
  let data: string[] = [];
  let id: string | undefined;

  const dispatch = () => {
    if (data.length) onMessage({ event: event || "message", data: data.join("\n"), id });
    event = "";
    data = [];
  };

  const line = (raw: string) => {
    if (raw === "") return dispatch();
    if (raw.startsWith(":")) return;
    const colon = raw.indexOf(":");
    const field = colon === -1 ? raw : raw.slice(0, colon);
    let value = colon === -1 ? "" : raw.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
    else if (field === "id" && !value.includes("\0")) id = value;
    // "retry" and unknown fields are ignored: we don't reconnect a POST.
  };

  return {
    push(chunk: string) {
      if (first && chunk.length) {
        first = false;
        if (chunk.charCodeAt(0) === 0xfeff) chunk = chunk.slice(1);
      }
      for (let i = 0; i < chunk.length; i++) {
        const c = chunk[i];
        if (c === "\n") {
          if (sawCR) { sawCR = false; continue; } // the LF of a CRLF
          line(buffer);
          buffer = "";
        } else if (c === "\r") {
          sawCR = true;
          line(buffer);
          buffer = "";
        } else {
          sawCR = false;
          buffer += c;
        }
      }
    },
    end() {
      buffer = "";
      event = "";
      data = [];
    },
  };
}
