import { describe, expect, it } from "vitest";
import { errorMessage } from "@/core/errors";

describe("errorMessage", () => {
  it("uses Error messages", () => {
    expect(errorMessage(new Error("permission denied"), "fallback")).toBe(
      "permission denied",
    );
  });

  it("uses plain strings from Tauri rejections", () => {
    expect(errorMessage("sql.execute not allowed", "fallback")).toBe(
      "sql.execute not allowed",
    );
  });

  it("uses objects with a message field", () => {
    expect(errorMessage({ message: "database is locked" }, "fallback")).toBe(
      "database is locked",
    );
  });

  it("falls back for empty or unknown values", () => {
    expect(errorMessage(null, "failed")).toBe("failed");
    expect(errorMessage("", "failed")).toBe("failed");
    expect(errorMessage({}, "failed")).toBe("failed");
  });
});
