/**
 * Convert an unknown thrown value into a readable message.
 *
 * Tauri commands often reject with a plain string rather than an `Error`, so a
 * bare `instanceof Error` check hides the real reason from the user.
 */
export function errorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message) return cause.message;
  if (typeof cause === "string" && cause.trim()) return cause.trim();
  if (
    cause &&
    typeof cause === "object" &&
    "message" in cause &&
    typeof (cause as { message?: unknown }).message === "string" &&
    (cause as { message: string }).message.trim()
  ) {
    return (cause as { message: string }).message.trim();
  }
  return fallback;
}
