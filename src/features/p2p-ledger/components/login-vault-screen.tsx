"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  LoginCredentialsSchema,
  ResetPasswordSchema,
  type LoginCredentialsInput,
  type ResetPasswordInput,
} from "@/features/p2p-ledger/schemas/p2p.schemas";
import { useLedgerUiStore } from "@/features/p2p-ledger/store/use-ledger-ui-store";
import { FinanceLogo } from "@/components/ui/finance-logo";
import { InstallAppButton } from "@/components/ui/install-app-button";
import { ArrowLeft, KeyRound, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoginVaultScreen() {
  const router = useRouter();
  const { setActiveRole, setActiveTab } = useLedgerUiStore();
  const [viewMode, setViewMode] = React.useState<"LOGIN" | "RESET_PASSWORD">(
    "LOGIN"
  );
  const [showPassword, setShowPassword] = React.useState(false);
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = React.useState<string | null>(null);
  const [resetError, setResetError] = React.useState<string | null>(null);
  const [totpDigits, setTotpDigits] = React.useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const [resetTotpDigits, setResetTotpDigits] = React.useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);

  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const resetInputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const form = useForm<LoginCredentialsInput>({
    resolver: zodResolver(LoginCredentialsSchema),
    defaultValues: {
      role: "OPERATOR",
      email: "",
      password: "",
      totpCode: "",
    },
  });

  const resetForm = useForm<ResetPasswordInput>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: {
      email: "",
      totpCode: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const openResetPasswordView = () => {
    const currentEmail = form.getValues("email")?.trim() ?? "";
    setApiError(null);
    setApiSuccess(null);
    setResetError(null);
    setResetTotpDigits(["", "", "", "", "", ""]);
    resetForm.reset({
      email: currentEmail,
      totpCode: "",
      newPassword: "",
      confirmNewPassword: "",
    });
    setViewMode("RESET_PASSWORD");
  };

  const backToLoginView = () => {
    setResetError(null);
    setViewMode("LOGIN");
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, "").slice(-1);
    const updated = [...totpDigits];
    updated[index] = clean;
    setTotpDigits(updated);

    const joinedCode = updated.join("");
    form.setValue("totpCode", joinedCode, {
      shouldValidate: joinedCode.length === 6,
    });

    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const nextDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] ?? "";
    }
    setTotpDigits(nextDigits);
    form.setValue("totpCode", nextDigits.join(""), { shouldValidate: true });
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !totpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResetDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, "").slice(-1);
    const updated = [...resetTotpDigits];
    updated[index] = clean;
    setResetTotpDigits(updated);

    const joinedCode = updated.join("");
    resetForm.setValue("totpCode", joinedCode, {
      shouldValidate: joinedCode.length === 6,
    });

    if (clean && index < 5) {
      resetInputRefs.current[index + 1]?.focus();
    }
  };

  const handleResetPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const nextDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] ?? "";
    }
    setResetTotpDigits(nextDigits);
    resetForm.setValue("totpCode", nextDigits.join(""), {
      shouldValidate: true,
    });
    const focusIdx = Math.min(pasted.length, 5);
    resetInputRefs.current[focusIdx]?.focus();
  };

  const handleResetKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !resetTotpDigits[index] && index > 0) {
      resetInputRefs.current[index - 1]?.focus();
    }
  };

  const onSubmit = async (values: LoginCredentialsInput) => {
    setIsSubmitting(true);
    setApiError(null);
    setApiSuccess(null);
    try {
      const res = await fetch("/api/p2p/login-vault", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, role: "OPERATOR" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error ?? "Error al verificar tus datos de acceso");
        setIsSubmitting(false);
        return;
      }
      setActiveRole("OPERATOR");
      setActiveTab("MARKET_LIVE");
      router.refresh();
      router.push("/");
    } catch {
      setApiError("Error de conexión con el servidor. Intenta nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onResetPasswordSubmit = async (values: ResetPasswordInput) => {
    setIsResetting(true);
    setResetError(null);
    try {
      const res = await fetch("/api/p2p/reset-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(
          data.error ?? "No se pudo cambiar la contraseña. Verifica tus datos."
        );
        return;
      }

      form.reset({
        role: "OPERATOR",
        email: values.email.trim(),
        password: "",
        totpCode: "",
      });
      setTotpDigits(["", "", "", "", "", ""]);
      setApiError(null);
      setApiSuccess(
        data.message ??
          "Contraseña actualizada con éxito. Ya puedes iniciar sesión."
      );
      setViewMode("LOGIN");
    } catch {
      setResetError("Error de conexión con el servidor. Intenta nuevamente.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F6F8F7] text-xs leading-4 antialiased lg:flex-row">
      {/* COLUMNA IZQUIERDA (640px en Desktop, estética obsidiana P2P Desk) */}
      <aside className="relative flex w-full shrink-0 flex-col justify-between overflow-hidden bg-[#0B0E11] px-8 py-10 lg:min-h-screen lg:w-[640px] lg:px-[52px] lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(252,213,53,0.12),rgba(14,203,129,0.08)_45%,transparent_75%)] blur-2xl"
        />
        {/* Cabecera de Marca */}
        <div className="relative flex w-full items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FinanceLogo
              size={40}
              className="h-10 w-10 shadow-lg shadow-black/50"
            />
            <div className="flex flex-col gap-[1px]">
              <span className="font-display text-base font-extrabold leading-5 tracking-tight text-white">
                P2P <span className="text-[#FCD535]">Desk</span>
              </span>
              <span className="font-sans text-[11px] leading-[14px] text-[#848E9C]">
                Terminal Contable &amp; Monitoreo P2P
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-3 py-[5px]">
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#0ECB81]" />
            <span className="font-sans text-[11px] font-semibold leading-[14px] text-[#0ECB81]">
              ACCESO PROTEGIDO
            </span>
          </div>
        </div>

        {/* Bloque Central: Titular + 3 Pilares */}
        <div className="relative my-10 flex w-full flex-col gap-7">
          <div className="flex flex-col gap-2.5">
            <span className="font-sans text-[11px] font-bold uppercase leading-[14px] tracking-[0.08em] text-[#FCD535]">
              SEGURIDAD &bull; CONTROL CONTABLE
            </span>
            <h1 className="font-display text-[30px] font-bold leading-[36px] tracking-[-0.025em] text-white">
              Tus cuentas y ganancias P2P, fáciles y al día.
            </h1>
            <p className="font-sans text-[13px] leading-[20px] text-[#B7BDC6]">
              Mira cuánto ganas en cada venta de Binance, monitorea las brechas
              de los bancos nacionales y ten tus reportes listos sin enredos.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3.5">
            {/* Pilar 1 */}
            <div className="flex items-start gap-3.5 rounded-xl border border-[#2B3139] bg-[#14181F]/90 px-4 py-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0ECB81]/15">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0ECB81"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div className="flex flex-col gap-[3px]">
                <span className="font-display text-[13px] font-bold leading-[17px] text-white">
                  1. Tus claves siempre protegidas
                </span>
                <span className="font-sans text-[12px] leading-[17px] text-[#848E9C]">
                  Tus credenciales de Binance se guardan con seguridad bancaria.
                  Nadie más tiene acceso a ellas.
                </span>
              </div>
            </div>

            {/* Pilar 2 */}
            <div className="flex items-start gap-3.5 rounded-xl border border-[#2B3139] bg-[#14181F]/90 px-4 py-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0ECB81]/15">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0ECB81"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="flex flex-col gap-[3px]">
                <span className="font-display text-[13px] font-bold leading-[17px] text-white">
                  2. Tu dinero nunca sale de Binance
                </span>
                <span className="font-sans text-[12px] leading-[17px] text-[#848E9C]">
                  P2P Desk solo lee tus órdenes para calcular ganancias. Es
                  imposible retirar o transferir tus fondos.
                </span>
              </div>
            </div>

            {/* Pilar 3 */}
            <div className="flex items-start gap-3.5 rounded-xl border border-[#2B3139] bg-[#14181F]/90 px-4 py-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FCD535]/15">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FCD535"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div className="flex flex-col gap-[3px]">
                <span className="font-display text-[13px] font-bold leading-[17px] text-white">
                  3. Modo Contador integrado en tu cuenta
                </span>
                <span className="font-sans text-[12px] leading-[17px] text-[#848E9C]">
                  Activa la vista para tu contador con tu contraseña cuando
                  quieras mostrar o descargar los reportes del IVA (16%).
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Pie de Columna Izquierda Limpio */}
        <div className="relative flex w-full items-center justify-between border-t border-[#2B3139] pt-5">
          <div className="flex items-center gap-2">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0ECB81"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span className="font-sans text-[12px] leading-[16px] text-[#848E9C]">
              Tus datos financieros y contables siempre protegidos
            </span>
          </div>
          <span className="font-sans text-[11px] font-semibold leading-[14px] text-[#FCD535]">
            Verificación 2FA
          </span>
        </div>
      </aside>

      {/* COLUMNA DERECHA (Fondo #F6F8F7, Card centrada de 480px) */}
      <section className="flex flex-1 flex-col justify-between bg-[#F6F8F7] px-6 py-10 sm:px-16">
        {/* Barra Superior Derecha */}
        <div className="flex w-full flex-wrap items-center justify-end gap-2.5">
          <InstallAppButton variant="pill" />
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#ECFDF5] px-3.5 py-[6px] font-sans text-[11px] font-bold leading-[14px] text-[#047857] shadow-sm transition-all hover:border-[#059669] hover:bg-[#D1FAE5]"
          >
            <span>Demo Interactiva</span>
          </Link>
          <Link
            href="/planes"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2B3139] bg-[#0B0E11] px-3.5 py-[6px] font-sans text-[11px] font-bold leading-[14px] text-[#FCD535] shadow-sm transition-all hover:border-[#F0B90B] hover:bg-[#181A20]"
          >
            <Layers className="h-3.5 w-3.5 text-[#FCD535]" />
            <span>Nuestros Planes</span>
          </Link>
          <div className="flex items-center gap-1.5 rounded-full border border-[#E2E8E6] bg-white px-3 py-[5px]">
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#059669]" />
            <span className="font-sans text-[11px] font-semibold leading-[14px] text-[#0B1714]">
              Sistema en Línea
            </span>
          </div>
        </div>

        {/* Tarjeta de Inicio de Sesión o Cambio de Contraseña */}
        {viewMode === "LOGIN" ? (
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="my-8 flex w-full max-w-[480px] flex-col gap-[22px] self-center rounded-[20px] border border-[#E2E8E6] bg-white px-9 py-[34px] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
          >
            {/* Encabezado Limpio */}
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-center gap-3.5">
                <FinanceLogo
                  size={44}
                  variant="finance"
                  className="h-11 w-11 shadow-md shadow-emerald-600/20"
                />
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-2xl font-bold leading-[28px] tracking-[-0.02em] text-[#0B1714]">
                    Iniciar Sesión
                  </h2>
                  <p className="font-sans text-[13px] leading-[18px] text-[#4A5D58]">
                    Ingresa tus datos de operador para acceder a P2P Desk.
                  </p>
                </div>
              </div>

              {apiSuccess && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 font-sans text-xs font-medium text-emerald-700">
                  {apiSuccess}
                </div>
              )}

              {apiError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 font-sans text-xs font-medium text-red-600">
                  {apiError}
                </div>
              )}
            </div>

            {/* Campos de Credenciales */}
            <div className="flex w-full flex-col gap-4">
              {/* Correo Electrónico */}
              <div className="flex w-full flex-col gap-1.5">
                <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                  Correo Electrónico
                </label>
                <div className="flex items-center rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-3.5 py-[11px] transition-colors focus-within:border-[#059669] focus-within:bg-white">
                  <input
                    type="email"
                    placeholder="ejemplo@tucorreo.com"
                    autoComplete="email"
                    {...form.register("email")}
                    className="w-full bg-transparent font-sans text-[13px] leading-4 text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                  />
                </div>
                {form.formState.errors.email && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {form.formState.errors.email.message}
                  </span>
                )}
              </div>

              {/* Contraseña */}
              <div className="flex w-full flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={openResetPasswordView}
                    className="cursor-pointer font-sans text-[11px] font-semibold leading-[14px] text-[#059669] hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-3.5 py-[11px] transition-colors focus-within:border-[#059669] focus-within:bg-white">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••••"
                    autoComplete="current-password"
                    {...form.register("password")}
                    className="w-full bg-transparent font-sans text-sm leading-[18px] text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Mostrar u ocultar contraseña"
                    className="shrink-0 text-[#526660] hover:text-[#0B1714]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#526660"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                {form.formState.errors.password && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {form.formState.errors.password.message}
                  </span>
                )}
              </div>

              {/* Código Google Authenticator (2FA) */}
              <div className="flex w-full flex-col gap-2 pt-0.5">
                <div className="flex items-center justify-between">
                  <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                    Código de Seguridad (Google Authenticator)
                  </label>
                  <span className="font-sans text-[11px] font-medium leading-[14px] text-[#059669]">
                    6 dígitos
                  </span>
                </div>

                <div className="flex w-full items-center justify-between gap-2">
                  {totpDigits.map((digit, idx) => {
                    const hasDigit = digit !== "";
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex h-[46px] flex-1 basis-0 items-center justify-center rounded-[9px] transition-colors",
                          hasDigit
                            ? "border-[1.5px] border-[#059669] bg-[#ECFDF5]"
                            : "border border-[#CBD5E1] bg-[#F6F8F7] focus-within:border-[#059669] focus-within:bg-white"
                        )}
                      >
                        <input
                          ref={(el) => {
                            inputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          placeholder="•"
                          onPaste={handlePaste}
                          onChange={(e) =>
                            handleDigitChange(idx, e.target.value)
                          }
                          onKeyDown={(e) => handleKeyDown(idx, e)}
                          aria-label={`Dígito Google Authenticator ${idx + 1}`}
                          className="h-full w-full bg-transparent text-center font-mono text-lg font-bold leading-[22px] text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
                {form.formState.errors.totpCode && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {form.formState.errors.totpCode.message}
                  </span>
                )}
              </div>
            </div>

            {/* Botón Entrar al Sistema + Cambiar Contraseña + Enlace de Registro */}
            <div className="flex w-full flex-col gap-3.5 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2.5 rounded-[10px] bg-[#059669] px-5 py-[13px] shadow-sm transition-colors hover:bg-[#047857] disabled:opacity-60"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span className="font-sans text-sm font-bold leading-[18px] text-white">
                  {isSubmitting ? "Entrando..." : "Entrar al Sistema →"}
                </span>
              </button>

              <button
                type="button"
                onClick={openResetPasswordView}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-4 py-2.5 font-sans text-xs font-semibold text-[#0B1714] transition-colors hover:border-[#059669] hover:bg-[#ECFDF5] hover:text-[#047857]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#059669]" />
                <span>Cambiar contraseña</span>
              </button>

              {/* Enlace para Registrarse y Planes */}
              <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-600">
                  <span>¿No tienes una cuenta en P2P Desk?</span>
                  <Link
                    href="/register"
                    className="font-bold text-[#059669] hover:underline"
                  >
                    Crear cuenta nueva &rarr;
                  </Link>
                </div>
                <Link
                  href="/planes"
                  className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#2B3139] bg-[#0B0E11] px-4 py-2.5 font-sans text-xs font-bold text-[#EAECEF] transition-all hover:border-[#FCD535]/60 hover:bg-[#181A20]"
                >
                  <Layers className="h-3.5 w-3.5 text-[#FCD535]" />
                  <span>Nuestros Planes</span>
                  <span className="rounded-full bg-[#FCD535]/15 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FCD535]">
                    Desde $30/mes
                  </span>
                </Link>
              </div>
            </div>
          </form>
        ) : (
          <form
            onSubmit={resetForm.handleSubmit(onResetPasswordSubmit)}
            className="my-8 flex w-full max-w-[480px] flex-col gap-[20px] self-center rounded-[20px] border border-[#E2E8E6] bg-white px-9 py-[34px] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
          >
            {/* Encabezado Cambio de Contraseña */}
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669] shadow-sm">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-2xl font-bold leading-[28px] tracking-[-0.02em] text-[#0B1714]">
                    Cambiar Contraseña
                  </h2>
                  <p className="font-sans text-[13px] leading-[18px] text-[#4A5D58]">
                    Verifica tu cuenta con Google Authenticator para asignar una
                    nueva contraseña.
                  </p>
                </div>
              </div>

              {resetError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 font-sans text-xs font-medium text-red-600">
                  {resetError}
                </div>
              )}
            </div>

            {/* Campos de Cambio de Contraseña */}
            <div className="flex w-full flex-col gap-4">
              {/* Correo Electrónico */}
              <div className="flex w-full flex-col gap-1.5">
                <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                  Correo Electrónico
                </label>
                <div className="flex items-center rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-3.5 py-[11px] transition-colors focus-within:border-[#059669] focus-within:bg-white">
                  <input
                    type="email"
                    placeholder="ejemplo@tucorreo.com"
                    autoComplete="email"
                    {...resetForm.register("email")}
                    className="w-full bg-transparent font-sans text-[13px] leading-4 text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                  />
                </div>
                {resetForm.formState.errors.email && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {resetForm.formState.errors.email.message}
                  </span>
                )}
              </div>

              {/* Código Google Authenticator (2FA) */}
              <div className="flex w-full flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                    Código de Seguridad (Google Authenticator)
                  </label>
                  <span className="font-sans text-[11px] font-medium leading-[14px] text-[#059669]">
                    6 dígitos
                  </span>
                </div>

                <div className="flex w-full items-center justify-between gap-2">
                  {resetTotpDigits.map((digit, idx) => {
                    const hasDigit = digit !== "";
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex h-[46px] flex-1 basis-0 items-center justify-center rounded-[9px] transition-colors",
                          hasDigit
                            ? "border-[1.5px] border-[#059669] bg-[#ECFDF5]"
                            : "border border-[#CBD5E1] bg-[#F6F8F7] focus-within:border-[#059669] focus-within:bg-white"
                        )}
                      >
                        <input
                          ref={(el) => {
                            resetInputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          placeholder="•"
                          onPaste={handleResetPaste}
                          onChange={(e) =>
                            handleResetDigitChange(idx, e.target.value)
                          }
                          onKeyDown={(e) => handleResetKeyDown(idx, e)}
                          aria-label={`Dígito Google Authenticator recuperación ${idx + 1}`}
                          className="h-full w-full bg-transparent text-center font-mono text-lg font-bold leading-[22px] text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
                {resetForm.formState.errors.totpCode && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {resetForm.formState.errors.totpCode.message}
                  </span>
                )}
              </div>

              {/* Nueva Contraseña */}
              <div className="flex w-full flex-col gap-1.5">
                <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                  Nueva Contraseña
                </label>
                <div className="flex items-center justify-between rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-3.5 py-[11px] transition-colors focus-within:border-[#059669] focus-within:bg-white">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    placeholder="Mínimo 10 caracteres"
                    autoComplete="new-password"
                    {...resetForm.register("newPassword")}
                    className="w-full bg-transparent font-sans text-sm leading-[18px] text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label="Mostrar u ocultar nueva contraseña"
                    className="shrink-0 text-[#526660] hover:text-[#0B1714]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#526660"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                {resetForm.formState.errors.newPassword && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {resetForm.formState.errors.newPassword.message}
                  </span>
                )}
              </div>

              {/* Confirmar Nueva Contraseña */}
              <div className="flex w-full flex-col gap-1.5">
                <label className="font-sans text-xs font-semibold leading-4 text-[#0B1714]">
                  Confirmar Nueva Contraseña
                </label>
                <div className="flex items-center justify-between rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-3.5 py-[11px] transition-colors focus-within:border-[#059669] focus-within:bg-white">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Repite tu nueva contraseña"
                    autoComplete="new-password"
                    {...resetForm.register("confirmNewPassword")}
                    className="w-full bg-transparent font-sans text-sm leading-[18px] text-[#0B1714] placeholder:text-[#94A39E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label="Mostrar u ocultar confirmación de contraseña"
                    className="shrink-0 text-[#526660] hover:text-[#0B1714]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#526660"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                {resetForm.formState.errors.confirmNewPassword && (
                  <span className="font-sans text-[11px] font-medium text-red-600">
                    {resetForm.formState.errors.confirmNewPassword.message}
                  </span>
                )}
              </div>
            </div>

            {/* Acciones */}
            <div className="flex w-full flex-col gap-3 pt-1">
              <button
                type="submit"
                disabled={isResetting}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#059669] px-5 py-[13px] shadow-sm transition-colors hover:bg-[#047857] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4 text-white" />
                <span className="font-sans text-sm font-bold leading-[18px] text-white">
                  {isResetting
                    ? "Guardando contraseña..."
                    : "Guardar Nueva Contraseña"}
                </span>
              </button>

              <button
                type="button"
                onClick={backToLoginView}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#CBD5E1] bg-[#F6F8F7] px-4 py-2.5 font-sans text-xs font-semibold text-[#0B1714] transition-colors hover:border-[#059669] hover:bg-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#526660]" />
                <span>Volver a Iniciar Sesión</span>
              </button>
            </div>
          </form>
        )}

        {/* Nota Legal Inferior */}
        <div className="flex w-full items-center justify-between">
          <span className="font-sans text-xs leading-4 text-[#526660]">
            &copy; 2026 P2P Desk &bull; Uso Privado Autorizado
          </span>
          <span className="font-sans text-[11px] leading-[14px] text-[#526660]">
            Normas Contables Venezolanas (VEN-NIF)
          </span>
        </div>
      </section>
    </div>
  );
}
