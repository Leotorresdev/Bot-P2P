"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Headphones,
  Lock,
  Unlock,
  RefreshCw,
  BarChart2,
  PieChart,
  CheckCircle2,
  FileCheck2,
  ArrowRightLeft,
  LogOut,
  Sun,
  Moon,
  ShieldAlert,
  MoreVertical,
  X,
  KeyRound,
  FileSpreadsheet,
} from "lucide-react";
import {
  useLedgerUiStore,
  type ActiveWorkspaceTab,
} from "@/features/p2p-ledger/store/use-ledger-ui-store";
import { useThemeStore } from "@/features/p2p-ledger/store/use-theme-store";
import { UnlockAccountantModal } from "@/features/p2p-ledger/components/unlock-accountant-modal";
import { useQueryClient } from "@tanstack/react-query";
import { FinanceLogo } from "@/components/ui/finance-logo";
import { InstallAppButton } from "@/components/ui/install-app-button";
import { cn } from "@/lib/utils";

export function TopNavigationBar() {
  const router = useRouter();
  const {
    activeTab,
    setActiveTab,
    resultsSubTab,
    setResultsSubTab,
    isResultsUnlocked,
    lockResultsPanel,
    activeRole,
    setActiveRole,
    setUnlockAccountantModalOpen,
    setClosingExportModalOpen,
  } = useLedgerUiStore();
  const { theme, toggleTheme } = useThemeStore();
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [justSynced, setJustSynced] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const handleDownloadCsv = () => {
    setIsMobileMenuOpen(false);
    setClosingExportModalOpen(true);
  };

  const handleLogout = async () => {
    setIsMobileMenuOpen(false);
    setIsLoggingOut(true);
    try {
      await fetch("/api/p2p/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Ignorar fallo de red y proceder
    }
    queryClient.clear();
    lockResultsPanel();
    setActiveTab("MARKET_LIVE");
    router.replace("/login");
    router.refresh();
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    await queryClient.invalidateQueries();
    setTimeout(() => {
      setIsSyncing(false);
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 2500);
    }, 600);
  };

  const isAccountant = activeRole === "AUDITOR_SENIAT";
  const isDark = theme === "dark";

  return (
    <>
      {/* ================================================================= */}
      {/* BARRA SUPERIOR MÓVIL COMPACTA (< md)                              */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-30 -mx-3 -mt-3 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3.5 py-2.5 backdrop-blur-xl transition-colors dark:border-[#2B3139] dark:bg-[#181A20]/95 sm:-mx-6 sm:-mt-6 sm:px-6 md:hidden">
        {/* Marca compacta */}
        <div className="flex min-w-0 items-center gap-2.5">
          <FinanceLogo
            size={36}
            variant={isAccountant ? "accountant" : "finance"}
            className={cn(
              "h-9 w-9 shrink-0 rounded-xl shadow-sm",
              isAccountant
                ? "shadow-amber-600/20"
                : "shadow-emerald-600/20 dark:shadow-[#FCD535]/15"
            )}
          />
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-sm font-extrabold tracking-tight text-slate-900 dark:text-[#EAECEF]">
                {isAccountant ? (
                  <>
                    P2P{" "}
                    <span className="text-amber-600 dark:text-[#FCD535]">
                      Desk
                    </span>
                  </>
                ) : (
                  <>
                    P2P{" "}
                    <span className="text-emerald-600 dark:text-[#FCD535]">
                      Desk
                    </span>
                  </>
                )}
              </span>
              {isAccountant ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-900 dark:border-[#FCD535]/40 dark:bg-[#FCD535]/15 dark:text-[#FCD535]">
                  <Lock className="h-2.5 w-2.5" />
                  SENIAT
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/10 dark:text-[#0ECB81]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500 dark:bg-[#0ECB81]" />
                  LIVE
                </span>
              )}
            </div>
            <span className="truncate text-[10px] font-medium text-slate-500 dark:text-[#848E9C]">
              {isAccountant
                ? "Solo lectura · BA VEN-NIF"
                : activeTab === "MARKET_LIVE"
                  ? "Brechas en Vivo · VET"
                  : isResultsUnlocked
                    ? resultsSubTab === "VAULT_AND_CLOSINGS"
                      ? "Conexión Binance API"
                      : "Resultados & Espejo P2P"
                    : "Bóveda Protegida"}
            </span>
          </div>
        </div>

        {/* Acciones rápidas móviles (máximo 3 botones limpios) */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isAccountant && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              aria-label="Actualizar datos"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl border transition-all active:scale-95",
                justSynced
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-[#0ECB81]/40 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                  : "border-slate-200 bg-slate-50 text-slate-700 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF]"
              )}
            >
              {justSynced ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-[#0ECB81]" />
              ) : (
                <RefreshCw
                  className={cn(
                    "h-4 w-4 text-emerald-600 dark:text-[#FCD535]",
                    isSyncing && "animate-spin"
                  )}
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro Binance"
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-all active:scale-95 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#FCD535]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Más opciones"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-all active:scale-95 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF]"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* MENÚ DESPLEGABLE MÓVIL (SHEET INFERIOR)                           */}
      {/* ================================================================= */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm dark:bg-black/70 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white px-4 pb-safe pt-3 shadow-2xl dark:border-[#2B3139] dark:bg-[#181A20]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-[#2B3139]" />

            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#848E9C]">
                Opciones de P2P Desk
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:text-[#848E9C] dark:hover:bg-[#1E2329]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <InstallAppButton
                variant="navbar"
                className="w-full justify-center py-3 text-xs"
              />

              <Link
                href="/planes"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-bold text-slate-800 transition-colors active:scale-[0.99] dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF]"
              >
                <Headphones className="h-4 w-4 text-emerald-600 dark:text-[#FCD535]" />
                <span>Soporte técnico, Planes y Demo</span>
              </Link>

              {isResultsUnlocked && (activeTab === "RESULTS" || isAccountant) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (isAccountant) {
                      setActiveRole("OPERATOR");
                    } else {
                      setUnlockAccountantModalOpen(true);
                    }
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-xs font-bold transition-colors active:scale-[0.99]",
                    isAccountant
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-[#0ECB81]/40 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-[#FCD535]/40 dark:bg-[#FCD535]/10 dark:text-[#FCD535]"
                  )}
                >
                  {isAccountant ? (
                    <>
                      <ArrowRightLeft className="h-4 w-4" />
                      <span>Volver a Modo Dueño</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Activar Modo Contador (SENIAT)</span>
                    </>
                  )}
                </button>
              )}

              {isResultsUnlocked && activeTab === "RESULTS" && !isAccountant && (
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="flex w-full items-center gap-3 rounded-xl bg-emerald-600 px-3.5 py-3 text-xs font-extrabold text-white transition-colors active:scale-[0.99] dark:bg-[#FCD535] dark:text-[#0B0E11]"
                >
                  <Download className="h-4 w-4" />
                  <span>Descargar Cierres (.XLSX / .PDF)</span>
                </button>
              )}

              {isResultsUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    lockResultsPanel();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-bold text-slate-700 transition-colors active:scale-[0.99] dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF]"
                >
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-[#FCD535]" />
                  <span>Bloquear Panel de Resultados</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-extrabold text-rose-700 transition-colors active:scale-[0.99] disabled:opacity-60 dark:border-[#F6465D]/30 dark:bg-[#F6465D]/10 dark:text-[#F6465D]"
              >
                <LogOut className="h-4 w-4" />
                <span>{isLoggingOut ? "Cerrando sesión..." : "Cerrar Sesión"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* NAVEGACIÓN INFERIOR FIJA MÓVIL (< md)                             */}
      {/* ================================================================= */}
      <nav
        aria-label="Navegación móvil inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 px-2 pb-safe pt-1.5 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-[#2B3139] dark:bg-[#181A20]/95 dark:shadow-[0_-10px_30px_-8px_rgba(0,0,0,0.7)] md:hidden"
      >
        {isAccountant ? (
          <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-2 py-1">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-[#FCD535]">
              <FileCheck2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Auditoría Fiscal SENIAT</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveRole("OPERATOR")}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white dark:bg-[#FCD535] dark:text-[#0B0E11]"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>Modo Dueño</span>
            </button>
          </div>
        ) : (
          <div
            className={cn(
              "mx-auto grid max-w-md gap-1",
              isResultsUnlocked && activeTab === "RESULTS"
                ? "grid-cols-4"
                : "grid-cols-2"
            )}
          >
            {/* Tab 1: Mercado / Brechas */}
            <button
              type="button"
              onClick={() => setActiveTab("MARKET_LIVE")}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95",
                activeTab === "MARKET_LIVE"
                  ? "bg-slate-900/5 text-slate-950 dark:bg-[#FCD535]/15 dark:text-[#FCD535]"
                  : "text-slate-500 dark:text-[#848E9C]"
              )}
            >
              <BarChart2
                className={cn(
                  "h-5 w-5",
                  activeTab === "MARKET_LIVE"
                    ? "text-emerald-600 dark:text-[#FCD535]"
                    : "text-slate-400 dark:text-[#848E9C]"
                )}
              />
              <span>Brechas</span>
            </button>

            {/* Tab 2: Resultados */}
            <button
              type="button"
              onClick={() => {
                setActiveTab("RESULTS");
                if (isResultsUnlocked) {
                  setResultsSubTab("OPERATIONS");
                }
              }}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95",
                activeTab === "RESULTS" &&
                  (!isResultsUnlocked || resultsSubTab === "OPERATIONS")
                  ? "bg-slate-900/5 text-slate-950 dark:bg-[#FCD535]/15 dark:text-[#FCD535]"
                  : "text-slate-500 dark:text-[#848E9C]"
              )}
            >
              <div className="relative">
                <PieChart
                  className={cn(
                    "h-5 w-5",
                    activeTab === "RESULTS" &&
                      (!isResultsUnlocked || resultsSubTab === "OPERATIONS")
                      ? "text-emerald-600 dark:text-[#FCD535]"
                      : "text-slate-400 dark:text-[#848E9C]"
                  )}
                />
                {!isResultsUnlocked && (
                  <Lock className="absolute -right-2 -top-1 h-2.5 w-2.5 text-amber-500 dark:text-[#FCD535]" />
                )}
              </div>
              <span>Resultados</span>
            </button>

            {/* Tabs extra solo dentro de Resultados desbloqueado */}
            {isResultsUnlocked && activeTab === "RESULTS" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("RESULTS");
                    setResultsSubTab("VAULT_AND_CLOSINGS");
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95",
                    activeTab === "RESULTS" &&
                      resultsSubTab === "VAULT_AND_CLOSINGS"
                      ? "bg-slate-900/5 text-slate-950 dark:bg-[#FCD535]/15 dark:text-[#FCD535]"
                      : "text-slate-500 dark:text-[#848E9C]"
                  )}
                >
                  <KeyRound
                    className={cn(
                      "h-5 w-5",
                      activeTab === "RESULTS" &&
                        resultsSubTab === "VAULT_AND_CLOSINGS"
                        ? "text-emerald-600 dark:text-[#FCD535]"
                        : "text-slate-400 dark:text-[#848E9C]"
                    )}
                  />
                  <span>API Binance</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold text-slate-500 transition-all active:scale-95 dark:text-[#848E9C]"
                >
                  <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-[#0ECB81]" />
                  <span>Cierres</span>
                </button>
              </>
            )}
          </div>
        )}
      </nav>

      {/* ================================================================= */}
      {/* BARRA SUPERIOR DESKTOP (>= md)                                    */}
      {/* ================================================================= */}
      <header className="desk-card-sheen hidden w-full flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.05)] transition-colors dark:border-[#2B3139] dark:bg-[#181A20] dark:shadow-[0_8px_30px_-10px_rgba(0,0,0,0.6)] md:flex sm:px-6 sm:py-4">
        {/* Izquierda: Marca + Pestañas Principales */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <div className="flex items-center gap-3">
            <FinanceLogo
              size={42}
              variant={isAccountant ? "accountant" : "finance"}
              className="h-10 w-10 shrink-0 sm:h-11 sm:w-11"
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-[#EAECEF] sm:text-lg">
                  P2P{" "}
                  <span
                    className={cn(
                      isAccountant
                        ? "text-amber-600 dark:text-[#FCD535]"
                        : "text-emerald-600 dark:text-[#FCD535]"
                    )}
                  >
                    Desk
                  </span>
                </span>
                {isAccountant ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-[#FCD535]/40 dark:bg-[#FCD535]/15 dark:text-[#FCD535]">
                    <Lock className="h-3 w-3 text-amber-600 dark:text-[#FCD535]" />
                    Fiscal SENIAT
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-[#0ECB81]/30 dark:bg-[#0ECB81]/10 dark:text-[#0ECB81]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500 dark:bg-[#0ECB81]" />
                    Binance C2C Live
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#848E9C]">
                {isAccountant
                  ? "Libro Fiscal Mensual BA VEN-NIF & Provisión SENIAT"
                  : "Terminal Profesional P2P & Bóveda Operativa"}
              </span>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-200 dark:bg-[#2B3139] lg:block" />

          {/* Navegación Principal en 2 Apartados */}
          {!isAccountant ? (
            <nav
              aria-label="Apartados principales del Bot"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-[#2B3139] dark:bg-[#0B0E11]"
            >
              {(
                [
                  {
                    id: "MARKET_LIVE",
                    label: "Gráficas y Brechas",
                    icon: BarChart2,
                  },
                  {
                    id: "RESULTS",
                    label: "Resultados",
                    icon: PieChart,
                  },
                ] as const satisfies readonly {
                  id: ActiveWorkspaceTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }[]
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all duration-200",
                      isActive
                        ? "bg-slate-900 text-white shadow-sm dark:bg-[#FCD535] dark:text-[#0B0E11]"
                        : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-[#848E9C] dark:hover:bg-[#1E2329] dark:hover:text-[#EAECEF]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5",
                        isActive
                          ? "text-emerald-400 dark:text-[#0B0E11]"
                          : "text-slate-500 dark:text-[#848E9C]"
                      )}
                    />
                    <span>{tab.label}</span>
                    {tab.id === "RESULTS" &&
                      (isResultsUnlocked ? (
                        <Unlock
                          className={cn(
                            "h-3 w-3",
                            isActive
                              ? "text-emerald-400 dark:text-[#0B0E11]"
                              : "text-emerald-600 dark:text-[#0ECB81]"
                          )}
                        />
                      ) : (
                        <Lock
                          className={cn(
                            "h-3 w-3",
                            isActive
                              ? "text-amber-300 dark:text-[#0B0E11]"
                              : "text-amber-500 dark:text-[#FCD535]"
                          )}
                        />
                      ))}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-xs font-bold text-amber-900 dark:border-[#FCD535]/30 dark:bg-[#FCD535]/10 dark:text-[#FCD535]">
              <FileCheck2 className="h-4 w-4 text-amber-600 dark:text-[#FCD535]" />
              <span>Vista de Auditoría: Libro Fiscal Mensual &amp; Provisión SENIAT</span>
            </div>
          )}
        </div>

        {/* Derecha: Toggle Tema + Controles según estado de desbloqueo */}
        <div className="flex flex-wrap items-center gap-2">
          <InstallAppButton variant="navbar" />

          <Link
            href="/planes"
            title="Soporte técnico, planes y demo interactiva"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition-all hover:border-[#FCD535]/60 hover:bg-amber-50/70 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:hover:border-[#FCD535]/60 dark:hover:text-[#FCD535]"
          >
            <Headphones className="h-3.5 w-3.5 text-emerald-600 dark:text-[#FCD535]" />
            <span>Soporte</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro Binance"
            }
            title={
              isDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro Binance"
            }
            className="group relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-all hover:border-amber-300 hover:bg-amber-50 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#FCD535] dark:hover:border-[#FCD535]/60 dark:hover:bg-[#2B3139]"
          >
            <Sun
              className={cn(
                "h-4 w-4 transition-all duration-300",
                isDark
                  ? "rotate-0 scale-100 opacity-100"
                  : "-rotate-90 scale-0 opacity-0 absolute"
              )}
            />
            <Moon
              className={cn(
                "h-4 w-4 transition-all duration-300",
                !isDark
                  ? "rotate-0 scale-100 opacity-100"
                  : "rotate-90 scale-0 opacity-0 absolute"
              )}
            />
          </button>

          {!isAccountant && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className={cn(
                "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all",
                justSynced
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-[#0ECB81]/40 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#EAECEF] dark:hover:border-[#FCD535]/50"
              )}
            >
              {justSynced ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-[#0ECB81]" />
                  <span>¡Actualizado!</span>
                </>
              ) : (
                <>
                  <RefreshCw
                    className={cn(
                      "h-3.5 w-3.5 text-emerald-600 dark:text-[#FCD535]",
                      isSyncing && "animate-spin"
                    )}
                  />
                  <span>{isSyncing ? "Sincronizando..." : "Actualizar"}</span>
                </>
              )}
            </button>
          )}

          {isResultsUnlocked && (
            <>
              {(activeTab === "RESULTS" || isAccountant) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isAccountant) {
                      setActiveRole("OPERATOR");
                    } else {
                      setUnlockAccountantModalOpen(true);
                    }
                  }}
                  title={
                    isAccountant
                      ? "Bloquear vista fiscal y volver a tu panel de Dueño"
                      : "Ingresar contraseña para mostrar la vista de Contador"
                  }
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold shadow-xs transition-all",
                    isAccountant
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-[#0ECB81]/40 dark:bg-[#0ECB81]/15 dark:text-[#0ECB81]"
                      : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-[#FCD535]/40 dark:bg-[#FCD535]/10 dark:text-[#FCD535] dark:hover:bg-[#FCD535]/20"
                  )}
                >
                  {isAccountant ? (
                    <>
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      <span>Modo Dueño</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Modo Contador</span>
                    </>
                  )}
                </button>
              )}

              {activeTab === "RESULTS" && !isAccountant && (
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-all hover:bg-emerald-500 active:scale-[0.99] dark:bg-[#FCD535] dark:text-[#0B0E11] dark:hover:bg-[#F0B90B]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Cierres (.XLSX/.PDF)</span>
                </button>
              )}

              <button
                type="button"
                onClick={lockResultsPanel}
                title="Bloquear el panel de Resultados nuevamente con contraseña"
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition-all hover:border-amber-300 hover:bg-amber-50 dark:border-[#2B3139] dark:bg-[#1E2329] dark:text-[#848E9C] dark:hover:border-[#FCD535]/50 dark:hover:text-[#FCD535]"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Bloquear panel</span>
              </button>
            </>
          )}

          <div className="h-6 w-px bg-slate-200 dark:bg-[#2B3139]" />

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            title="Cerrar sesión del bot y volver al inicio de sesión (/login)"
            className="flex items-center gap-1.5 rounded-xl border border-rose-200/90 bg-rose-50/80 px-3 py-2 text-xs font-bold text-rose-700 shadow-xs transition-all hover:border-rose-300 hover:bg-rose-100 active:scale-[0.98] disabled:opacity-60 dark:border-[#F6465D]/30 dark:bg-[#F6465D]/10 dark:text-[#F6465D] dark:hover:bg-[#F6465D]/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{isLoggingOut ? "Saliendo..." : "Salir"}</span>
          </button>
        </div>
      </header>

      <UnlockAccountantModal />
    </>
  );
}
