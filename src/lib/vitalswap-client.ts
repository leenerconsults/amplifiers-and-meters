declare global {
  interface Window {
    vitalswapCheckout?: {
      init: (opts: {
        session: string;
        isOtp: boolean;
        email: string;
        callback: string;
        environment: string;
        onload?: () => void;
        onsuccess?: (data: Record<string, unknown>) => void;
        onclose?: (data: Record<string, unknown>) => void;
        onerror?: (error: unknown) => void;
      }) => void;
    };
  }
}

const SCRIPT_SRC = "https://scripts.vitalswap.com/checkout.js";

export function loadVitalSwapScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.vitalswapCheckout) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("VitalSwap script failed")));
      if (window.vitalswapCheckout) resolve();
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load VitalSwap checkout"));
    document.body.appendChild(script);
  });
}

export async function openVitalSwapCheckout(opts: {
  sessionId: string;
  isOtp: boolean;
  email: string;
  callbackUrl: string;
  environment: string;
  onSuccess: (data: Record<string, unknown>) => void;
  onClose?: () => void;
  onError?: (err: unknown) => void;
}) {
  await loadVitalSwapScript();
  if (!window.vitalswapCheckout) {
    throw new Error("VitalSwap checkout widget not available");
  }
  window.vitalswapCheckout.init({
    session: opts.sessionId,
    isOtp: opts.isOtp,
    email: opts.email,
    callback: opts.callbackUrl,
    environment: opts.environment,
    onsuccess: opts.onSuccess,
    onclose: () => opts.onClose?.(),
    onerror: (error) => opts.onError?.(error),
  });
}
