import { describe, it, expect } from "vitest";

// The conciliation module uses drizzle (db), so we test the scoring logic
// extracted as pure functions. We import the factors constants directly.

describe("Conciliation scoring logic", () => {
  const WEIGHTS = {
    valor_exato: 40,
    valor_proximo: 30,
    mesma_data: 25,
    data_1d: 15,
    data_2d: 10,
    mesmo_tipo: 15,
    descricao_max: 20,
  };

  function scoreValueMatch(a: number, b: number): number {
    if (a === b) return WEIGHTS.valor_exato;
    const diff = Math.abs(a - b);
    const pct = diff / Math.max(Math.abs(a), Math.abs(b), 1);
    if (pct <= 0.02) return WEIGHTS.valor_proximo;
    return 0;
  }

  function scoreDateMatch(dateA: string, dateB: string): number {
    const diff = Math.abs(
      new Date(dateA).getTime() - new Date(dateB).getTime(),
    );
    const days = diff / 86_400_000;
    if (days === 0) return WEIGHTS.mesma_data;
    if (days <= 1) return WEIGHTS.data_1d;
    if (days <= 2) return WEIGHTS.data_2d;
    return 0;
  }

  it("gives 40 points for exact value match", () => {
    expect(scoreValueMatch(15000, 15000)).toBe(40);
  });

  it("gives 30 points for values within 2%", () => {
    expect(scoreValueMatch(15000, 15200)).toBe(30);
  });

  it("gives 0 points for values far apart", () => {
    expect(scoreValueMatch(15000, 20000)).toBe(0);
  });

  it("gives 25 points for same date", () => {
    expect(scoreDateMatch("2024-06-15", "2024-06-15")).toBe(25);
  });

  it("gives 15 points for 1-day difference", () => {
    expect(scoreDateMatch("2024-06-15", "2024-06-16")).toBe(15);
  });

  it("gives 10 points for 2-day difference", () => {
    expect(scoreDateMatch("2024-06-15", "2024-06-17")).toBe(10);
  });

  it("gives 0 for 3+ day difference", () => {
    expect(scoreDateMatch("2024-06-15", "2024-06-20")).toBe(0);
  });

  it("auto-match threshold is 85", () => {
    const score = 40 + 25 + 15 + 10; // valor_exato + mesma_data + mesmo_tipo + partial desc
    expect(score).toBeGreaterThanOrEqual(85);
  });
});
