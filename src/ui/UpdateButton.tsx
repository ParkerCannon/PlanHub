import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  checkForUpdates,
  getCurrentVersion,
  openExternal,
  RELEASES_URL,
  type UpdateCheck,
} from "@/data/updates";

type State =
  | { phase: "idle" }
  | { phase: "checking" }
  | { phase: "done"; result: UpdateCheck };

function titleFor(result: UpdateCheck): string {
  if (result.status === "available") {
    return `Update available — v${result.latestVersion}`;
  }
  if (result.status === "current") return "You're up to date";
  if (result.status === "no-releases") return "No releases yet";
  return "Couldn't check for updates";
}

function StatusIcon({ status }: { status: UpdateCheck["status"] }) {
  if (status === "available") {
    return <Sparkles size={16} className="mt-0.5 shrink-0 text-[#5eead4]" />;
  }
  if (status === "current") {
    return <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#5eead4]" />;
  }
  if (status === "no-releases") {
    return <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#fbbf24]" />;
  }
  return <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#fb7185]" />;
}

export function UpdateButton() {
  const [currentVersion, setCurrentVersion] = useState("");
  const [state, setState] = useState<State>({ phase: "idle" });

  useEffect(() => {
    let active = true;
    void getCurrentVersion().then((version) => {
      if (active) setCurrentVersion(version);
    });
    return () => {
      active = false;
    };
  }, []);

  const checking = state.phase === "checking";
  const result = state.phase === "done" ? state.result : null;
  const updateAvailable = result?.status === "available";

  const runCheck = async () => {
    if (checking) return;
    setState({ phase: "checking" });
    const next = await checkForUpdates();
    setState({ phase: "done", result: next });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          if (result?.status === "available") {
            void openExternal(result.url);
            return;
          }
          void runCheck();
        }}
        disabled={checking}
        title={
          result?.status === "available"
            ? `Download PlanHub v${result.latestVersion}`
            : "Check GitHub for a newer release"
        }
        className={[
          "flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors",
          updateAvailable
            ? "border-[#5eead4]/50 bg-[#5eead4]/10 text-[#5eead4] hover:bg-[#5eead4]/15"
            : "border-[#232a36] bg-[#11151d] text-[#c3ccda] hover:border-[#5eead4]/40 hover:text-[#e6eaf2]",
          checking ? "cursor-wait opacity-80" : "",
        ].join(" ")}
      >
        {checking ? (
          <Loader2 size={16} className="animate-spin" />
        ) : updateAvailable ? (
          <Download size={16} />
        ) : (
          <RefreshCw size={16} />
        )}
        <span>
          {checking
            ? "Checking…"
            : updateAvailable
              ? `Update to v${result?.latestVersion}`
              : "Check for updates"}
        </span>
      </button>

      {result ? (
        <div
          role="status"
          className="absolute right-0 top-full z-30 mt-2 w-80 rounded-xl border border-[#232a36] bg-[#11151d] p-3.5 text-left shadow-2xl"
        >
          <div className="flex items-start gap-2.5">
            <StatusIcon status={result.status} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#e6eaf2]">
                {titleFor(result)}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8b95a7]">
                {result.message}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void openExternal(
                      result.status === "available" ? result.url : RELEASES_URL,
                    )
                  }
                  className="flex h-7 items-center gap-1.5 rounded-md bg-[#5eead4]/10 px-2.5 text-[11px] font-medium text-[#5eead4] transition-colors hover:bg-[#5eead4]/15"
                >
                  <ExternalLink size={12} />
                  {result.status === "available"
                    ? "Open download"
                    : "Open releases"}
                </button>
                {currentVersion ? (
                  <span className="ml-auto text-[10px] text-[#5c6778]">
                    You have v{currentVersion}
                  </span>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setState({ phase: "idle" })}
              aria-label="Dismiss update status"
              className="text-[#5c6778] transition-colors hover:text-[#e6eaf2]"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
