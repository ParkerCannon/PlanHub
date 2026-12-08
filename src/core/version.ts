/** Small semantic-version helpers used by the release update check. */

export type VersionParts = readonly [number, number, number];

const VERSION_PATTERN = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i;

export function parseVersion(value: string): VersionParts | null {
  const match = value.trim().match(VERSION_PATTERN);
  if (!match) return null;
  return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return 0;
  for (let index = 0; index < 3; index += 1) {
    const difference = left[index] - right[index];
    if (difference !== 0) return difference;
  }
  return 0;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  return compareVersions(candidate, current) > 0;
}

/** Turn a tag such as `v2.4` into a dotted version such as `2.4.0`. */
export function normalizeVersion(value: string): string {
  const parts = parseVersion(value);
  return parts ? parts.join(".") : value.trim().replace(/^v/i, "");
}
