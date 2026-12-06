import type {
  LotMethod,
  MerchantBadgeType,
  PeriodFilter,
  PnlSummaryDto,
} from "@/features/p2p-ledger/schemas/p2p.schemas";

interface SummaryCacheEntry {
  readonly userId: string;
  readonly summary: PnlSummaryDto;
  readonly expiresAtMs: number;
}

const MAX_CACHE_ENTRIES = 250;
const summaryCacheStore = new Map<string, SummaryCacheEntry>();

export function buildSummaryCacheKey(params: {
  readonly userId: string;
  readonly period: PeriodFilter;
  readonly method: LotMethod;
  readonly date?: string;
  readonly month?: string;
  readonly badge: MerchantBadgeType;
  readonly seniatTaxPercent: number;
}): string {
  return [
    params.userId,
    params.period,
    params.method,
    params.date ?? "",
    params.month ?? "",
    params.badge,
    String(params.seniatTaxPercent),
  ].join("::");
}

export function getCachedSummary(
  key: string,
  nowMs: number = Date.now()
): PnlSummaryDto | null {
  const entry = summaryCacheStore.get(key);
  if (!entry) return null;
  if (nowMs >= entry.expiresAtMs) {
    summaryCacheStore.delete(key);
    return null;
  }
  return entry.summary;
}

export function setCachedSummary(
  key: string,
  userId: string,
  summary: PnlSummaryDto,
  ttlMs: number,
  nowMs: number = Date.now()
): void {
  if (ttlMs <= 0) return;
  if (summaryCacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = summaryCacheStore.keys().next().value;
    if (oldestKey) {
      summaryCacheStore.delete(oldestKey);
    }
  }
  summaryCacheStore.set(key, {
    userId,
    summary,
    expiresAtMs: nowMs + ttlMs,
  });
}

export function invalidateUserSummaryCache(userId: string): void {
  for (const [key, entry] of summaryCacheStore.entries()) {
    if (entry.userId === userId) {
      summaryCacheStore.delete(key);
    }
  }
}

export function clearAllSummaryCache(): void {
  summaryCacheStore.clear();
}
