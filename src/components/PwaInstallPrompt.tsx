"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CommunityEmblem, PlayStoreIcon } from "@/components/Icons";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const INSTALLED_STORAGE_KEY = "cttc_pwa_installed";
const SESSION_DISMISSED_KEY = "cttc_pwa_prompt_dismissed_session";

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const mediaStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in window.navigator &&
    Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
  return mediaStandalone || iosStandalone;
}

function detectPlatform(): "ios" | "android" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "desktop";
}

interface PwaInstallContextValue {
  canShowInstallOption: boolean;
  isInstalled: boolean;
  openInstallPopup: () => void;
}

const PwaInstallContext = createContext<PwaInstallContextValue>({
  canShowInstallOption: false,
  isInstalled: false,
  openInstallPopup: () => {},
});

export function usePwaInstall(): PwaInstallContextValue {
  return useContext(PwaInstallContext);
}

function PwaInstallModal({
  isOpen,
  canShowInstallOption,
  deferredPrompt,
  showManualSteps,
  installing,
  onInstallClick,
  onContinueInBrowser,
}: {
  isOpen: boolean;
  canShowInstallOption: boolean;
  deferredPrompt: BeforeInstallPromptEvent | null;
  showManualSteps: boolean;
  installing: boolean;
  onInstallClick: () => void;
  onContinueInBrowser: () => void;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  if (!isOpen || !canShowInstallOption || isAdminRoute) return null;

  const platform = detectPlatform();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-blue-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Brand Banner */}
        <div className="bg-gradient-to-r from-[#0a2c7a] via-[#1258cf] to-[#1976f2] px-5 py-4 text-white flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white p-1 shadow-sm ring-2 ring-white/40 shrink-0 flex items-center justify-center overflow-hidden">
            <CommunityEmblem />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              Official Web App (APK)
            </span>
            <h2
              id="pwa-install-title"
              className="text-lg font-extrabold tracking-tight mt-1 truncate"
            >
              Install CTTC FUNDS App
            </h2>
            <p className="text-[11px] text-blue-100 truncate">
              Together We Grow, Together We Prosper.
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Install the <strong className="text-slate-900">CTTC FUNDS</strong>{" "}
            mobile &amp; desktop app on your device for instant 1-tap launch,
            full-screen view, and offline access to member records.
          </p>

          <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#eef5ff]/75 border border-blue-100 p-3 text-xs text-slate-700">
            <div className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <span>Opens directly from your Home Screen like an Android APK</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <span>View member contributions, loans &amp; reports offline</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <span>Lightweight, fast &amp; always stays up to date automatically</span>
            </div>
          </div>

          {showManualSteps && !deferredPrompt && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-3 text-xs text-slate-700 space-y-1.5">
              <div className="font-bold text-blue-900">
                How to install on your device:
              </div>
              {platform === "ios" ? (
                <p>
                  Tap the <strong>Share</strong> icon in Safari, then choose{" "}
                  <strong>&ldquo;Add to Home Screen&rdquo;</strong> &rarr;{" "}
                  <strong>Add</strong>.
                </p>
              ) : platform === "android" ? (
                <p>
                  Tap the browser menu (<strong>&vellip;</strong>) at the top
                  right, then tap <strong>&ldquo;Install app&rdquo;</strong> or{" "}
                  <strong>&ldquo;Add to Home screen&rdquo;</strong>.
                </p>
              ) : (
                <p>
                  Click the <strong>Install</strong> icon in the browser address
                  bar (or open browser menu &rarr;{" "}
                  <strong>Save and share / Install CTTC FUNDS</strong>).
                </p>
              )}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={installing}
              onClick={onInstallClick}
              className="w-full rounded-xl bg-gradient-to-r from-[#16a34a] to-[#0d9488] hover:from-[#15803d] hover:to-[#0f766e] disabled:opacity-60 text-white text-sm font-bold py-3 px-4 shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="w-5 h-5 rounded bg-white flex items-center justify-center shrink-0">
                <PlayStoreIcon className="w-3.5 h-3.5" />
              </span>
              <span>
                {installing ? "Starting Install..." : "Install App Now"}
              </span>
            </button>

            <button
              type="button"
              onClick={onContinueInBrowser}
              className="w-full rounded-lg py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Continue in Browser (Remind Later)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    let autoTimer: number | undefined;

    const standalone = isStandaloneMode();
    let storedInstalled = false;
    let dismissedThisSession = false;

    try {
      if (standalone) {
        window.localStorage.setItem(INSTALLED_STORAGE_KEY, "1");
      }
      storedInstalled =
        window.localStorage.getItem(INSTALLED_STORAGE_KEY) === "1";
      dismissedThisSession =
        window.sessionStorage.getItem(SESSION_DISMISSED_KEY) === "1";
    } catch {
      // ignore storage errors
    }

    const initialInstalled = standalone || storedInstalled;

    Promise.resolve().then(() => {
      if (!active) return;
      setIsInstalled(initialInstalled);
      setReady(true);
    });

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (!active || isStandaloneMode()) return;
      try {
        window.localStorage.removeItem(INSTALLED_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setIsInstalled(false);
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      if (!dismissedThisSession) {
        setIsOpen(true);
      }
    };

    const handleAppInstalled = () => {
      if (!active) return;
      setDeferredPrompt(null);
      setIsOpen(false);
      setShowManualSteps(false);
      setIsInstalled(true);
      try {
        window.localStorage.setItem(INSTALLED_STORAGE_KEY, "1");
      } catch {
        // ignore storage errors
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (!initialInstalled && !dismissedThisSession) {
      autoTimer = window.setTimeout(() => {
        if (active && !isStandaloneMode()) {
          setIsOpen(true);
        }
      }, 1500);
    }

    return () => {
      active = false;
      if (autoTimer !== undefined) {
        window.clearTimeout(autoTimer);
      }
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const openInstallPopup = useCallback(() => {
    if (isInstalled || isStandaloneMode()) return;
    setShowManualSteps(false);
    setIsOpen(true);
  }, [isInstalled]);

  const handleInstallClick = useCallback(async () => {
    const promptEvent = deferredPrompt;
    if (promptEvent) {
      setInstalling(true);
      setDeferredPrompt(null);
      try {
        await promptEvent.prompt();
        void promptEvent.userChoice
          .then((choice) => {
            if (choice.outcome === "accepted") {
              setIsOpen(false);
              setIsInstalled(true);
              try {
                window.localStorage.setItem(INSTALLED_STORAGE_KEY, "1");
              } catch {
                // ignore
              }
            } else {
              setShowManualSteps(true);
            }
          })
          .catch(() => {
            setShowManualSteps(true);
          });
      } catch {
        setShowManualSteps(true);
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowManualSteps(true);
  }, [deferredPrompt]);

  const handleContinueInBrowser = useCallback(() => {
    setIsOpen(false);
    setShowManualSteps(false);
    try {
      window.sessionStorage.setItem(SESSION_DISMISSED_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const canShowInstallOption = ready && !isInstalled;

  return (
    <PwaInstallContext.Provider
      value={{
        canShowInstallOption,
        isInstalled,
        openInstallPopup,
      }}
    >
      {children}
      <Suspense fallback={null}>
        <PwaInstallModal
          isOpen={isOpen}
          canShowInstallOption={canShowInstallOption}
          deferredPrompt={deferredPrompt}
          showManualSteps={showManualSteps}
          installing={installing}
          onInstallClick={() => void handleInstallClick()}
          onContinueInBrowser={handleContinueInBrowser}
        />
      </Suspense>
    </PwaInstallContext.Provider>
  );
}
