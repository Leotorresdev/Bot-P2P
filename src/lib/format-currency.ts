import Decimal from "decimal.js";
import type { OrderStatusCategory } from "@/features/p2p-ledger/schemas/p2p.schemas";

function insertThousandsCommas(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Normaliza cadenas numéricas posiblemente formateadas con separadores de miles (",")
 * antes de instanciar Decimal.js.
 */
export function sanitizeDecimalString(
  rawValue: string | number | undefined | null
): string {
  if (typeof rawValue === "number") {
    return Number.isFinite(rawValue) ? String(rawValue) : "0";
  }
  const cleaned = String(rawValue ?? "0")
    .trim()
    .replace(/,/g, "");
  return cleaned === "" ? "0" : cleaned;
}

export function isDecimalNonNegative(
  rawValue: string | number | undefined | null
): boolean {
  try {
    return new Decimal(sanitizeDecimalString(rawValue)).gte(0);
  } catch {
    return true;
  }
}

/**
 * Formatea un string numérico decimal con separadores de miles usando Decimal.js
 * sin recurrir a operaciones aritméticas nativas de punto flotante.
 */
export function formatDecimalWithCommas(
  rawValue: string | number | undefined | null,
  decimals: number = 2
): string {
  try {
    const d = new Decimal(sanitizeDecimalString(rawValue));
    const rounded = d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
    const normalized = rounded.isZero() ? new Decimal(0) : rounded;
    const fixed = normalized.toFixed(decimals);
    const isNeg = fixed.startsWith("-");
    const unsigned = isNeg ? fixed.slice(1) : fixed;
    const parts = unsigned.split(".");
    const intFormatted = insertThousandsCommas(parts[0] ?? "0");
    const fracPart = parts[1];
    const joined = fracPart !== undefined ? `${intFormatted}.${fracPart}` : intFormatted;
    return isNeg ? `-${joined}` : joined;
  } catch {
    return decimals > 0 ? `0.${"0".repeat(decimals)}` : "0";
  }
}

export function formatVesAmount(
  rawValue: string | number | undefined | null,
  decimals: number = 2
): string {
  return `${formatDecimalWithCommas(rawValue, decimals)} Bs.`;
}

export function formatUsdtAmount(
  rawValue: string | number | undefined | null,
  decimals: number = 2
): string {
  return `${formatDecimalWithCommas(rawValue, decimals)} USDT`;
}

/**
 * Calcula el monto exacto en USDT tal como lo refleja la app móvil de Binance:
 * - COMPRA (BUY):  amount - commission ("Cantidad recibida")
 * - VENTA  (SELL): amount + commission ("Cantidad total")
 *
 * Conserva `order.amountUsdt` intacto como dato crudo de la API de Binance SAPI
 * para idempotencia con cierres históricos y trazabilidad auditable.
 */
export function getBinanceAppOrderUsdtDecimal(order: {
  readonly tradeType: "BUY" | "SELL";
  readonly amountUsdt: string | number | undefined | null;
  readonly commissionUsdt?: string | number | undefined | null;
}): Decimal {
  try {
    const amt = new Decimal(sanitizeDecimalString(order.amountUsdt));
    const comm = new Decimal(sanitizeDecimalString(order.commissionUsdt));
    if (order.tradeType === "BUY") {
      return Decimal.max(0, amt.minus(comm));
    }
    return amt.plus(comm);
  } catch {
    return new Decimal(0);
  }
}

export function formatBinanceAppOrderUsdt(
  order: {
    readonly tradeType: "BUY" | "SELL";
    readonly amountUsdt: string | number | undefined | null;
    readonly commissionUsdt?: string | number | undefined | null;
  },
  decimals: number = 2
): string {
  return formatUsdtAmount(
    getBinanceAppOrderUsdtDecimal(order).toFixed(),
    decimals
  );
}

export function getTradeTypeBadgeStyle(tradeType: "BUY" | "SELL"): {
  readonly label: "COMPRA" | "VENTA";
  readonly badgeClass: string;
  readonly textClass: string;
} {
  if (tradeType === "BUY") {
    return {
      label: "COMPRA",
      badgeClass:
        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]",
      textClass: "text-emerald-700 dark:text-[#0ECB81]",
    };
  }
  return {
    label: "VENTA",
    badgeClass:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-[#F6465D]/30 dark:bg-[#F6465D]/15 dark:text-[#F6465D]",
    textClass: "text-rose-700 dark:text-[#F6465D]",
  };
}

export function getStatusCategoryBadgeStyle(category: OrderStatusCategory): {
  readonly badgeClass: string;
  readonly dotClass: string;
} {
  switch (category) {
    case "COMPLETED":
      return {
        badgeClass:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]",
        dotClass: "bg-emerald-500 dark:bg-[#0ECB81]",
      };
    case "CANCELLED":
      return {
        badgeClass:
          "border-slate-200 bg-slate-100 text-slate-600 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C]",
        dotClass: "bg-slate-400 dark:bg-[#848E9C]",
      };
    case "IN_APPEAL":
      return {
        badgeClass:
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-[#FCD535]/35 dark:bg-[#FCD535]/15 dark:text-[#FCD535]",
        dotClass: "bg-amber-500 dark:bg-[#FCD535]",
      };
    case "IN_PROGRESS":
    default:
      return {
        badgeClass:
          "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-400",
        dotClass: "bg-sky-500 dark:bg-sky-400",
      };
  }
}

type PayMethodThemeKey =
  | "provincial"
  | "banesco"
  | "venezuela"
  | "pagomovil"
  | "mercantil"
  | "bancamiga"
  | "bnc"
  | "other";

export function normalizeSearchText(raw: string | undefined | null): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizePayMethodKey(raw: string): string {
  return normalizeSearchText(raw).replace(/[^a-z0-9]/g, "");
}

function resolveSinglePayMethodMeta(rawPart: string): {
  readonly label: string;
  readonly themeKey: PayMethodThemeKey;
} {
  const trimmed = rawPart.trim();
  if (!trimmed) {
    return { label: "P2P", themeKey: "other" };
  }

  const key = normalizePayMethodKey(trimmed);

  switch (key) {
    case "provincial":
    case "bbva":
    case "bbvabank":
    case "bbvaprovincial":
    case "bancoprovincial":
      return { label: "Provincial", themeKey: "provincial" };
    case "banesco":
    case "bancobanesco":
      return { label: "Banesco", themeKey: "banesco" };
    case "bancodevenezuela":
    case "venezuela":
    case "bdv":
    case "bancovenezuela":
      return { label: "Venezuela", themeKey: "venezuela" };
    case "pagomovil":
    case "pagomovilbdv":
    case "pagomovilbanesco":
    case "pagomovilmercantil":
      return { label: "Pago Móvil", themeKey: "pagomovil" };
    case "mercantil":
    case "bancomercantil":
    case "mercantilbanco":
      return { label: "Mercantil", themeKey: "mercantil" };
    case "bancamiga":
    case "bancamigabancouniversal":
      return { label: "Bancamiga", themeKey: "bancamiga" };
    case "bnc":
    case "bncbanconacional":
    case "banconacionaldecredito":
    case "banconacionalcredito":
      return { label: "BNC", themeKey: "bnc" };
    case "banescopanama":
      return { label: "Banesco Panamá", themeKey: "other" };
    case "mercantilpanama":
      return { label: "Mercantil Panamá", themeKey: "other" };
    case "bancaribe":
    case "bancodelcaribe":
      return { label: "Bancaribe", themeKey: "other" };
    case "banplus":
    case "bancobanplus":
      return { label: "Banplus", themeKey: "other" };
    case "bfc":
    case "bancofondocomun":
      return { label: "BFC", themeKey: "other" };
    case "exterior":
    case "bancoexterior":
      return { label: "Exterior", themeKey: "other" };
    case "venezolanodecredito":
    case "bancovenezolanodecredito":
      return { label: "Venezolano de Crédito", themeKey: "other" };
    case "bicentenario":
    case "bancobicentenario":
      return { label: "Bicentenario", themeKey: "other" };
    case "banfanb":
      return { label: "Banfanb", themeKey: "other" };
    case "activo":
    case "bancoactivo":
      return { label: "Banco Activo", themeKey: "other" };
    case "plaza":
    case "bancoplaza":
      return { label: "Banco Plaza", themeKey: "other" };
    case "caroni":
    case "bancocaroni":
      return { label: "Banco Caroní", themeKey: "other" };
    case "sofitasa":
    case "bancosofitasa":
      return { label: "Sofitasa", themeKey: "other" };
    case "100x100banco":
    case "100banco":
      return { label: "100% Banco", themeKey: "other" };
    case "zinli":
      return { label: "Zinli", themeKey: "other" };
    case "wally":
    case "wallytech":
      return { label: "Wally", themeKey: "other" };
    case "binancepay":
      return { label: "Binance Pay", themeKey: "other" };
    case "bank":
    case "banktransfer":
    case "banktransfervenezuela":
    case "specificbank":
      return { label: "Transferencia", themeKey: "other" };
    case "p2p":
      return { label: "P2P", themeKey: "other" };
    default:
      break;
  }

  if (key.includes("provincial")) {
    return { label: "Provincial", themeKey: "provincial" };
  }
  if (key.includes("bancodevenezuela")) {
    return { label: "Venezuela", themeKey: "venezuela" };
  }
  if (key.includes("pagomovil")) {
    return { label: "Pago Móvil", themeKey: "pagomovil" };
  }
  if (key.includes("bncbanco")) {
    return { label: "BNC", themeKey: "bnc" };
  }
  if (key.includes("bancamiga")) {
    return { label: "Bancamiga", themeKey: "bancamiga" };
  }

  const humanized = trimmed
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  return { label: humanized || "P2P", themeKey: "other" };
}

/**
 * Convierte el identificador crudo `payMethodName` de Binance C2C (ej. `BancoDeVenezuela`,
 * `Provincial`, `BBVA`, `PagoMovil`, `BNCBancoNacional`) a un nombre corto y limpio
 * (`Venezuela`, `Provincial`, `Banesco`, `Pago Móvil`, `Mercantil`, `Bancamiga`, `BNC`).
 */
export function formatPayMethodLabel(
  rawPayMethod: string | undefined | null
): string {
  const raw = String(rawPayMethod ?? "").trim();
  if (!raw) return "P2P";

  const parts = raw
    .split(/[,|/]/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return "P2P";

  const seen = new Set<string>();
  const labels: string[] = [];
  for (const part of parts) {
    const { label } = resolveSinglePayMethodMeta(part);
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels.join(" / ");
}

export function getPayMethodBadgeStyle(
  rawPayMethod: string | undefined | null
): {
  readonly label: string;
  readonly badgeClass: string;
  readonly dotClass: string;
} {
  const raw = String(rawPayMethod ?? "").trim();
  const firstPart = raw.split(/[,|/]/)[0]?.trim() ?? "";
  const { themeKey } = resolveSinglePayMethodMeta(firstPart);
  const label = formatPayMethodLabel(rawPayMethod);

  switch (themeKey) {
    case "provincial":
      return {
        label,
        badgeClass:
          "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-300",
        dotClass: "bg-sky-500 dark:bg-sky-400",
      };
    case "banesco":
      return {
        label,
        badgeClass:
          "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-300",
        dotClass: "bg-teal-500 dark:bg-teal-400",
      };
    case "venezuela":
      return {
        label,
        badgeClass:
          "border-amber-200 bg-amber-50 text-amber-900 dark:border-[#FCD535]/35 dark:bg-[#FCD535]/12 dark:text-[#FCD535]",
        dotClass: "bg-amber-500 dark:bg-[#FCD535]",
      };
    case "pagomovil":
      return {
        label,
        badgeClass:
          "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-400/35 dark:bg-violet-500/15 dark:text-violet-300",
        dotClass: "bg-violet-500 dark:bg-violet-400",
      };
    case "mercantil":
      return {
        label,
        badgeClass:
          "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300",
        dotClass: "bg-blue-600 dark:bg-blue-400",
      };
    case "bancamiga":
      return {
        label,
        badgeClass:
          "border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-400/35 dark:bg-cyan-500/15 dark:text-cyan-300",
        dotClass: "bg-cyan-500 dark:bg-cyan-400",
      };
    case "bnc":
      return {
        label,
        badgeClass:
          "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-300",
        dotClass: "bg-orange-500 dark:bg-orange-400",
      };
    case "other":
    default:
      return {
        label,
        badgeClass:
          "border-slate-200 bg-slate-100 text-slate-700 dark:border-[#3A424E] dark:bg-[#2B3139]/80 dark:text-[#EAECEF]",
        dotClass: "bg-slate-400 dark:bg-[#848E9C]",
      };
  }
}

/**
 * Evalúa si el `payMethodName` de una orden coincide con una búsqueda o filtro bancario,
 * contemplando alias entre Binance SAPI y nombres locales (`BBVA` <-> `Provincial`,
 * `BancoDeVenezuela` <-> `Venezuela` / `Banco de Venezuela`, `PagoMovil` <-> `Pago Móvil`, `BNCBancoNacional` <-> `BNC`).
 */
export function matchesPayMethodQuery(
  rawPayMethod: string | undefined | null,
  query: string
): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;

  const formattedMethod = formatPayMethodLabel(rawPayMethod);
  const normRaw = normalizeSearchText(rawPayMethod);
  const normFormatted = normalizeSearchText(formattedMethod);
  if (normRaw.includes(normQuery) || normFormatted.includes(normQuery)) {
    return true;
  }

  const queryMeta = resolveSinglePayMethodMeta(query);
  if (queryMeta.themeKey !== "other") {
    const normQueryCanonical = normalizeSearchText(queryMeta.label);
    if (normFormatted.includes(normQueryCanonical)) {
      return true;
    }
  }

  const keyQuery = normQuery.replace(/[^a-z0-9]/g, "");
  if (!keyQuery) return false;
  const keyRaw = normRaw.replace(/[^a-z0-9]/g, "");
  const keyFormatted = normFormatted.replace(/[^a-z0-9]/g, "");
  return keyRaw.includes(keyQuery) || keyFormatted.includes(keyQuery);
}

/**
 * Devuelve los términos SQL (`ILIKE %term%`) para filtrar `pay_method_name` en PostgreSQL
 * cubriendo las variantes reales que envía Binance SAPI y registros históricos.
 */
export function resolvePayMethodSqlPatterns(bankFilter: string): readonly string[] {
  const trimmed = bankFilter.trim();
  if (!trimmed) return [];
  const key = normalizePayMethodKey(trimmed);

  switch (key) {
    case "provincial":
    case "bbva":
    case "bbvabank":
    case "bbvaprovincial":
      return ["Provincial", "BBVA"];
    case "venezuela":
    case "bancodevenezuela":
    case "bdv":
      return ["Venezuela", "BancoDeVenezuela"];
    case "pagomovil":
      return ["PagoMovil", "Pago Móvil", "Pago Movil"];
    case "bnc":
    case "bncbanconacional":
      return ["BNC"];
    default:
      return [trimmed];
  }
}

/** Inicio de vigencia de la comisión bancaria de Pago Móvil: 01/12/2026 00:00:00 VET (-4:00 UTC) */
export const PAGO_MOVIL_FEE_EFFECTIVE_DATE_ISO = "2026-12-01";
export const PAGO_MOVIL_FEE_EFFECTIVE_START_MS = Date.UTC(2026, 11, 1, 4, 0, 0, 0);
export const PAGO_MOVIL_FEE_RATE = new Decimal("0.003"); // 0.30% BCV P2P
export const PAGO_MOVIL_MIN_FEE_VES = new Decimal("14"); // Piso mínimo BCV: Bs. 14.00

/**
 * Verifica que el método de pago de la orden sea EXCLUSIVAMENTE Pago Móvil
 * (descarta otros bancos o cadenas mixtas como "Banesco,PagoMovil").
 */
export function isStrictPagoMovilMethod(
  rawPayMethod: string | undefined | null
): boolean {
  const raw = String(rawPayMethod ?? "").trim();
  if (!raw) return false;
  const parts = raw
    .split(/[,|/]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every(
    (part) => resolveSinglePayMethodMeta(part).themeKey === "pagomovil"
  );
}

function isOrderOnOrAfterPagoMovilEffectiveDate(order: {
  readonly dateIsoVet?: string | null;
  readonly createTimeMs?: number | null;
  readonly timeVetLabel?: string | null;
}): boolean {
  if (
    typeof order.dateIsoVet === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(order.dateIsoVet.trim())
  ) {
    return order.dateIsoVet.trim() >= PAGO_MOVIL_FEE_EFFECTIVE_DATE_ISO;
  }

  if (
    typeof order.createTimeMs === "number" &&
    Number.isFinite(order.createTimeMs) &&
    order.createTimeMs > 0
  ) {
    return order.createTimeMs >= PAGO_MOVIL_FEE_EFFECTIVE_START_MS;
  }

  if (typeof order.timeVetLabel === "string") {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(order.timeVetLabel.trim());
    if (m) {
      const iso = `${m[3]}-${m[2]}-${m[1]}`;
      return iso >= PAGO_MOVIL_FEE_EFFECTIVE_DATE_ISO;
    }
  }

  return false;
}

/**
 * Calcula la comisión bancaria venezolana de Pago Móvil P2P regulada por el BCV:
 * - Solo aplica desde el `01/12/2026` (VET) en adelante.
 * - Solo aplica a órdenes `COMPLETED` del par `USDT/VES` en dirección `BUY` (COMPRA)
 *   cuyo método de pago sea exclusivamente `Pago Móvil`.
 * - Tarifa BCV Persona Natural P2P: `max(14.00 Bs., totalBs × 0.30%)`, convertida a USDT
 *   usando la tasa exacta `unitPriceVes` de la misma orden.
 */
export function calculateOrderPagoMovilFee(order: {
  readonly tradeType: "BUY" | "SELL";
  readonly orderStatus?: string | null;
  readonly statusCategory?: OrderStatusCategory | null;
  readonly asset?: string | null;
  readonly fiat?: string | null;
  readonly payMethodName?: string | null;
  readonly amountUsdt: string | number | undefined | null;
  readonly unitPriceVes: string | number | undefined | null;
  readonly totalPriceVes?: string | number | undefined | null;
  readonly dateIsoVet?: string | null;
  readonly createTimeMs?: number | null;
  readonly timeVetLabel?: string | null;
}): {
  readonly applied: boolean;
  readonly feeVes: Decimal;
  readonly feeUsdt: Decimal;
} {
  const zero = { applied: false, feeVes: new Decimal(0), feeUsdt: new Decimal(0) };

  if (order.tradeType !== "BUY") return zero;
  if (!isStrictPagoMovilMethod(order.payMethodName)) return zero;
  if (!isOrderOnOrAfterPagoMovilEffectiveDate(order)) return zero;

  const assetUpper = String(order.asset ?? "USDT").trim().toUpperCase();
  const fiatUpper = String(order.fiat ?? "VES").trim().toUpperCase();
  if (assetUpper !== "USDT" || fiatUpper !== "VES") return zero;

  if (order.statusCategory && order.statusCategory !== "COMPLETED") {
    return zero;
  }
  if (order.orderStatus) {
    const rawStatus = order.orderStatus.trim().toUpperCase();
    if (rawStatus !== "COMPLETED" && rawStatus !== "4") {
      return zero;
    }
  }

  try {
    const amtRaw = new Decimal(sanitizeDecimalString(order.amountUsdt));
    const price = new Decimal(sanitizeDecimalString(order.unitPriceVes));
    const parsedTotal = new Decimal(sanitizeDecimalString(order.totalPriceVes));
    const totalBs = parsedTotal.gt(0) ? parsedTotal : amtRaw.mul(price);

    if (totalBs.lte(0) || price.lte(0)) return zero;

    const feeVes = Decimal.max(
      PAGO_MOVIL_MIN_FEE_VES,
      totalBs.mul(PAGO_MOVIL_FEE_RATE)
    );
    const feeUsdt = feeVes.div(price);

    return {
      applied: true,
      feeVes,
      feeUsdt,
    };
  } catch {
    return zero;
  }
}
