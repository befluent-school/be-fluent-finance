import { describe, it, expect } from "vitest";
import { sanitizeText, sanitizeEmail, sanitizeCurrency, isValidUUID } from "@/lib/security/sanitize";

describe("sanitizeText", () => {
  it("strips script tags", () => {
    expect(sanitizeText('<script>alert("xss")</script>')).not.toContain("<script");
  });

  it("strips event handlers", () => {
    expect(sanitizeText('<img onerror="alert(1)">')).not.toMatch(/onerror\s*=/i);
  });

  it("strips HTML comments", () => {
    expect(sanitizeText("hello <!-- comment --> world")).not.toContain("<!--");
  });

  it("truncates to maxLength", () => {
    const long = "a".repeat(1000);
    expect(sanitizeText(long, 100)).toHaveLength(100);
  });

  it("trims whitespace", () => {
    expect(sanitizeText("  hello  ")).toBe("hello");
  });
});

describe("sanitizeEmail", () => {
  it("lowercases and trims", () => {
    expect(sanitizeEmail("  User@Example.COM  ")).toBe("user@example.com");
  });

  it("truncates to 254 chars", () => {
    const long = "a".repeat(300) + "@example.com";
    expect(sanitizeEmail(long).length).toBeLessThanOrEqual(254);
  });
});

describe("sanitizeCurrency", () => {
  it("rounds to integer (centavos)", () => {
    expect(sanitizeCurrency(1599.7)).toBe(1600);
    expect(sanitizeCurrency(1599.4)).toBe(1599);
  });
});

describe("isValidUUID", () => {
  it("accepts valid UUIDs", () => {
    expect(isValidUUID("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
  });

  it("rejects invalid strings", () => {
    expect(isValidUUID("not-a-uuid")).toBe(false);
    expect(isValidUUID("")).toBe(false);
    expect(isValidUUID("550e8400-e29b-41d4-a716")).toBe(false);
  });

  it("rejects SQL injection attempts", () => {
    expect(isValidUUID("'; DROP TABLE users; --")).toBe(false);
  });
});
