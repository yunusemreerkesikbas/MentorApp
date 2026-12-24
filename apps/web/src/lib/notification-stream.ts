import { apiBaseUrl } from "./api-base";
import { getNotificationStreamToken } from "./notification-api";

const RECONNECT_MS = 5_000;

interface NotificationStreamHandlers {
  onEvent: (event: string) => void;
  /** Read what arrived while the stream was closed: when the tab is visible again and once it is back. */
  onReturn: () => void;
}

/**
 * The bell's live connection. It is open only while the tab is visible, so a forgotten tab costs the
 * API nothing. Returns the cleanup.
 */
export function openNotificationStream({ onEvent, onReturn }: NotificationStreamHandlers): () => void {
  let source: EventSource | null = null;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  // Raised on every connect and disconnect, so a token that arrives late cannot open a second stream.
  let attempt = 0;
  // An event sent while the stream is closed is not sent again.
  let missed = false;

  function disconnect() {
    attempt += 1;
    source?.close();
    source = null;
    clearTimeout(reconnect);
  }

  async function connect() {
    disconnect();
    const current = attempt;
    const retry = () => {
      if (current !== attempt) return;
      disconnect();
      missed = true;
      reconnect = setTimeout(() => void connect(), RECONNECT_MS);
    };
    try {
      const token = await getNotificationStreamToken();
      if (current !== attempt) return;
      source = new EventSource(`${apiBaseUrl()}/v1/notifications/stream?token=${token}`);
      source.onopen = () => {
        if (missed) onReturn();
        missed = false;
      };
      source.onmessage = ({ data }: MessageEvent<string>) => {
        const event = readEvent(data);
        if (event) onEvent(event);
      };
      source.onerror = retry;
    } catch {
      retry();
    }
  }

  function handleVisibility() {
    if (document.hidden) {
      disconnect();
      return;
    }
    missed = true;
    onReturn();
    void connect();
  }

  if (!document.hidden) void connect();
  document.addEventListener("visibilitychange", handleVisibility);
  return () => {
    disconnect();
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

function readEvent(data: string): string | undefined {
  try {
    return (JSON.parse(data) as { event?: string } | null)?.event;
  } catch {
    return undefined; // A heartbeat is an empty frame.
  }
}
