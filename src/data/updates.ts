import { errorMessage } from "@/core/errors";
import {
  compareVersions,
  isNewerVersion,
  normalizeVersion,
  parseVersion,
} from "@/core/version";
import { isTauri } from "@/data/storage";

export const REPO_OWNER = "ParkerCannon";
export const REPO_NAME = "PlanHub";
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const RELEASES_URL = `${REPO_URL}/releases`;

const API_ROOT = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;

export type UpdateStatus = "current" | "available" | "no-releases" | "error";

export interface UpdateCheck {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion?: string;
  url: string;
  message: string;
}

interface GithubRelease {
  tag_name: string;
  html_url: string;
  draft?: boolean;
  prerelease?: boolean;
}

interface GithubTag {
  name: string;
}

interface ApiResponse<T> {
  status: number;
  data: T | null;
}

async function request<T>(path: string): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_ROOT}${path}`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!response.ok) return { status: response.status, data: null };
    return { status: response.status, data: (await response.json()) as T };
  } catch {
    return { status: 0, data: null };
  }
}

export async function getCurrentVersion(): Promise<string> {
  if (isTauri) {
    try {
      const { getVersion } = await import("@tauri-apps/api/app");
      const version = await getVersion();
      if (version) return version;
    } catch {
      // Fall back to the version bundled with the frontend.
    }
  }
  return typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "0.0.0";
}

function upToDate(currentVersion: string): UpdateCheck {
  return {
    status: "current",
    currentVersion,
    latestVersion: currentVersion,
    url: RELEASES_URL,
    message: `PlanHub v${currentVersion} is the latest release.`,
  };
}

export async function checkForUpdates(): Promise<UpdateCheck> {
  const currentVersion = await getCurrentVersion();
  const release = await request<GithubRelease>("/releases/latest");

  if (release.data?.tag_name) {
    const latestVersion = normalizeVersion(release.data.tag_name);
    if (!parseVersion(latestVersion)) {
      return {
        status: "error",
        currentVersion,
        url: RELEASES_URL,
        message: "The latest release tag could not be read.",
      };
    }
    if (isNewerVersion(latestVersion, currentVersion)) {
      return {
        status: "available",
        currentVersion,
        latestVersion,
        url: release.data.html_url || RELEASES_URL,
        message: `PlanHub v${latestVersion} is available to download.`,
      };
    }
    return upToDate(currentVersion);
  }

  if (release.status === 403 || release.status === 429) {
    return {
      status: "error",
      currentVersion,
      url: RELEASES_URL,
      message: "GitHub's update service is rate-limited right now. Try again later.",
    };
  }

  if (release.status === 404) {
    const tags = await request<GithubTag[]>("/tags?per_page=100");
    const versions = (tags.data ?? [])
      .map((tag) => tag.name)
      .filter((name) => parseVersion(name) !== null)
      .sort((a, b) => -compareVersions(a, b));
    const latestVersion = versions[0] ? normalizeVersion(versions[0]) : null;

    if (latestVersion && isNewerVersion(latestVersion, currentVersion)) {
      return {
        status: "available",
        currentVersion,
        latestVersion,
        url: RELEASES_URL,
        message: `A newer tag (v${latestVersion}) exists. Publish a release to make it downloadable.`,
      };
    }
    if (latestVersion) return upToDate(currentVersion);

    return {
      status: "no-releases",
      currentVersion,
      url: RELEASES_URL,
      message: "No releases have been published yet.",
    };
  }

  return {
    status: "error",
    currentVersion,
    url: RELEASES_URL,
    message: "GitHub could not be reached. Check your connection and try again.",
  };
}

export interface InstallProgress {
  phase: "checking" | "downloading" | "installing" | "restarting";
  percent?: number;
  version?: string;
  message: string;
}

export interface InstallResult {
  status: "installed" | "current" | "browser-only" | "error";
  version?: string;
  message: string;
  url: string;
}

/**
 * Download, verify and install the latest signed release in the desktop app.
 * The browser preview cannot install native binaries, so it reports that and
 * lets the caller fall back to the releases page.
 */
export async function installLatestRelease(
  onProgress?: (progress: InstallProgress) => void,
): Promise<InstallResult> {
  if (!isTauri) {
    return {
      status: "browser-only",
      url: RELEASES_URL,
      message:
        "Automatic installation is available in the PlanHub desktop app. Open the releases page to download the installer.",
    };
  }

  onProgress?.({ phase: "checking", message: "Checking for a newer release…" });
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) {
      const current = await getCurrentVersion();
      return {
        status: "current",
        version: current,
        url: RELEASES_URL,
        message: `PlanHub v${current} is the latest release.`,
      };
    }

    let downloaded = 0;
    let contentLength = 0;
    const version = update.version;

    onProgress?.({
      phase: "downloading",
      version,
      percent: 0,
      message: `Downloading PlanHub v${version}…`,
    });
    await update.downloadAndInstall((event) => {
      if (event.event === "Started") {
        contentLength = event.data.contentLength ?? 0;
      } else if (event.event === "Progress") {
        downloaded += event.data.chunkLength;
        const percent =
          contentLength > 0
            ? Math.min(99, Math.round((downloaded / contentLength) * 100))
            : undefined;
        onProgress?.({
          phase: "downloading",
          version,
          percent,
          message: `Downloading PlanHub v${version}${percent === undefined ? "…" : ` · ${percent}%`}`,
        });
      } else if (event.event === "Finished") {
        onProgress?.({
          phase: "installing",
          version,
          message: `Installing PlanHub v${version}…`,
        });
      }
    });

    onProgress?.({
      phase: "restarting",
      version,
      message: `Installed PlanHub v${version}. Restarting…`,
    });
    // Windows exits the app when launching its installer; macOS/Linux need
    // an explicit relaunch to start the newly installed bundle.
    try {
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch {
      // The installer may have already restarted or terminated the process.
    }
    return {
      status: "installed",
      version,
      url: RELEASES_URL,
      message: `PlanHub v${version} is installed and restarting now.`,
    };
  } catch (error) {
    return {
      status: "error",
      url: RELEASES_URL,
      message: `Could not install the update: ${errorMessage(error, "Please try again or download it from GitHub.")}`,
    };
  }
}

export async function openExternal(url: string): Promise<void> {
  if (isTauri) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch {
      // Fall through to the browser behavior below.
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
