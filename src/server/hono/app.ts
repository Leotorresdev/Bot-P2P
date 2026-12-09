import "server-only";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import crypto from "node:crypto";
import { env } from "@/env";
import {
  ExportClosingQuerySchema,
  GetBanksQuerySchema,
  GetChartDataQuerySchema,
  GetOrdersQuerySchema,
  GetShiftStateQuerySchema,
  GetSummaryQuerySchema,
  LoginCredentialsSchema,
  RegisterUserSchema,
  ResetPasswordSchema,
  SaveBinanceVaultBodySchema,
  UpdateMerchantBadgeSchema,
  UpdateTaxConfigSchema,
  VerifyPasswordSchema,
  type LoginVaultResponseDto,
  type RegisterUserResponseDto,
  type UserRoleType,
} from "@/features/p2p-ledger/schemas/p2p.schemas";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_DAYS,
  SESSION_DURATION_MS,
  SESSION_DURATION_SECONDS,
  createSignedSessionToken,
  generateTotpSecret,
  hashPassword,
  shouldRenewSessionToken,
  verifyPasswordHash,
  verifySignedSessionToken,
  verifyTotpCode,
} from "@/server/security/crypto-vault";
import {
  isAllowedOrigin as checkAllowedOrigin,
  isAuthorizedCronRequest,
} from "@/server/security/security-policy";
import { SupabaseVaultRepository } from "@/server/db/supabase-vault.repository";
import { P2PAccountingService } from "@/server/services/p2p-accounting.service";
import {
  buildClosingCsv,
  buildClosingPdfBytes,
  buildClosingWorkbookXlsx,
} from "@/server/services/p2p-export.service";
import { BinanceP2PLiveService } from "@/server/services/binance-p2p-live.service";

export interface AuthenticatedUserContext {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: UserRoleType;
}

type HonoEnv = {
  Variables: {
    requestId: string;
    user: AuthenticatedUserContext | null;
  };
};

// Rate Limiter ligero en memoria por IP (Protección Anti-Abuso / Brute-Force)
const ipRateLimitStore = new Map<
  string,
  { count: number; windowResetAt: number }
>();

const loginBruteForceStore = new Map<
  string,
  { attempts: number; resetAt: number }
>();

const baseApp = new Hono<HonoEnv>().basePath("/api");

function isAllowedOrigin(origin: string, requestUrl?: string): boolean {
  return checkAllowedOrigin(origin, {
    appUrl: env.BETTER_AUTH_URL,
    publicAppUrl: process.env.NEXT_PUBLIC_APP_URL,
    vercelProductionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    vercelUrl: process.env.VERCEL_URL,
    extraAllowedOrigins: env.ALLOWED_ORIGINS,
    requestUrl,
    nodeEnv: env.NODE_ENV,
  });
}

// 1. Middlewares Globales de Endurecimiento (OWASP) + Paridad Localhost/Vercel
baseApp.use("*", secureHeaders());
baseApp.use(
  "*",
  cors({
    origin: (origin, c) =>
      isAllowedOrigin(origin, c.req.url) ? origin : env.BETTER_AUTH_URL,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "X-Ledger-Role",
      "Cache-Control",
      "Pragma",
    ],
    credentials: true,
  })
);
baseApp.use(
  "*",
  csrf({
    origin: (origin, c) => isAllowedOrigin(origin, c.req.url),
  })
);

function isSecureRequestCookie(reqUrl: string): boolean {
  if (env.NODE_ENV !== "production") return false;
  if (
    reqUrl.startsWith("http://localhost") ||
    reqUrl.startsWith("http://127.0.0.1")
  ) {
    return false;
  }
  return true;
}

function setPersistentSessionCookie(
  c: Context<HonoEnv>,
  sessionToken: string
): void {
  setCookie(c, SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    path: "/",
    sameSite: "Lax",
    secure: isSecureRequestCookie(c.req.url),
    maxAge: SESSION_DURATION_SECONDS,
    expires: new Date(Date.now() + SESSION_DURATION_MS),
  });
}

// 2. RequestId + Caché diferenciada (Edge CDN solo en mercado público; no-store en todo lo privado) + Timing + Sesión
const PUBLIC_EDGE_CACHE_PATHS = new Set<string>([
  "/api/p2p/banks",
  "/api/p2p/chart-data",
]);

baseApp.use("*", async (c, next) => {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  const reqPath = c.req.path;
  const isPublicEdgeCacheable =
    c.req.method === "GET" && PUBLIC_EDGE_CACHE_PATHS.has(reqPath);

  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  c.header(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );
  c.header("Pragma", "no-cache");
  c.header("Expires", "0");

  const clientIp =
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
  const now = Date.now();
  const currentRecord = ipRateLimitStore.get(clientIp);

  if (!currentRecord || now > currentRecord.windowResetAt) {
    ipRateLimitStore.set(clientIp, {
      count: 1,
      windowResetAt: now + 60_000,
    });
  } else {
    currentRecord.count += 1;
    if (currentRecord.count > 120) {
      c.header("X-Response-Time-Ms", String(Date.now() - startedAt));
      return c.json(
        {
          error: "Demasiadas solicitudes. Por favor espera 60 segundos.",
          requestId,
        },
        429
      );
    }
  }

  let resolvedUser: AuthenticatedUserContext | null = null;
  if (!isPublicEdgeCacheable) {
    const sessionToken = getCookie(c, SESSION_COOKIE_NAME);
    const verifiedPayload = verifySignedSessionToken(sessionToken);

    if (verifiedPayload) {
      const roleHeader = c.req.header("x-ledger-role");
      const effectiveRole: UserRoleType =
        roleHeader === "AUDITOR_SENIAT" ? "AUDITOR_SENIAT" : "OPERATOR";
      resolvedUser = {
        id: verifiedPayload.userId,
        email: verifiedPayload.email,
        name: verifiedPayload.name,
        role: effectiveRole,
      };

      // Renovación deslizante automática: si la cookie tiene >24h desde su emisión
      // (o es un token previo de 8h), se extiende a 365 días para no cerrar sesión
      // hasta que el dueño pulse explícitamente "Salir".
      const isAuthLifecycleEndpoint =
        reqPath === "/api/p2p/logout" ||
        reqPath === "/api/p2p/login-vault" ||
        reqPath === "/api/p2p/register" ||
        reqPath === "/api/p2p/reset-password";

      if (!isAuthLifecycleEndpoint && shouldRenewSessionToken(verifiedPayload)) {
        const refreshedToken = createSignedSessionToken({
          id: verifiedPayload.userId,
          email: verifiedPayload.email,
          name: verifiedPayload.name,
        });
        setPersistentSessionCookie(c, refreshedToken);
      }
    }
  }

  c.set("user", resolvedUser);
  await next();

  if (isPublicEdgeCacheable && c.res.status >= 200 && c.res.status < 300) {
    c.res.headers.set(
      "Cache-Control",
      "public, max-age=5, s-maxage=12, stale-while-revalidate=25"
    );
    c.res.headers.set(
      "CDN-Cache-Control",
      "public, s-maxage=12, stale-while-revalidate=25"
    );
    c.res.headers.delete("Pragma");
    c.res.headers.delete("Expires");
  }
  c.res.headers.set("X-Response-Time-Ms", String(Date.now() - startedAt));
});

// 3. Manejador Global de Excepciones
baseApp.onError((err, c) => {
  const requestId = c.get("requestId") ?? "req_unknown";
  console.error(`[Hono Error][RequestId: ${requestId}]`, err);

  return c.json(
    {
      error:
        env.NODE_ENV === "production"
          ? "Error interno procesando la operación contable."
          : err.message,
      requestId,
    },
    500
  );
});

// 4. Rutas Encadenadas de Hono RPC (`export type AppType = typeof routes`)
export const routes = baseApp
  .post(
    "/p2p/register",
    zValidator("json", RegisterUserSchema),
    async (c) => {
      const payload = c.req.valid("json");
      const existing = await SupabaseVaultRepository.findUserByEmail(
        payload.email
      );

      if (existing) {
        return c.json(
          {
            error:
              "Este correo electrónico ya está registrado. Por favor inicia sesión.",
          },
          409
        );
      }

      const { passwordHash, passwordSalt } = hashPassword(payload.password);
      const totpSecret = generateTotpSecret(16);
      const newUserId = `usr_${crypto.randomUUID().slice(0, 12)}`;

      const createdUser = await SupabaseVaultRepository.createUser({
        id: newUserId,
        email: payload.email.trim().toLowerCase(),
        fullName: payload.fullName.trim(),
        passwordHash,
        passwordSalt,
        totpSecret,
        role: "OPERATOR",
        createdAt: new Date().toISOString(),
      });

      const sessionToken = createSignedSessionToken({
        id: createdUser.id,
        email: createdUser.email,
        name: createdUser.fullName,
      });

      setPersistentSessionCookie(c, sessionToken);

      const otpauthUrl = `otpauth://totp/P2P%20Desk:${encodeURIComponent(
        createdUser.email
      )}?secret=${totpSecret}&issuer=P2P%20Desk`;

      const responseData: RegisterUserResponseDto = {
        success: true,
        userId: createdUser.id,
        email: createdUser.email,
        fullName: createdUser.fullName,
        role: "OPERATOR",
        totpSecret,
        otpauthUrl,
        message: "Cuenta creada con éxito en P2P Desk.",
      };

      return c.json(
        {
          message: "Tu cuenta ha sido creada exitosamente.",
          data: responseData,
        },
        201
      );
    }
  )
  .post(
    "/p2p/login-vault",
    zValidator("json", LoginCredentialsSchema),
    async (c) => {
      const clientIp =
        c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
      const now = Date.now();
      const bruteRecord = loginBruteForceStore.get(clientIp);

      if (bruteRecord && now < bruteRecord.resetAt) {
        if (bruteRecord.attempts >= 10) {
          return c.json(
            {
              error:
                "Demasiados intentos fallidos. Por seguridad espera 60 segundos.",
            },
            429
          );
        }
        bruteRecord.attempts += 1;
      } else {
        loginBruteForceStore.set(clientIp, {
          attempts: 1,
          resetAt: now + 60_000,
        });
      }

      const payload = c.req.valid("json");
      const userRecord = await SupabaseVaultRepository.findUserByEmail(
        payload.email
      );

      if (!userRecord) {
        return c.json(
          {
            error: "Correo electrónico o contraseña incorrectos.",
          },
          401
        );
      }

      const isPasswordValid = verifyPasswordHash(
        payload.password,
        userRecord.passwordHash,
        userRecord.passwordSalt
      );

      if (!isPasswordValid) {
        return c.json(
          {
            error: "Correo electrónico o contraseña incorrectos.",
          },
          401
        );
      }

      const isTotpValid = verifyTotpCode(
        userRecord.totpSecret,
        payload.totpCode
      );

      if (!isTotpValid) {
        return c.json(
          {
            error:
              "El código de 6 dígitos de Google Authenticator es incorrecto o ha expirado.",
          },
          401
        );
      }

      // Login exitoso: Reiniciar contador de fuerza bruta y emitir cookie HttpOnly
      loginBruteForceStore.delete(clientIp);

      const sessionToken = createSignedSessionToken({
        id: userRecord.id,
        email: userRecord.email,
        name: userRecord.fullName,
      });

      setPersistentSessionCookie(c, sessionToken);

      const responseData: LoginVaultResponseDto = {
        sessionId: `ses_${crypto.randomUUID().slice(0, 12)}`,
        role: "OPERATOR",
        email: userRecord.email,
        authorizedIp: "Conectado",
        maxSessionHours: SESSION_DURATION_DAYS * 24,
        redirectTo: "/",
      };

      return c.json(
        {
          message: "Sesión iniciada con éxito.",
          data: responseData,
        },
        200
      );
    }
  )
  .post(
    "/p2p/reset-password",
    zValidator("json", ResetPasswordSchema),
    async (c) => {
      const clientIp =
        c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1";
      const now = Date.now();
      const bruteRecord = loginBruteForceStore.get(clientIp);

      if (bruteRecord && now < bruteRecord.resetAt) {
        if (bruteRecord.attempts >= 10) {
          return c.json(
            {
              error:
                "Demasiados intentos fallidos. Por seguridad espera 60 segundos.",
            },
            429
          );
        }
        bruteRecord.attempts += 1;
      } else {
        loginBruteForceStore.set(clientIp, {
          attempts: 1,
          resetAt: now + 60_000,
        });
      }

      const payload = c.req.valid("json");
      const userRecord = await SupabaseVaultRepository.findUserByEmail(
        payload.email
      );

      if (!userRecord || !userRecord.totpSecret) {
        return c.json(
          {
            error:
              "Correo electrónico o código de Google Authenticator incorrecto.",
          },
          401
        );
      }

      const isTotpValid = verifyTotpCode(
        userRecord.totpSecret,
        payload.totpCode
      );

      if (!isTotpValid) {
        return c.json(
          {
            error:
              "Correo electrónico o código de Google Authenticator incorrecto.",
          },
          401
        );
      }

      const { passwordHash, passwordSalt } = hashPassword(payload.newPassword);
      const updated = await SupabaseVaultRepository.updateUserPassword(
        userRecord.id,
        passwordHash,
        passwordSalt
      );

      if (!updated) {
        return c.json(
          {
            error:
              "No fue posible actualizar la contraseña en este momento. Intenta nuevamente.",
          },
          500
        );
      }

      loginBruteForceStore.delete(clientIp);

      return c.json(
        {
          message:
            "Contraseña actualizada con éxito. Ya puedes iniciar sesión con tu nueva contraseña.",
          data: {
            success: true,
            email: userRecord.email,
          },
        },
        200
      );
    }
  )
  .post("/p2p/logout", async (c) => {
    deleteCookie(c, SESSION_COOKIE_NAME, {
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      secure: isSecureRequestCookie(c.req.url),
    });
    return c.json(
      {
        message: "Sesión cerrada exitosamente.",
      },
      200
    );
  })
  .post(
    "/p2p/verify-password",
    zValidator("json", VerifyPasswordSchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "Sesión no autorizada." }, 401);
      }

      const { password } = c.req.valid("json");
      const userRecord = await SupabaseVaultRepository.findUserById(user.id);

      if (!userRecord) {
        return c.json({ error: "Usuario no encontrado." }, 401);
      }

      const isValid = verifyPasswordHash(
        password,
        userRecord.passwordHash,
        userRecord.passwordSalt
      );

      if (!isValid) {
        return c.json(
          {
            error:
              "Contraseña incorrecta. Ingresa la contraseña de tu cuenta de operador.",
          },
          401
        );
      }

      return c.json({ verified: true }, 200);
    }
  )
  .get("/p2p/me", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado" }, 401);
    }
    if (!user.name) {
      const userRecord = await SupabaseVaultRepository.findUserById(user.id);
      if (userRecord?.fullName) {
        return c.json({ data: { ...user, name: userRecord.fullName } }, 200);
      }
    }
    return c.json({ data: user }, 200);
  })
  .get(
    "/p2p/summary",
    zValidator("query", GetSummaryQuerySchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }
      const { period, method, date, month } = c.req.valid("query");
      const summary = await P2PAccountingService.getSummary({
        userId: user.id,
        period,
        method,
        date,
        month,
      });
      return c.json({ data: summary }, 200);
    }
  )
  .get(
    "/p2p/banks",
    zValidator("query", GetBanksQuerySchema),
    async (c) => {
      const { amount, buyAmount, sellAmount } = c.req.valid("query");
      const effectiveBuyAmount = buyAmount ?? amount ?? 100_000;
      const effectiveSellAmount = sellAmount ?? amount ?? 100_000;
      const banks = await BinanceP2PLiveService.getLiveBrechas(
        effectiveBuyAmount,
        effectiveSellAmount
      );
      return c.json({ data: banks }, 200);
    }
  )
  .get(
    "/p2p/chart-data",
    zValidator("query", GetChartDataQuerySchema),
    async (c) => {
      const { bank, timeframe } = c.req.valid("query");
      const chartData = await BinanceP2PLiveService.getBankChartData(
        bank,
        timeframe
      );
      return c.json({ data: chartData }, 200);
    }
  )
  .get("/p2p/collect-candles", async (c) => {
    const result = await BinanceP2PLiveService.collectHourlyCandlesSnapshot();
    return c.json({ data: result }, 200);
  })
  .post("/p2p/sync-binance", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }

    const orders = await P2PAccountingService.getUserOrdersFromVaultOrBinance(
      user.id
    );
    return c.json(
      {
        message: `Sincronización completada. Se encontraron ${orders.length} órdenes conciliadas.`,
        data: { count: orders.length },
      },
      200
    );
  })
  .post("/p2p/test-binance", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }

    const result = await P2PAccountingService.testBinanceConnection(user.id);
    if (!result.success) {
      return c.json({ error: result.message, data: result }, 400);
    }
    return c.json({ message: result.message, data: result }, 200);
  })
  .get(
    "/p2p/orders",
    zValidator("query", GetOrdersQuerySchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }
      const { period, tradeType, status, bank, date, month, page, limit } =
        c.req.valid("query");
      const result = await P2PAccountingService.getPaginatedOrders({
        userId: user.id,
        period,
        tradeType,
        status,
        bank,
        date,
        month,
        page,
        limit,
      });
      return c.json({ data: result }, 200);
    }
  )
  .get("/p2p/closings", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }
    let userName = user.name;
    if (!userName) {
      const userRecord = await SupabaseVaultRepository.findUserById(user.id);
      userName = userRecord?.fullName || "Dueño Principal";
    }
    const closingsData = await P2PAccountingService.getDailyClosings(user.id);
    return c.json(
      {
        data: {
          ...closingsData,
          userName,
        },
      },
      200
    );
  })
  .post(
    "/p2p/vault",
    zValidator("json", SaveBinanceVaultBodySchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }

      if (user.role === "AUDITOR_SENIAT") {
        return c.json(
          {
            error:
              "Acceso denegado: El Modo Contador no tiene permisos sobre la Bóveda API de Binance.",
          },
          403
        );
      }

      const payload = c.req.valid("json");
      const savedVault = await P2PAccountingService.saveBinanceVaultCredentials({
        userId: user.id,
        label: payload.label,
        apiKey: payload.apiKey,
        apiSecret: payload.apiSecret,
      });

      return c.json(
        {
          message:
            "Llave de Solo Lectura cifrada con AES-256-GCM y guardada exitosamente.",
          data: savedVault,
        },
        201
      );
    }
  )
  .delete("/p2p/vault", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }

    if (user.role === "AUDITOR_SENIAT") {
      return c.json(
        {
          error:
            "Acceso denegado: El Modo Contador no tiene permisos sobre la Bóveda API de Binance.",
        },
        403
      );
    }

    const result = await P2PAccountingService.unlinkBinanceVaultCredentials(
      user.id
    );

    return c.json(
      {
        message:
          "Cuenta de Binance desvinculada. Ya puedes vincular una nueva cuenta cuando desees.",
        data: result,
      },
      200
    );
  })
  .get("/p2p/merchant-badge", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }
    const badgeConfig = await P2PAccountingService.getMerchantBadgeConfig(
      user.id
    );
    return c.json({ data: badgeConfig }, 200);
  })
  .post(
    "/p2p/merchant-badge",
    zValidator("json", UpdateMerchantBadgeSchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }
      if (user.role === "AUDITOR_SENIAT") {
        return c.json(
          {
            error:
              "Acceso denegado: El Modo Contador no puede modificar el nivel de insignia.",
          },
          403
        );
      }
      const { badge } = c.req.valid("json");
      const updated = await P2PAccountingService.updateMerchantBadgeConfig(
        user.id,
        badge
      );
      return c.json(
        {
          message: `Insignia actualizada a ${updated.emoji} ${updated.label} (${updated.feeLabel}).`,
          data: updated,
        },
        200
      );
    }
  )
  .get("/p2p/tax-config", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }
    const config = await P2PAccountingService.getUserTaxConfig(user.id);
    return c.json({ data: config }, 200);
  })
  .post(
    "/p2p/tax-config",
    zValidator("json", UpdateTaxConfigSchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }
      if (user.role === "AUDITOR_SENIAT") {
        return c.json(
          {
            error:
              "Acceso denegado: El Modo Contador no tiene permisos para modificar la configuración fiscal.",
          },
          403
        );
      }
      const payload = c.req.valid("json");
      const updated = await P2PAccountingService.updateUserTaxConfig(
        user.id,
        payload
      );
      return c.json(
        {
          message: `Tasas actualizadas exitosamente: SENIAT ${updated.seniatTaxPercent}% y Comisión ${updated.makerFeePercent}%.`,
          data: updated,
        },
        200
      );
    }
  )
  .get(
    "/p2p/export-closing",
    zValidator("query", ExportClosingQuerySchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.redirect("/login");
      }

      const { scope, date, month, shiftId, format } = c.req.valid("query");
      const report = await P2PAccountingService.buildClosingReport({
        userId: user.id,
        scope,
        date,
        month,
        shiftId,
      });

      const prefix =
        scope === "MONTH"
          ? "Cierre_Mensual"
          : scope === "SHIFT"
            ? "Cierre_Jornada"
            : "Cierre_Diario";
      const safeKey = report.periodKey.replace(/[^A-Za-z0-9_-]/g, "-");

      const extraHeaders: Record<string, string> = {};
      if (report.syncWarning) {
        extraHeaders["X-P2P-Sync-Warning"] = encodeURIComponent(
          report.syncWarning
        );
        extraHeaders["Access-Control-Expose-Headers"] =
          "Content-Disposition, X-P2P-Sync-Warning";
      }

      const privateNoStoreHeaders: Record<string, string> = {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      };

      if (format === "pdf") {
        const pdfBytes = await buildClosingPdfBytes(report);
        return new Response(Buffer.from(pdfBytes), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${prefix}_P2P_${safeKey}.pdf"`,
            ...privateNoStoreHeaders,
            ...extraHeaders,
          },
        });
      }

      if (format === "csv") {
        const csvString = buildClosingCsv(report);
        return new Response(csvString, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${prefix}_P2P_${safeKey}.csv"`,
            ...privateNoStoreHeaders,
            ...extraHeaders,
          },
        });
      }

      const xlsxBytes = await buildClosingWorkbookXlsx(report);
      return new Response(Buffer.from(xlsxBytes), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${prefix}_P2P_${safeKey}.xlsx"`,
          ...privateNoStoreHeaders,
          ...extraHeaders,
        },
      });
    }
  )
  .get("/p2p/export-csv", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.redirect("/login");
    }

    const dateParam = c.req.query("date");
    const monthParam = c.req.query("month");
    const scope = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? "MONTH" : "DAY";

    const report = await P2PAccountingService.buildClosingReport({
      userId: user.id,
      scope,
      date:
        dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
          ? dateParam
          : undefined,
      month:
        monthParam && /^\d{4}-\d{2}$/.test(monthParam)
          ? monthParam
          : undefined,
    });

    const csvString = buildClosingCsv(report);
    const prefix = scope === "MONTH" ? "Cierre_Mensual" : "Cierre_Diario";
    const safeKey = report.periodKey.replace(/[^A-Za-z0-9_-]/g, "-");

    return new Response(csvString, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${prefix}_P2P_${safeKey}.csv"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  })
  .get(
    "/p2p/shifts/state",
    zValidator("query", GetShiftStateQuerySchema),
    async (c) => {
      const user = c.get("user");
      if (!user) {
        return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
      }
      const { date } = c.req.valid("query");
      const state = await P2PAccountingService.getShiftDashboardState(
        user.id,
        date
      );
      return c.json({ data: state }, 200);
    }
  )
  .post("/p2p/shifts/start", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }
    if (user.role === "AUDITOR_SENIAT") {
      return c.json(
        {
          error:
            "Acceso denegado: El Modo Contador es de solo lectura y no puede iniciar jornadas.",
        },
        403
      );
    }
    const state = await P2PAccountingService.startShift(user.id);
    return c.json(
      {
        message: `Jornada #${state.activeShift?.shiftNumber ?? 1} iniciada desde las ${state.activeShift?.startTimeVetLabel ?? ""} VET.`,
        data: state,
      },
      200
    );
  })
  .post("/p2p/shifts/close", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "No autenticado. Inicia sesión en /login" }, 401);
    }
    if (user.role === "AUDITOR_SENIAT") {
      return c.json(
        {
          error:
            "Acceso denegado: El Modo Contador es de solo lectura y no puede cerrar jornadas.",
        },
        403
      );
    }
    const result = await P2PAccountingService.closeShift(user.id);
    return c.json(
      {
        message: result.closure
          ? `Jornada #${result.closure.shiftNumber} cerrada y guardada con éxito.`
          : "No había ninguna jornada activa para cerrar.",
        data: result,
      },
      200
    );
  })
  .get("/p2p/cron-daily-close", async (c) => {
    const authHeader = c.req.header("authorization");
    if (!isAuthorizedCronRequest(authHeader, env.CRON_SECRET)) {
      return c.json(
        { error: "No autorizado: se requiere CRON_SECRET válido." },
        401
      );
    }
    const result = await P2PAccountingService.runCronDailyCloseAllUsers();
    return c.json({ data: result }, 200);
  });

export type AppType = typeof routes;
export { baseApp as honoApp };
