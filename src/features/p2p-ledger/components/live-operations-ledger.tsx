"use client";

import * as React from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  useP2POrdersQuery,
  useP2PSummaryQuery,
  useSyncBinanceMutation,
} from "@/features/p2p-ledger/api/use-p2p-queries";
import type {
  OrderStatusFilter,
  PeriodFilter,
  TradeTypeFilter,
} from "@/features/p2p-ledger/schemas/p2p.schemas";
import { useLedgerUiStore } from "@/features/p2p-ledger/store/use-ledger-ui-store";
import {
  formatBinanceAppOrderUsdt,
  formatDecimalWithCommas,
  formatPayMethodLabel,
  formatUsdtAmount,
  formatVesAmount,
  getPayMethodBadgeStyle,
  getStatusCategoryBadgeStyle,
  getTradeTypeBadgeStyle,
  matchesPayMethodQuery,
  normalizeSearchText,
} from "@/lib/format-currency";
import {
  getCurrentVetDateIso,
  getCurrentVetMonthIso,
} from "@/lib/timezone-utc4";
import { cn } from "@/lib/utils";

interface LiveOperationsLedgerProps {
  readonly onBackToTerminal?: () => void;
}

const BANKS = [
  { value: "Banesco", label: "Banesco" },
  { value: "Pago Móvil", label: "Pago Móvil" },
  { value: "Mercantil", label: "Mercantil" },
  { value: "Provincial", label: "Provincial" },
  { value: "Venezuela", label: "Venezuela" },
  { value: "Bancamiga", label: "Bancamiga" },
  { value: "BNC", label: "BNC" },
] as const;

export function LiveOperationsLedger({
  onBackToTerminal,
}: LiveOperationsLedgerProps) {
  const { setClosingExportModalOpen } = useLedgerUiStore();
  const [period, setPeriod] = React.useState<PeriodFilter>("ALL");
  const [tradeType, setTradeType] = React.useState<TradeTypeFilter>("ALL");
  const [statusFilter, setStatusFilter] =
    React.useState<OrderStatusFilter>("ALL");
  const [bankFilter, setBankFilter] = React.useState<string>("");
  const [dateFilter, setDateFilter] = React.useState<string>("");
  const [monthFilter, setMonthFilter] = React.useState<string>("");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [page, setPage] = React.useState<number>(1);
  const limit = 50;

  React.useEffect(() => {
    setDateFilter((prev) => prev || getCurrentVetDateIso());
    setMonthFilter((prev) => prev || getCurrentVetMonthIso());
  }, []);

  const syncMutation = useSyncBinanceMutation();

  const ordersQuery = useP2POrdersQuery({
    period,
    tradeType,
    status: statusFilter,
    bank: bankFilter || undefined,
    date: period === "DAY" ? dateFilter : undefined,
    month: period === "MONTH" ? monthFilter : undefined,
    page,
    limit,
  });

  const summaryQuery = useP2PSummaryQuery({
    period: period === "ALL" ? "MONTH" : period,
    method: "FIFO",
    date: period === "DAY" ? dateFilter : undefined,
    month: period === "MONTH" ? monthFilter : undefined,
  });

  const ordersData = ordersQuery.data;
  const totalCount = ordersData?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const visibleItems = React.useMemo(() => {
    const items = ordersData?.items ?? [];
    const q = normalizeSearchText(searchQuery);
    if (!q) return items;
    return items.filter(
      (o) =>
        normalizeSearchText(o.orderNumber).includes(q) ||
        normalizeSearchText(o.advNo).includes(q) ||
        normalizeSearchText(o.counterPartNickName).includes(q) ||
        matchesPayMethodQuery(o.payMethodName, searchQuery)
    );
  }, [ordersData?.items, searchQuery]);

  const handleResetFilters = () => {
    setPeriod("ALL");
    setTradeType("ALL");
    setStatusFilter("ALL");
    setBankFilter("");
    setSearchQuery("");
    setPage(1);
  };

  return (
    <section className="flex flex-col gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-[#2B3139] dark:bg-[#181A20] sm:gap-4 sm:p-5">
      {/* Cabecera */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 dark:border-[#2B3139] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 dark:bg-[#0ECB81]" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-[#EAECEF] sm:text-base">
              Historial Íntegro de Órdenes Binance P2P
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#848E9C] sm:text-xs">
            Ordenado por `createTime` descendente en hora oficial VET (`America/Caracas`).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {onBackToTerminal && (
            <button
              type="button"
              onClick={onBackToTerminal}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Centro de Comando</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:py-1.5"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                (syncMutation.isPending || ordersQuery.isFetching) &&
                  "animate-spin text-emerald-600 dark:text-[#FCD535]"
              )}
            />
            <span>Sincronizar</span>
          </button>
          <button
            type="button"
            onClick={() => setClosingExportModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 dark:bg-[#FCD535] dark:text-[#0B0E11] sm:px-3.5 sm:py-1.5"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Cierre Excel/PDF</span>
          </button>
        </div>
      </div>

      {/* Contadores rápidos del resultado filtrado */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-[#2B3139] dark:bg-[#0B0E11] sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-slate-500 dark:text-[#848E9C]">
            Totales
          </p>
          <p className="font-mono text-sm font-extrabold text-slate-900 dark:text-[#EAECEF] sm:text-base">
            {totalCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-2.5 py-2 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/10 sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-emerald-700 dark:text-[#0ECB81]">
            Comp.
          </p>
          <p className="font-mono text-sm font-extrabold text-emerald-800 dark:text-[#0ECB81] sm:text-base">
            {ordersData?.completedCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-100/70 px-2.5 py-2 dark:border-[#2B3139] dark:bg-[#1E2329] sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-slate-600 dark:text-[#848E9C]">
            Canc.
          </p>
          <p className="font-mono text-sm font-extrabold text-slate-800 dark:text-[#EAECEF] sm:text-base">
            {ordersData?.cancelledCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-2 dark:border-[#FCD535]/30 dark:bg-[#FCD535]/10 sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-amber-700 dark:text-[#FCD535]">
            Apel.
          </p>
          <p className="font-mono text-sm font-extrabold text-amber-800 dark:text-[#FCD535] sm:text-base">
            {ordersData?.appealCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-2.5 py-2 dark:border-[#F6465D]/30 dark:bg-[#F6465D]/10 sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-rose-700 dark:text-[#F6465D]">
            Ventas
          </p>
          <p className="font-mono text-sm font-extrabold text-rose-800 dark:text-[#F6465D] sm:text-base">
            {ordersData?.sellCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-2.5 py-2 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/10 sm:px-3">
          <p className="truncate text-[10px] font-bold uppercase text-emerald-700 dark:text-[#0ECB81]">
            Compras
          </p>
          <p className="font-mono text-sm font-extrabold text-emerald-800 dark:text-[#0ECB81] sm:text-base">
            {ordersData?.buyCount ?? 0}
          </p>
        </div>
      </div>

      {/* Barra de Filtros Explícitos */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-[#2B3139] dark:bg-[#0B0E11] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="hidden items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-[#848E9C] sm:inline-flex">
            <Filter className="h-3.5 w-3.5" />
            Período:
          </span>
          <div className="grid grid-cols-4 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#2B3139] dark:bg-[#181A20] sm:inline-flex">
            {(
              [
                { id: "ALL", label: "Todo" },
                { id: "TODAY", label: "Hoy" },
                { id: "MONTH", label: "Mes" },
                { id: "DAY", label: "Día" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPeriod(item.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-[11px] font-bold transition-all sm:py-1",
                  period === item.id
                    ? "bg-slate-900 text-white dark:bg-[#FCD535] dark:text-[#0B0E11]"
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
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-800 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:w-auto sm:py-1"
            />
          )}

          {period === "MONTH" && (
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-800 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:w-auto sm:py-1"
            />
          )}

          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            {/* Tipo */}
            <select
              value={tradeType}
              onChange={(e) => {
                setTradeType(e.target.value as TradeTypeFilter);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:px-2.5 sm:py-1 sm:text-xs"
            >
              <option value="ALL">Tipo: Todas</option>
              <option value="BUY">COMPRA</option>
              <option value="SELL">VENTA</option>
            </select>

            {/* Estado */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as OrderStatusFilter);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:px-2.5 sm:py-1 sm:text-xs"
            >
              <option value="ALL">Estado: Todos</option>
              <option value="COMPLETED">Completadas</option>
              <option value="CANCELLED">Canceladas</option>
              <option value="IN_APPEAL">Apeladas</option>
              <option value="IN_PROGRESS">En curso</option>
            </select>

            {/* Banco opcional */}
            <select
              value={bankFilter}
              onChange={(e) => {
                setBankFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:px-2.5 sm:py-1 sm:text-xs"
            >
              <option value="">Bancos: Todos</option>
              {BANKS.map((bank) => (
                <option key={bank.value} value={bank.value}>
                  {bank.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#848E9C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar orden, advNo, alias..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:placeholder:text-[#848E9C] dark:focus:border-[#FCD535] sm:w-52 sm:py-1"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-[#848E9C]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {(period !== "ALL" ||
            tradeType !== "ALL" ||
            statusFilter !== "ALL" ||
            bankFilter !== "" ||
            searchQuery !== "") && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:py-1"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Resumen de Brecha del período en el pie/cabecera */}
      {summaryQuery.data && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/40 px-3.5 py-2 text-xs dark:border-[#0ECB81]/25 dark:bg-[#0ECB81]/10">
          <span className="font-semibold text-slate-700 dark:text-[#EAECEF]">
            Resumen ({summaryQuery.data.periodLabel}):{" "}
            <strong className="font-mono text-slate-900 dark:text-[#EAECEF]">
              Brecha {summaryQuery.data.brechaPointsVes} pts
            </strong>{" "}
            ·{" "}
            <strong className="font-mono text-emerald-700 dark:text-[#0ECB81]">
              Neta {formatUsdtAmount(summaryQuery.data.netProfitUsdt)} (
              {formatVesAmount(summaryQuery.data.netProfitVes)})
            </strong>
          </span>
          <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-[#848E9C]">
            Insignia: {summaryQuery.data.merchantBadgeLabel}
          </span>
        </div>
      )}

      {/* Vista Móvil: Tarjetas limpias sin scroll horizontal (< md) */}
      <div className="flex flex-col gap-2 md:hidden">
        {ordersQuery.isLoading ? (
          Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-[#1E2329]"
            />
          ))
        ) : visibleItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-10 text-center text-xs font-semibold text-slate-500 dark:border-[#2B3139] dark:bg-[#0B0E11] dark:text-[#848E9C]">
            No hay órdenes registradas en este filtro.
          </div>
        ) : (
          visibleItems.map((order) => {
            const typeStyle = getTradeTypeBadgeStyle(order.tradeType);
            const statusStyle = getStatusCategoryBadgeStyle(order.statusCategory);
            const payMethodStyle = getPayMethodBadgeStyle(order.payMethodName);
            return (
              <div
                key={order.orderNumber}
                className="flex flex-col gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/60 p-3 text-xs dark:border-[#2B3139] dark:bg-[#0B0E11]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold",
                        typeStyle.badgeClass
                      )}
                    >
                      {typeStyle.label}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold",
                        statusStyle.badgeClass
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          statusStyle.dotClass
                        )}
                      />
                      {order.statusLabel}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold",
                        payMethodStyle.badgeClass
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          payMethodStyle.dotClass
                        )}
                      />
                      <span>{payMethodStyle.label}</span>
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-slate-900 dark:text-[#EAECEF]">
                    {formatBinanceAppOrderUsdt(order)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-800 dark:text-[#EAECEF]">
                    {formatPayMethodLabel(order.payMethodName)} ·{" "}
                    <span className="font-normal text-slate-500 dark:text-[#848E9C]">
                      {order.counterPartNickName}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-slate-900 dark:text-[#FCD535]">
                    {formatVesAmount(order.totalPriceVes)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5 font-mono text-[10px] text-slate-500 dark:border-[#2B3139] dark:text-[#848E9C]">
                  <span>{order.timeVetLabel}</span>
                  <span>#{order.orderNumber.slice(-8)}</span>
                  <span className="font-bold text-slate-700 dark:text-[#EAECEF]">
                    @ {formatDecimalWithCommas(order.unitPriceVes)} Bs
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Tabla Exacta de 8 Columnas en Desktop (>= md) */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 dark:border-[#2B3139] md:block">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C]">
              <th className="px-3.5 py-2.5">N° Orden / N° Anuncio</th>
              <th className="px-3.5 py-2.5">Fecha y Hora (VET -4:00)</th>
              <th className="px-3.5 py-2.5">Tipo</th>
              <th className="px-3.5 py-2.5">Estado</th>
              <th className="px-3.5 py-2.5">Banco / Contraparte</th>
              <th className="px-3.5 py-2.5 text-right">Precio / Tasa (Bs)</th>
              <th className="px-3.5 py-2.5 text-right">Cantidad (USDT)</th>
              <th className="px-3.5 py-2.5 text-right">Monto Total (Bs)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#2B3139]">
            {ordersQuery.isLoading ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={8} className="px-3.5 py-3">
                    <div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-[#1E2329]" />
                  </td>
                </tr>
              ))
            ) : visibleItems.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-xs font-semibold text-slate-500 dark:text-[#848E9C]"
                >
                  No hay órdenes registradas en este filtro.
                </td>
              </tr>
            ) : (
              visibleItems.map((order) => {
                const typeStyle = getTradeTypeBadgeStyle(order.tradeType);
                const statusStyle = getStatusCategoryBadgeStyle(
                  order.statusCategory
                );
                return (
                  <tr
                    key={order.orderNumber}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#1E2329]"
                  >
                    <td className="px-3.5 py-2.5 font-mono">
                      <p className="font-bold text-slate-900 dark:text-[#EAECEF]">
                        {order.orderNumber}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-[#848E9C]">
                        Adv: {order.advNo}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 dark:text-[#EAECEF]">
                      {order.timeVetLabel}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-extrabold",
                          typeStyle.badgeClass
                        )}
                      >
                        {typeStyle.label}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold",
                          statusStyle.badgeClass
                        )}
                        title={`Binance raw status: ${order.orderStatus}`}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            statusStyle.dotClass
                          )}
                        />
                        {order.statusLabel}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <p className="font-semibold text-slate-800 dark:text-[#EAECEF]">
                        {formatPayMethodLabel(order.payMethodName)}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-[#848E9C]">
                        {order.counterPartNickName}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-800 dark:text-[#EAECEF]">
                      {formatDecimalWithCommas(order.unitPriceVes)} Bs.
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-extrabold text-slate-900 dark:text-[#EAECEF]">
                      {formatBinanceAppOrderUsdt(order)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-extrabold text-slate-900 dark:text-[#FCD535]">
                      {formatVesAmount(order.totalPriceVes)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#848E9C]">
        <span>
          Página <strong className="text-slate-900 dark:text-[#EAECEF]">{page}</strong> de{" "}
          <strong className="text-slate-900 dark:text-[#EAECEF]">{totalPages}</strong> ·{" "}
          <strong className="text-slate-900 dark:text-[#EAECEF]">{totalCount}</strong> órdenes
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:py-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Anterior</span>
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] sm:py-1"
          >
            <span>Siguiente</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
