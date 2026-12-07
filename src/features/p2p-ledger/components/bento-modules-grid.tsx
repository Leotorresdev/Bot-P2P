"use client";

import * as React from "react";
import {
  Activity,
  ArrowDownUp,
  Award,
  BadgePercent,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  Scale,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  useMerchantBadgeQuery,
  useP2PSummaryQuery,
  useTaxConfigQuery,
  useUpdateMerchantBadgeMutation,
  useUpdateTaxConfigMutation,
  useVenezuelanBanksQuery,
} from "@/features/p2p-ledger/api/use-p2p-queries";
import { TradingViewP2PChart } from "@/features/p2p-ledger/components/tradingview-p2p-chart";
import { CompactOperationsPanel } from "@/features/p2p-ledger/components/compact-operations-panel";
import { ShiftControlPanel } from "@/features/p2p-ledger/components/shift-control-panel";
import {
  MERCHANT_BADGE_META,
  type LotMethod,
  type MerchantBadgeType,
  type PeriodFilter,
} from "@/features/p2p-ledger/schemas/p2p.schemas";
import { useLedgerUiStore } from "@/features/p2p-ledger/store/use-ledger-ui-store";
import {
  formatDecimalWithCommas,
  formatUsdtAmount,
  formatVesAmount,
  isDecimalNonNegative,
} from "@/lib/format-currency";
import { cn } from "@/lib/utils";

interface BentoModulesGridProps {
  readonly period: PeriodFilter;
  readonly onPeriodChange: (period: PeriodFilter) => void;
  readonly method: LotMethod;
  readonly selectedDate: string;
  readonly onSelectedDateChange: (dateIso: string) => void;
  readonly selectedMonth: string;
  readonly onSelectedMonthChange: (monthIso: string) => void;
  readonly selectedBank: string | null;
  readonly onSelectBank: (bank: string | null) => void;
  readonly onOpenFullLedger: () => void;
  readonly hideLiveMarketSection?: boolean;
}

const BADGE_ORDER: readonly MerchantBadgeType[] = ["BRONZE", "SILVER", "GOLD"];

const BADGE_STYLES: Record<
  MerchantBadgeType,
  { readonly active: string; readonly inactive: string }
> = {
  BRONZE: {
    active:
      "border-amber-600 bg-amber-950 text-amber-100 shadow-xs ring-1 ring-amber-400/50 dark:border-[#F0B90B] dark:bg-[#F0B90B]/20 dark:text-[#FCD535]",
    inactive:
      "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/70 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C] dark:hover:border-[#F0B90B]/50 dark:hover:text-[#EAECEF]",
  },
  SILVER: {
    active:
      "border-slate-700 bg-slate-800 text-white shadow-xs ring-1 ring-slate-400/50 dark:border-[#EAECEF]/60 dark:bg-[#EAECEF]/15 dark:text-[#EAECEF]",
    inactive:
      "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C] dark:hover:border-[#848E9C] dark:hover:text-[#EAECEF]",
  },
  GOLD: {
    active:
      "border-yellow-500 bg-yellow-500 text-slate-950 shadow-xs ring-1 ring-yellow-300 dark:border-[#FCD535] dark:bg-[#FCD535] dark:text-[#0B0E11]",
    inactive:
      "border-slate-200 bg-white text-slate-700 hover:border-yellow-400 hover:bg-yellow-50/70 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C] dark:hover:border-[#FCD535]/60 dark:hover:text-[#EAECEF]",
  },
};

interface BankCardTheme {
  readonly bg: string;
  readonly activeBg: string;
  readonly border: string;
  readonly activeRing: string;
  readonly dot: string;
  readonly titleText: string;
  readonly badgeBg: string;
  readonly badgeText: string;
}

const DEFAULT_BANK_THEME: BankCardTheme = {
  bg: "bg-slate-50/70 hover:bg-slate-50",
  activeBg: "bg-slate-50",
  border: "border-slate-200",
  activeRing: "ring-2 ring-emerald-500 border-emerald-500",
  dot: "bg-slate-500",
  titleText: "text-slate-900",
  badgeBg: "bg-slate-200/80",
  badgeText: "text-slate-800",
};

const BANK_COLOR_THEMES: Record<string, BankCardTheme> = {
  Banesco: {
    bg: "bg-emerald-50/60 hover:bg-emerald-50",
    activeBg: "bg-emerald-50",
    border: "border-emerald-200/80",
    activeRing: "ring-2 ring-emerald-500 border-emerald-500",
    dot: "bg-emerald-500",
    titleText: "text-emerald-900",
    badgeBg: "bg-emerald-100/90",
    badgeText: "text-emerald-800",
  },
  "Pago Móvil": {
    bg: "bg-violet-50/60 hover:bg-violet-50",
    activeBg: "bg-violet-50",
    border: "border-violet-200/80",
    activeRing: "ring-2 ring-violet-500 border-violet-500",
    dot: "bg-violet-500",
    titleText: "text-violet-900",
    badgeBg: "bg-violet-100/90",
    badgeText: "text-violet-800",
  },
  Mercantil: {
    bg: "bg-blue-50/60 hover:bg-blue-50",
    activeBg: "bg-blue-50",
    border: "border-blue-200/80",
    activeRing: "ring-2 ring-blue-500 border-blue-500",
    dot: "bg-blue-600",
    titleText: "text-blue-900",
    badgeBg: "bg-blue-100/90",
    badgeText: "text-blue-800",
  },
  BBVA: {
    bg: "bg-sky-50/60 hover:bg-sky-50",
    activeBg: "bg-sky-50",
    border: "border-sky-200/80",
    activeRing: "ring-2 ring-sky-500 border-sky-500",
    dot: "bg-sky-500",
    titleText: "text-sky-900",
    badgeBg: "bg-sky-100/90",
    badgeText: "text-sky-800",
  },
  "Banco de Venezuela": {
    bg: "bg-rose-50/60 hover:bg-rose-50",
    activeBg: "bg-rose-50",
    border: "border-rose-200/80",
    activeRing: "ring-2 ring-rose-500 border-rose-500",
    dot: "bg-rose-600",
    titleText: "text-rose-950",
    badgeBg: "bg-rose-100/90",
    badgeText: "text-rose-800",
  },
  Bancamiga: {
    bg: "bg-teal-50/60 hover:bg-teal-50",
    activeBg: "bg-teal-50",
    border: "border-teal-200/80",
    activeRing: "ring-2 ring-teal-500 border-teal-500",
    dot: "bg-teal-500",
    titleText: "text-teal-950",
    badgeBg: "bg-teal-100/90",
    badgeText: "text-teal-800",
  },
  BNC: {
    bg: "bg-amber-50/60 hover:bg-amber-50",
    activeBg: "bg-amber-50",
    border: "border-amber-200/80",
    activeRing: "ring-2 ring-amber-500 border-amber-500",
    dot: "bg-amber-600",
    titleText: "text-amber-950",
    badgeBg: "bg-amber-100/90",
    badgeText: "text-amber-800",
  },
};

function formatSignedBankMetric(
  rawValue: string | undefined,
  suffix: string
): { readonly label: string; readonly isPositive: boolean } {
  const cleaned = (rawValue ?? "0")
    .replace(/Bs\.?/gi, "")
    .replace(/%/g, "")
    .trim();
  const formatted = formatDecimalWithCommas(cleaned, 2);
  const isPositive = !formatted.startsWith("-");
  const signed = isPositive ? `+${formatted}` : formatted;
  return {
    label: `${signed}${suffix}`,
    isPositive,
  };
}

export function BentoModulesGrid({
  period,
  onPeriodChange,
  method,
  selectedDate,
  onSelectedDateChange,
  selectedMonth,
  onSelectedMonthChange,
  selectedBank,
  onSelectBank,
  onOpenFullLedger,
  hideLiveMarketSection = false,
}: BentoModulesGridProps) {
  const { setClosingExportModalOpen } = useLedgerUiStore();

  const [buyBrechaAmount, setBuyBrechaAmount] = React.useState<number>(100_000);
  const [sellBrechaAmount, setSellBrechaAmount] =
    React.useState<number>(100_000);
  const [badgeFeedback, setBadgeFeedback] = React.useState<string | null>(null);
  const [isEditingSeniat, setIsEditingSeniat] = React.useState(false);
  const [seniatInput, setSeniatInput] = React.useState<string>("");

  const summaryQuery = useP2PSummaryQuery({
    period,
    method,
    date: period === "DAY" ? selectedDate : undefined,
    month: period === "MONTH" ? selectedMonth : undefined,
  });

  const badgeQuery = useMerchantBadgeQuery();
  const taxConfigQuery = useTaxConfigQuery();
  const updateBadgeMutation = useUpdateMerchantBadgeMutation();
  const updateTaxConfigMutation = useUpdateTaxConfigMutation();
  const banksQuery = useVenezuelanBanksQuery(buyBrechaAmount, sellBrechaAmount, {
    enabled: !hideLiveMarketSection,
  });

  const summary = summaryQuery.data;
  const banks = banksQuery.data ?? [];
  const effectiveSelectedBank =
    selectedBank ?? (banks[0]?.bankName || "Banesco");

  const activeBadge: MerchantBadgeType =
    badgeQuery.data?.badge ?? summary?.merchantBadge ?? "BRONZE";
  const activeBadgeMeta = MERCHANT_BADGE_META[activeBadge];
  const currentSeniatPct =
    taxConfigQuery.data?.seniatTaxPercent ??
    (summary?.seniatTaxRatePercent ? Number(summary.seniatTaxRatePercent) : 16);

  const handleSelectBadge = async (badge: MerchantBadgeType) => {
    if (badge === activeBadge || updateBadgeMutation.isPending) return;
    setBadgeFeedback(null);
    try {
      await updateBadgeMutation.mutateAsync(badge);
    } catch (error) {
      setBadgeFeedback(
        error instanceof Error
          ? error.message
          : "No se pudo cambiar la insignia."
      );
    }
  };

  const handleSaveSeniatRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(seniatInput);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 99) {
      setBadgeFeedback("El % SENIAT debe estar entre 0 y 99.");
      return;
    }
    setBadgeFeedback(null);
    try {
      await updateTaxConfigMutation.mutateAsync({
        seniatTaxPercent: parsed,
        makerFeePercent: activeBadgeMeta.feePercent,
      });
      setIsEditingSeniat(false);
    } catch (error) {
      setBadgeFeedback(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar el % SENIAT."
      );
    }
  };

  const brechaPositive = isDecimalNonNegative(summary?.brechaPointsVes);
  const netPositive = !(summary?.isNetProfitNegative ?? false);

  return (
    <section className="flex flex-col gap-3">
      {/* ================================================================= */}
      {/* PANEL SUPERIOR DE CONTROL DE JORNADA (INICIAR / CERRAR / CIERRES) */}
      {/* ================================================================= */}
      <ShiftControlPanel mode="FULL_RESULTS" />

      {/* ================================================================= */}
      {/* BARRA SUPERIOR PERSISTENTE: INSIGNIA + PERÍODO + PROMEDIO + CIERRE */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20] lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:px-3.5 lg:py-2.5">
        {/* Selector de Período KPI (primero en móvil para acceso rápido) */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:order-2">
          {/* Chips de Período */}
          <div className="grid grid-cols-4 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-[#2B3139] dark:bg-[#0B0E11] sm:inline-flex">
            {(
              [
                { id: "TODAY", label: "Hoy" },
                { id: "MONTH", label: "Mes" },
                { id: "DAY", label: "Día" },
                { id: "30D", label: "30D" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPeriodChange(item.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-all sm:py-1",
                  period === item.id
                    ? "bg-slate-900 text-white shadow-xs dark:bg-[#FCD535] dark:text-[#0B0E11]"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#848E9C] dark:hover:text-[#EAECEF]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {period === "DAY" && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onSelectedDateChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:focus:border-[#FCD535] sm:w-auto sm:py-1 sm:text-[11px]"
              title="Seleccionar día calendario (VET)"
            />
          )}

          {period === "MONTH" && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectedMonthChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:focus:border-[#FCD535] sm:w-auto sm:py-1 sm:text-[11px]"
              title="Seleccionar mes calendario (VET)"
            />
          )}

          {/* Botón Descargar Cierre del Día o Mes (en desktop; en móvil está en el bottom bar y abajo) */}
          <button
            type="button"
            onClick={() => setClosingExportModalOpen(true)}
            className="hidden items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#FCD535] dark:text-[#0B0E11] dark:hover:bg-[#F0B90B] sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Cierre Día / Mes</span>
          </button>
        </div>

        {/* Selector Persistente de Insignia de Comerciante Verificado + SENIAT */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:order-1">
          <div className="hidden items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-[#EAECEF] sm:flex">
            <Award className="h-4 w-4 text-amber-500 dark:text-[#FCD535]" />
            <span>Insignia Verificada:</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
            {BADGE_ORDER.map((badgeKey) => {
              const meta = MERCHANT_BADGE_META[badgeKey];
              const isSelected = activeBadge === badgeKey;
              return (
                <button
                  key={badgeKey}
                  type="button"
                  disabled={updateBadgeMutation.isPending}
                  onClick={() => void handleSelectBadge(badgeKey)}
                  className={cn(
                    "inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition-all disabled:opacity-60 sm:gap-1.5 sm:px-2.5 sm:text-xs",
                    isSelected
                      ? BADGE_STYLES[badgeKey].active
                      : BADGE_STYLES[badgeKey].inactive
                  )}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                  <span
                    className={cn(
                      "hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums sm:inline",
                      isSelected
                        ? "bg-white/20 text-current dark:bg-black/20"
                        : "bg-slate-100 text-slate-600 dark:bg-[#0B0E11] dark:text-[#848E9C]"
                    )}
                  >
                    {meta.feeLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden h-5 w-px bg-slate-200 dark:bg-[#2B3139] sm:block" />

          {/* Porcentaje SENIAT configurable + Cierre móvil */}
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center">
            {isEditingSeniat ? (
              <form
                onSubmit={handleSaveSeniatRate}
                className="col-span-2 inline-flex items-center justify-between gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 dark:border-[#FCD535]/40 dark:bg-[#1E2329] sm:col-span-1 sm:py-1"
              >
                <div className="flex items-center gap-1">
                  <BadgePercent className="h-3.5 w-3.5 text-amber-600 dark:text-[#FCD535]" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-[#EAECEF]">
                    SENIAT:
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    step="0.5"
                    value={seniatInput}
                    onChange={(e) => setSeniatInput(e.target.value)}
                    aria-label="Porcentaje SENIAT"
                    className="w-14 rounded-lg border border-slate-200 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-[#2B3139] dark:bg-[#0B0E11] dark:text-[#EAECEF] dark:focus:border-[#FCD535]"
                  />
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#848E9C]">
                    %
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="submit"
                    disabled={updateTaxConfigMutation.isPending}
                    title="Guardar porcentaje SENIAT"
                    className="rounded-lg bg-emerald-600 p-1 text-white transition hover:bg-emerald-700 disabled:opacity-60 dark:bg-[#0ECB81] dark:text-[#0B0E11]"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingSeniat(false);
                      setBadgeFeedback(null);
                    }}
                    title="Cancelar"
                    className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-200/70 dark:text-[#848E9C] dark:hover:bg-[#2B3139]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSeniatInput(String(currentSeniatPct));
                  setIsEditingSeniat(true);
                  setBadgeFeedback(null);
                }}
                title="Editar porcentaje SENIAT mostrado al Contador"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-amber-300 hover:bg-amber-50/70 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:hover:border-[#FCD535]/50"
              >
                <BadgePercent className="h-3.5 w-3.5 text-amber-600 dark:text-[#FCD535]" />
                <span>SENIAT {currentSeniatPct}%</span>
                <Pencil className="h-3 w-3 text-slate-400 dark:text-[#848E9C]" />
              </button>
            )}

            {!isEditingSeniat && (
              <button
                type="button"
                onClick={() => setClosingExportModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all active:scale-[0.98] dark:bg-[#FCD535] dark:text-[#0B0E11] sm:hidden"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Cierre Excel</span>
              </button>
            )}
          </div>

          {badgeFeedback && (
            <span className="text-[11px] font-semibold text-rose-600 dark:text-[#F6465D]">
              {badgeFeedback}
            </span>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 8 TARJETAS KPI EN TIEMPO REAL (MOTOR DE VUELTA Y BRECHA)          */}
      {/* ================================================================= */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        {/* KPI 1: Ganancia Neta Final */}
        <div
          className={cn(
            "relative col-span-2 overflow-hidden rounded-2xl border p-3.5 shadow-xs transition-all dark:bg-[#181A20] sm:col-span-1",
            netPositive
              ? "border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-white to-white dark:border-[#0ECB81]/30 dark:from-[#0ECB81]/10 dark:via-[#181A20] dark:to-[#181A20]"
              : "border-rose-200/90 bg-gradient-to-br from-rose-50/90 via-white to-white dark:border-[#F6465D]/30 dark:from-[#F6465D]/10 dark:via-[#181A20] dark:to-[#181A20]"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#848E9C]">
              Ganancia Neta Final
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                netPositive
                  ? "bg-emerald-100 text-emerald-800 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                  : "bg-rose-100 text-rose-800 dark:bg-[#F6465D]/15 dark:text-[#F6465D]"
              )}
            >
              {netPositive ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              <span>Neta Real</span>
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={cn(
                "font-mono text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl",
                netPositive
                  ? "text-emerald-700 dark:text-[#0ECB81]"
                  : "text-rose-700 dark:text-[#F6465D]"
              )}
            >
              {summary
                ? `${netPositive ? "+" : ""}${formatUsdtAmount(summary.netProfitUsdt)}`
                : "0.00 USDT"}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-[#848E9C]">
            <span className="font-mono tabular-nums dark:text-[#EAECEF]">
              {summary
                ? `${netPositive ? "+" : ""}${formatVesAmount(summary.netProfitVes)}`
                : "0.00 Bs."}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#848E9C]">
              Bruta − Com. Total
            </span>
          </div>
        </div>

        {/* KPI 2: Ganancia Bruta & Volumen de la Vuelta */}
        <div className="col-span-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20] sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#848E9C]">
              Ganancia Bruta (Vuelta)
            </span>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-indigo-700 dark:bg-[#FCD535]/15 dark:text-[#FCD535]">
              Vuelta:{" "}
              {summary
                ? formatDecimalWithCommas(summary.vueltaVolumeUsdt)
                : "0.00"}{" "}
              USDT
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-[#EAECEF]">
              {summary ? formatVesAmount(summary.grossProfitVes) : "0.00 Bs."}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="font-mono font-semibold tabular-nums text-slate-600 dark:text-[#848E9C]">
              Eq:{" "}
              {summary
                ? formatUsdtAmount(summary.grossProfitUsdt)
                : "0.00 USDT"}
            </span>
            {summary?.pendingDirection === "BUY_BACK" && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-[#FCD535]/15 dark:text-[#FCD535]">
                Por recomprar: {formatDecimalWithCommas(summary.pendingUsdt)}{" "}
                USDT
              </span>
            )}
            {summary?.pendingDirection === "SELL_OUT" && (
              <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-500/15 dark:text-sky-400">
                Por vender: {formatDecimalWithCommas(summary.pendingUsdt)} USDT
              </span>
            )}
            {(!summary || summary.pendingDirection === "NONE") && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]">
                <CheckCircle2 className="h-2.5 w-2.5" />
                Ciclo 100%
              </span>
            )}
          </div>
          {summary?.grossBoughtUsdt && (
            <p className="mt-1 font-mono text-[10px] text-slate-400 dark:text-[#848E9C]">
              Base:{" "}
              <strong className="text-slate-600 dark:text-[#EAECEF]">
                {formatDecimalWithCommas(summary.grossBoughtUsdt)} USDT bruto
              </strong>{" "}
              × {summary.brechaPointsVes} pts
            </p>
          )}
        </div>

        {/* KPI 3: Precio Promedio Venta vs Compra & Brecha de Puntos */}
        <div className="col-span-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20] sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#848E9C]">
              Promedios &amp; Brecha
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums",
                brechaPositive
                  ? "bg-emerald-100 text-emerald-800 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                  : "bg-rose-100 text-rose-800 dark:bg-[#F6465D]/15 dark:text-[#F6465D]"
              )}
            >
              <Scale className="h-3 w-3" />
              {summary
                ? `${brechaPositive ? "+" : ""}${formatDecimalWithCommas(summary.brechaPointsVes)} pts`
                : "+0.00 pts"}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-emerald-50/70 px-2 py-1 dark:bg-[#0ECB81]/10">
              <p className="text-[10px] font-bold text-emerald-700 dark:text-[#0ECB81]">
                Prom. Venta
              </p>
              <p className="font-mono text-xs font-extrabold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                {summary
                  ? formatDecimalWithCommas(summary.activeAvgSellRateVes)
                  : "0.00"}{" "}
                Bs
              </p>
            </div>
            <div className="rounded-xl bg-rose-50/70 px-2 py-1 dark:bg-[#F6465D]/10">
              <p className="text-[10px] font-bold text-rose-700 dark:text-[#F6465D]">
                Prom. Compra
              </p>
              <p className="font-mono text-xs font-extrabold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                {summary
                  ? formatDecimalWithCommas(summary.activeAvgBuyRateVes)
                  : "0.00"}{" "}
                Bs
              </p>
            </div>
          </div>
          <p className="mt-1 text-[10px] text-slate-400 dark:text-[#848E9C]">
            Cálculo:{" "}
            <strong className="text-slate-600 dark:text-[#EAECEF]">
              Ponderado (Σ Bs ÷ Σ USDT)
            </strong>
          </p>
        </div>

        {/* KPI 4: Comisión Total (Binance + Pago Móvil 0.30% en Compras) */}
        <div className="col-span-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20] sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#848E9C]">
              Comisión Total {activeBadgeMeta.emoji}
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-amber-800 dark:bg-[#FCD535]/15 dark:text-[#FCD535]">
              Binance + PM 0.30%
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-extrabold tracking-tight tabular-nums text-amber-700 dark:text-[#FCD535]">
              -
              {summary
                ? formatUsdtAmount(summary.volumeCommissionUsdt)
                : "0.00 USDT"}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-[#848E9C]">
            <span className="font-mono tabular-nums dark:text-[#EAECEF]">
              -
              {summary
                ? formatVesAmount(summary.volumeCommissionVes)
                : "0.00 Bs."}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-[#848E9C]">
              Solo COMPLETED
            </span>
          </div>
          {summary &&
            summary.pagoMovilCommissionUsdt &&
            summary.pagoMovilCommissionUsdt !== "0.00" && (
              <p className="mt-1 font-mono text-[10px] text-slate-400 dark:text-[#848E9C]">
                Bin:{" "}
                <strong className="text-slate-600 dark:text-[#EAECEF]">
                  -
                  {formatDecimalWithCommas(
                    summary.binanceCommissionUsdt ??
                      summary.totalBinanceFeesUsdt
                  )}
                </strong>{" "}
                · Pago Móvil:{" "}
                <strong className="text-violet-700 dark:text-violet-300">
                  -{formatDecimalWithCommas(summary.pagoMovilCommissionUsdt)}{" "}
                  USDT
                </strong>
              </p>
            )}
        </div>

        {/* KPI 5: Total Vendidos (VENTA - Rojo Binance) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-[#848E9C]">
              Total Vendidos (VENTA)
            </span>
            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-rose-700 dark:bg-[#F6465D]/15 dark:text-[#F6465D]">
              {summary?.completedSellCount ?? 0} comp.
            </span>
          </div>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-rose-700 dark:text-[#F6465D]">
            {summary ? formatUsdtAmount(summary.totalSoldUsdt) : "0.00 USDT"}
          </p>
          <p className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-[#848E9C]">
            {summary ? formatVesAmount(summary.totalSoldVes) : "0.00 Bs."}
          </p>
          {summary?.grossSoldUsdt && (
            <p className="mt-0.5 font-mono text-[10px] text-slate-400 dark:text-[#848E9C]">
              App Binance · Bruto:{" "}
              <strong className="text-slate-600 dark:text-[#EAECEF]">
                {formatDecimalWithCommas(summary.grossSoldUsdt)} USDT
              </strong>
            </p>
          )}
        </div>

        {/* KPI 6: Total Comprados (COMPRA - Verde Binance) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-[#848E9C]">
              Total Comprados (COMPRA)
            </span>
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]">
              {summary?.completedBuyCount ?? 0} comp.
            </span>
          </div>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-emerald-700 dark:text-[#0ECB81]">
            {summary ? formatUsdtAmount(summary.totalBoughtUsdt) : "0.00 USDT"}
          </p>
          <p className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-[#848E9C]">
            {summary ? formatVesAmount(summary.totalBoughtVes) : "0.00 Bs."}
          </p>
          {summary?.grossBoughtUsdt && (
            <p className="mt-0.5 font-mono text-[10px] text-slate-400 dark:text-[#848E9C]">
              App Binance · Bruto:{" "}
              <strong className="text-slate-600 dark:text-[#EAECEF]">
                {formatDecimalWithCommas(summary.grossBoughtUsdt)} USDT
              </strong>
            </p>
          )}
        </div>

        {/* KPI 7: Volumen Total Movido (Compra + Venta) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-[#848E9C]">
              Volumen Total Movido
            </span>
            <ArrowDownUp className="h-3.5 w-3.5 text-indigo-600 dark:text-[#FCD535]" />
          </div>
          <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-[#EAECEF]">
            {summary ? formatUsdtAmount(summary.totalVolumeUsdt) : "0.00 USDT"}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-[#848E9C]">
            <span>{summary?.totalOrdersInPeriod ?? 0} totales</span>
            <span>·</span>
            <span className="text-slate-600 dark:text-[#EAECEF]">
              {summary?.cancelledCount ?? 0} canc
            </span>
            {(summary?.appealCount ?? 0) > 0 && (
              <>
                <span>·</span>
                <span className="font-bold text-amber-700 dark:text-[#FCD535]">
                  {summary?.appealCount} apel
                </span>
              </>
            )}
          </div>
        </div>

        {/* KPI 8: Período Activo y Corte VET */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-[#848E9C]">
              Período &amp; Corte VET
            </span>
            <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-[#0ECB81]" />
          </div>
          <p className="mt-1 truncate text-sm font-extrabold text-slate-900 dark:text-[#EAECEF]">
            {summary?.periodLabel ?? "Cargando..."}
          </p>
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-[#848E9C]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {summary?.nextClosingTimeVet ?? "Cierre Manual"}
            </span>
            <button
              type="button"
              onClick={() => setClosingExportModalOpen(true)}
              className="font-bold text-emerald-700 underline-offset-2 hover:underline dark:text-[#FCD535]"
            >
              Exportar
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* ZONA CENTRAL: GRÁFICA LIVE TRADINGVIEW + MONITOR 7 BANCOS + ESPEJO */}
      {/* ================================================================= */}
      {hideLiveMarketSection ? (
        <CompactOperationsPanel
          summary={summary}
          period={period}
          date={period === "DAY" ? selectedDate : undefined}
          month={period === "MONTH" ? selectedMonth : undefined}
          onOpenFullLedger={onOpenFullLedger}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Columna Izquierda (7/12): Gráfica 1H VET + Monitor en Vivo 7 Bancos */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <TradingViewP2PChart
            selectedBank={effectiveSelectedBank}
            onSelectBank={(bankName) => onSelectBank(bankName)}
            height={305}
            compact
          />

          {/* Monitor de Brechas en Vivo (7 Bancos Venezuela) */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Brechas en Vivo por Banco (1er Anuncio Merchant Verificado)
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Haz clic en un banco para ver su gráfica horaria 24/7 (-4:00 UTC)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 dark:border-[#0ECB81]/45 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]">
                  <span>Venta Bs:</span>
                  <input
                    type="number"
                    min={50}
                    max={50_000_000}
                    step={5000}
                    value={sellBrechaAmount}
                    onChange={(e) =>
                      setSellBrechaAmount(Math.max(50, Number(e.target.value) || 1000))
                    }
                    className="w-20 bg-transparent font-mono text-[11px] font-extrabold text-slate-900 focus:outline-none dark:text-[#EAECEF]"
                  />
                </label>

                <label className="flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50/70 px-2.5 py-1 text-[10px] font-extrabold text-rose-800 dark:border-[#F6465D]/45 dark:bg-[#F6465D]/15 dark:text-[#F6465D]">
                  <span>Compra Bs:</span>
                  <input
                    type="number"
                    min={50}
                    max={50_000_000}
                    step={5000}
                    value={buyBrechaAmount}
                    onChange={(e) =>
                      setBuyBrechaAmount(Math.max(50, Number(e.target.value) || 1000))
                    }
                    className="w-20 bg-transparent font-mono text-[11px] font-extrabold text-slate-900 focus:outline-none dark:text-[#EAECEF]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => void banksQuery.refetch()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                  title="Actualizar cotizaciones Binance C2C"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3",
                      banksQuery.isFetching && "animate-spin text-emerald-600"
                    )}
                  />
                  <span>Vivo</span>
                </button>
              </div>
            </div>

            {banksQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-44 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {banks.map((bank) => {
                  const isActiveBank = effectiveSelectedBank === bank.bankName;
                  const theme =
                    BANK_COLOR_THEMES[bank.bankName] ?? DEFAULT_BANK_THEME;
                  const brechaFormatted = formatSignedBankMetric(
                    bank.brechaPointsVes,
                    " Bs"
                  );
                  const spreadFormatted = formatSignedBankMetric(
                    bank.spreadPercent,
                    "%"
                  );

                  return (
                    <button
                      key={bank.bankName}
                      type="button"
                      onClick={() => onSelectBank(bank.bankName)}
                      className={cn(
                        "group flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-all duration-150 active:scale-[0.98]",
                        theme.border,
                        isActiveBank
                          ? cn(theme.activeBg, theme.activeRing, "shadow-md")
                          : theme.bg
                      )}
                    >
                      {/* Fila 1: Nombre completo del banco y estado API */}
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 shrink-0 rounded-full",
                              theme.dot
                            )}
                          />
                          <span
                            className={cn(
                              "text-xs font-extrabold leading-tight",
                              theme.titleText
                            )}
                          >
                            {bank.bankName}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold",
                            theme.badgeBg,
                            theme.badgeText
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              bank.isLiveApi ? "bg-emerald-500" : "bg-amber-400"
                            )}
                          />
                          <span>{bank.isLiveApi ? "Vivo" : "Base"}</span>
                        </span>
                      </div>

                      {/* Fila 2: Puntos de brecha en grande y spread % */}
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Puntos de Brecha
                        </span>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={cn(
                              "font-display text-xl font-extrabold tracking-tight",
                              brechaFormatted.isPositive
                                ? "text-slate-900"
                                : "text-rose-700"
                            )}
                          >
                            {brechaFormatted.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-extrabold",
                              spreadFormatted.isPositive
                                ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                                : "border-rose-300 bg-rose-100 text-rose-800"
                            )}
                          >
                            {spreadFormatted.label}
                          </span>
                        </div>
                      </div>

                      {/* Fila 3: Detalle de los 1eros Anuncios Venta (Verde) y Compra (Rojo) */}
                      <div className="flex flex-col gap-1.5 rounded-lg border border-black/5 bg-white/80 p-2.5 text-[11px]">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 font-extrabold text-emerald-700">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                              <span>Venta (1ro):</span>
                            </span>
                            <span className="font-mono font-extrabold text-slate-900">
                              {formatDecimalWithCommas(bank.sellRate2nd)} Bs.
                            </span>
                          </div>
                          {bank.merchantSellNick && (
                            <span className="truncate pl-2.5 text-[10px] text-slate-500">
                              por {bank.merchantSellNick}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col gap-0.5 border-t border-black/5 pt-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 font-extrabold text-rose-700">
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                              <span>Compra (1ro):</span>
                            </span>
                            <span className="font-mono font-extrabold text-slate-900">
                              {formatDecimalWithCommas(bank.buyRate2nd)} Bs.
                            </span>
                          </div>
                          {bank.merchantBuyNick && (
                            <span className="truncate pl-2.5 text-[10px] text-slate-500">
                              por {bank.merchantBuyNick}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Fila 4: Footer con filtros activos y acción de gráfica */}
                      <div className="flex items-center justify-between gap-2 border-t border-black/5 pt-1.5 text-[10px] font-semibold text-slate-500">
                        <span
                          className="truncate font-mono"
                          title={`Compra: ${formatDecimalWithCommas(bank.buyFilterAmountVes, 0)} Bs. | Venta: ${formatDecimalWithCommas(bank.sellFilterAmountVes, 0)} Bs.`}
                        >
                          C: {formatDecimalWithCommas(bank.buyFilterAmountVes, 0)} · V:{" "}
                          {formatDecimalWithCommas(bank.sellFilterAmountVes, 0)} Bs
                        </span>
                        <span className="shrink-0 font-bold text-slate-700 group-hover:text-slate-950">
                          {isActiveBank ? "Gráfica activa ✓" : "Ver gráfica →"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Columna Derecha (5/12): Espejo Exacto Binance P2P en Tiempo Real */}
        <div className="lg:col-span-5">
          <CompactOperationsPanel
            summary={summary}
            period={period}
            date={period === "DAY" ? selectedDate : undefined}
            month={period === "MONTH" ? selectedMonth : undefined}
            onOpenFullLedger={onOpenFullLedger}
          />
        </div>
      </div>
      )}

      {/* Pie informativo compacto */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2 text-[11px] text-slate-500 dark:border-[#2B3139] dark:bg-[#181A20] dark:text-[#848E9C]">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-[#0ECB81]" />
          <span>
            Motor de Vuelta &amp; Brecha activo · Comisión Insignia{" "}
            <strong className="text-slate-700 dark:text-[#EAECEF]">
              {activeBadgeMeta.emoji} {activeBadgeMeta.label} ({activeBadgeMeta.feeLabel})
            </strong>{" "}
            aplicada únicamente al volumen con estado{" "}
            <code className="font-mono font-bold text-emerald-700 dark:text-[#0ECB81]">
              COMPLETED
            </code>
            .
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenFullLedger}
          className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-emerald-700 dark:text-[#FCD535] dark:hover:text-[#F0B90B]"
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Abrir Espejo Completo Binance P2P</span>
        </button>
      </div>
    </section>
  );
}
