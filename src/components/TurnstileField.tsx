import { useEffect, useId, useRef, useState } from "react";
import { getTurnstileConfig } from "@/fn/checkout";
import { turnstileSiteKeyFromBuild } from "@/lib/turnstile";

type Props = {
  onToken: (token: string) => void;
  onExpire?: () => void;
  onReady?: (enabled: boolean) => void;
  className?: string;
};

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-cf-turnstile]");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Turnstile failed to load")));
      return;
    }
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.dataset["cfTurnstile"] = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function TurnstileField({ onToken, onExpire, onReady, className = "" }: Props) {
  const hostId = useId().replace(/:/g, "");
  const widgetId = useRef<string | null>(null);
  const [sitekey, setSitekey] = useState(turnstileSiteKeyFromBuild);
  const [loadError, setLoadError] = useState("");
  const onTokenRef = useRef(onToken);
  const onExpireRef = useRef(onExpire);
  const onReadyRef = useRef(onReady);
  onTokenRef.current = onToken;
  onExpireRef.current = onExpire;
  onReadyRef.current = onReady;

  useEffect(() => {
    let cancelled = false;
    void getTurnstileConfig()
      .then((cfg) => {
        if (cancelled) return;
        const key = cfg.siteKey || turnstileSiteKeyFromBuild();
        setSitekey(key);
        onReadyRef.current?.(Boolean(key));
      })
      .catch(() => {
        if (cancelled) return;
        const key = turnstileSiteKeyFromBuild();
        setSitekey(key);
        onReadyRef.current?.(Boolean(key));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sitekey) return;
    let cancelled = false;

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !window.turnstile) return;
        const el = document.getElementById(`cf-turnstile-${hostId}`);
        if (!el) return;
        if (widgetId.current) {
          try {
            window.turnstile.remove(widgetId.current);
          } catch {
            /* ignore */
          }
          widgetId.current = null;
        }
        widgetId.current = window.turnstile.render(el, {
          sitekey,
          theme: "light",
          callback: (token) => onTokenRef.current(token),
          "expired-callback": () => {
            onTokenRef.current("");
            onExpireRef.current?.();
          },
          "error-callback": () => {
            onTokenRef.current("");
            setLoadError("Human check failed to load. Refresh the page.");
            onReadyRef.current?.(false);
          },
        });
      })
      .catch(() => {
        setLoadError("Human check failed to load. Refresh the page.");
        onReadyRef.current?.(false);
      });

    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* ignore */
        }
        widgetId.current = null;
      }
    };
  }, [sitekey, hostId]);

  if (!sitekey) return null;

  return (
    <div className={className}>
      <p className="mono text-[var(--muted)] mb-2 text-[10px] tracking-[0.14em] uppercase">
        Human check
      </p>
      <div id={`cf-turnstile-${hostId}`} />
      {loadError ? <p className="text-[var(--danger)] mt-2 text-xs">{loadError}</p> : null}
    </div>
  );
}
