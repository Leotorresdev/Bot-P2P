import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSummaryCacheKey,
  clearAllSummaryCache,
  getCachedSummary,
  invalidateUserSummaryCache,
  setCachedSummary,
} from "@/server/services/p2p-accounting/summary-cache";
import { calculateVueltaSummary } from "@/server/services/p2p-accounting/vuelta-calculator";

test("summary-cache respeta TTL, aísla por insignia/SENIAT e invalida solo al usuario indicado", () => {
  clearAllSummaryCache();

  const summaryA = calculateVueltaSummary({
    orders: [],
    period: "MONTH",
    periodLabel: "Noviembre 2026",
    method: "FIFO",
    badge: "BRONZE",
    seniatTaxPercent: 16,
  });

  const summaryB = calculateVueltaSummary({
    orders: [],
    period: "MONTH",
    periodLabel: "Noviembre 2026",
    method: "FIFO",
    badge: "GOLD",
    seniatTaxPercent: 16,
  });

  const keyUser1Bronze = buildSummaryCacheKey({
    userId: "user-1",
    period: "MONTH",
    method: "FIFO",
    month: "2026-11",
    badge: "BRONZE",
    seniatTaxPercent: 16,
  });

  const keyUser1Gold = buildSummaryCacheKey({
    userId: "user-1",
    period: "MONTH",
    method: "FIFO",
    month: "2026-11",
    badge: "GOLD",
    seniatTaxPercent: 16,
  });

  const keyUser2 = buildSummaryCacheKey({
    userId: "user-2",
    period: "MONTH",
    method: "FIFO",
    month: "2026-11",
    badge: "BRONZE",
    seniatTaxPercent: 16,
  });

  assert.notEqual(keyUser1Bronze, keyUser1Gold);

  const t0 = 1_700_000_000_000;
  setCachedSummary(keyUser1Bronze, "user-1", summaryA, 20_000, t0);
  setCachedSummary(keyUser2, "user-2", summaryB, 300_000, t0);

  // Hit dentro de TTL
  assert.equal(getCachedSummary(keyUser1Bronze, t0 + 5_000)?.merchantBadge, "BRONZE");
  // Miss por expiración de TTL
  assert.equal(getCachedSummary(keyUser1Bronze, t0 + 25_000), null);

  // Re-cargar user-1 y validar que invalidar user-1 NO afecta a user-2
  setCachedSummary(keyUser1Bronze, "user-1", summaryA, 20_000, t0);
  invalidateUserSummaryCache("user-1");
  assert.equal(getCachedSummary(keyUser1Bronze, t0 + 1_000), null);
  assert.equal(getCachedSummary(keyUser2, t0 + 1_000)?.merchantBadge, "GOLD");

  clearAllSummaryCache();
});
