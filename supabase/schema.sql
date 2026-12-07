-- =========================================================================
-- Esquema SQL Oficial — Bot P2P Venezuela (Supabase PostgreSQL)
-- Copia y ejecuta este script en el "SQL Editor" de tu proyecto Supabase:
-- https://supabase.com/dashboard/project/[PROJECT-REF]/sql/new
-- =========================================================================

-- 1. Tabla de Operadores (Usuarios del Bot)
CREATE TABLE IF NOT EXISTS public.p2p_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  totp_secret TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'OPERATOR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabla de Bóveda de Claves API de Binance (Cifradas con AES-256-GCM)
CREATE TABLE IF NOT EXISTS public.api_credentials (
  user_id TEXT PRIMARY KEY REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Binance P2P Principal',
  api_key_masked TEXT NOT NULL,
  api_key_encrypted TEXT NOT NULL,
  api_secret_encrypted TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  is_read_only_verified BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabla de Órdenes P2P Espejo Binance (Todos los estados y orden cronológico exacto)
CREATE TABLE IF NOT EXISTS public.p2p_orders (
  order_number TEXT NOT NULL,
  adv_no TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  time_vet_label TEXT NOT NULL,
  trade_type TEXT NOT NULL CHECK (trade_type IN ('BUY', 'SELL')),
  order_status TEXT NOT NULL DEFAULT 'COMPLETED',
  status_category TEXT NOT NULL DEFAULT 'COMPLETED',
  advertisement_role TEXT NOT NULL DEFAULT 'MAKER',
  asset TEXT NOT NULL DEFAULT 'USDT',
  fiat TEXT NOT NULL DEFAULT 'VES',
  pay_method_name TEXT NOT NULL,
  counter_part_nick_name TEXT NOT NULL,
  amount_usdt TEXT NOT NULL,
  commission_usdt TEXT NOT NULL DEFAULT '0',
  unit_price_ves TEXT NOT NULL,
  total_price_ves TEXT NOT NULL DEFAULT '0',
  cost_basis_rate_ves TEXT NOT NULL DEFAULT '0',
  create_time_ms BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, order_number)
);

-- Migraciones idempotentes por si la tabla p2p_orders ya existía previamente
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS adv_no TEXT NOT NULL DEFAULT '';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS order_status TEXT NOT NULL DEFAULT 'COMPLETED';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS status_category TEXT NOT NULL DEFAULT 'COMPLETED';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS asset TEXT NOT NULL DEFAULT 'USDT';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS fiat TEXT NOT NULL DEFAULT 'VES';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS total_price_ves TEXT NOT NULL DEFAULT '0';
ALTER TABLE public.p2p_orders ADD COLUMN IF NOT EXISTS create_time_ms BIGINT NOT NULL DEFAULT 0;

-- Migración idempotente de PK simple (order_number) -> PK compuesta (user_id, order_number)
-- Evita que dos usuarios del bot que comercien entre sí sobrescriban la misma orden en Binance P2P.
DO $$
DECLARE
  pk_cols TEXT;
BEGIN
  SELECT string_agg(a.attname, ',' ORDER BY k.ord)
    INTO pk_cols
    FROM pg_constraint c
    JOIN unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
   WHERE c.conrelid = 'public.p2p_orders'::regclass
     AND c.contype = 'p';

  IF pk_cols = 'order_number' THEN
    ALTER TABLE public.p2p_orders DROP CONSTRAINT p2p_orders_pkey;
    ALTER TABLE public.p2p_orders ADD PRIMARY KEY (user_id, order_number);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_p2p_orders_user_create_time
  ON public.p2p_orders (user_id, create_time_ms DESC, order_number DESC);

CREATE INDEX IF NOT EXISTS idx_p2p_orders_open_status
  ON public.p2p_orders (user_id, create_time_ms ASC)
  WHERE status_category IN ('IN_PROGRESS', 'IN_APPEAL');

-- Estado de sincronización y candado distribuido para cuentas de alto volumen
CREATE TABLE IF NOT EXISTS public.p2p_sync_state (
  user_id TEXT PRIMARY KEY REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  last_order_create_ms BIGINT NOT NULL DEFAULT 0,
  lock_until TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  last_error TEXT
);

-- Cobertura exacta de sincronización por día calendario VET (evita huecos en reportes Excel mensuales/diarios)
CREATE TABLE IF NOT EXISTS public.p2p_sync_day_coverage (
  user_id TEXT NOT NULL REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  date_iso_vet TEXT NOT NULL,
  is_complete BOOLEAN NOT NULL DEFAULT FALSE,
  buy_count INTEGER NOT NULL DEFAULT 0,
  sell_count INTEGER NOT NULL DEFAULT 0,
  open_orders_count INTEGER NOT NULL DEFAULT 0,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date_iso_vet)
);

CREATE INDEX IF NOT EXISTS idx_p2p_sync_day_coverage_user_date
  ON public.p2p_sync_day_coverage (user_id, date_iso_vet ASC);

-- 4. Tabla de Actas de Cierre Diario (11:59 PM VET)
CREATE TABLE IF NOT EXISTS public.daily_closings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  closing_date_label TEXT NOT NULL,
  closing_iso_date TEXT NOT NULL,
  executed_at_vet TEXT NOT NULL DEFAULT '23:59:00 VET',
  reconciled_orders INTEGER NOT NULL DEFAULT 0,
  total_volume_usdt TEXT NOT NULL,
  gross_profit_usdt TEXT NOT NULL,
  gross_profit_ves TEXT NOT NULL,
  seniat_tax_16_usdt TEXT NOT NULL,
  seniat_tax_16_ves TEXT NOT NULL,
  net_free_profit_usdt TEXT NOT NULL,
  net_free_profit_ves TEXT NOT NULL,
  integrity_hash_sha256 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, closing_iso_date)
);

-- 5. Configuración de Insignia Comerciante y Tasas por Operador
CREATE TABLE IF NOT EXISTS public.p2p_tax_config (
  user_id TEXT PRIMARY KEY REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  seniat_tax_percent DOUBLE PRECISION NOT NULL DEFAULT 16,
  maker_fee_percent DOUBLE PRECISION NOT NULL DEFAULT 0.2,
  merchant_badge TEXT NOT NULL DEFAULT 'BRONZE',
  badge_fee_percent DOUBLE PRECISION NOT NULL DEFAULT 0.2,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.p2p_tax_config ADD COLUMN IF NOT EXISTS merchant_badge TEXT NOT NULL DEFAULT 'BRONZE';
ALTER TABLE public.p2p_tax_config ADD COLUMN IF NOT EXISTS badge_fee_percent DOUBLE PRECISION NOT NULL DEFAULT 0.2;

-- 6. Velas Horarias 24/7 (1 Vela por cada Hora exacta - Hora Venezuela UTC-4)
CREATE TABLE IF NOT EXISTS public.p2p_hourly_candles (
  bank_name TEXT NOT NULL,
  hour_bucket_utc BIGINT NOT NULL,
  hour_label_vet TEXT NOT NULL,
  open DOUBLE PRECISION NOT NULL,
  high DOUBLE PRECISION NOT NULL,
  low DOUBLE PRECISION NOT NULL,
  close DOUBLE PRECISION NOT NULL,
  buy_open DOUBLE PRECISION NOT NULL,
  buy_close DOUBLE PRECISION NOT NULL,
  samples_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (bank_name, hour_bucket_utc)
);

CREATE INDEX IF NOT EXISTS idx_p2p_hourly_candles_bank_bucket
  ON public.p2p_hourly_candles (bank_name, hour_bucket_utc DESC);

-- 6.B Estado de Jornada Activa por Operador
CREATE TABLE IF NOT EXISTS public.p2p_active_shifts (
  user_id TEXT PRIMARY KEY REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  shift_id TEXT NOT NULL,
  date_iso_vet TEXT NOT NULL,
  shift_number INTEGER NOT NULL DEFAULT 1,
  shift_start_time_ms BIGINT NOT NULL,
  start_time_vet_label TEXT NOT NULL,
  merchant_badge TEXT NOT NULL DEFAULT 'BRONZE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6.C Historial de Cierres Parciales por Jornada (ShiftClosure)
CREATE TABLE IF NOT EXISTS public.p2p_shift_closures (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  date_iso_vet TEXT NOT NULL,
  date_label_vet TEXT NOT NULL,
  shift_number INTEGER NOT NULL,
  shift_start_time_ms BIGINT NOT NULL,
  shift_end_time_ms BIGINT NOT NULL,
  start_time_vet_label TEXT NOT NULL,
  end_time_vet_label TEXT NOT NULL,
  closed_by TEXT NOT NULL DEFAULT 'MANUAL',
  merchant_badge TEXT NOT NULL DEFAULT 'BRONZE',
  badge_fee_percent TEXT NOT NULL,
  summary_json JSONB NOT NULL,
  orders_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_p2p_shift_closures_user_date
  ON public.p2p_shift_closures (user_id, date_iso_vet DESC, shift_number ASC);

CREATE INDEX IF NOT EXISTS idx_p2p_shift_closures_user_id
  ON public.p2p_shift_closures (user_id, id);

-- 6.D Cierre Total del Día Consolidado (DailyTotalClosure - 11:59:59 PM VET)
CREATE TABLE IF NOT EXISTS public.p2p_daily_total_closures (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.p2p_users(id) ON DELETE CASCADE,
  date_iso_vet TEXT NOT NULL,
  month_iso_vet TEXT NOT NULL,
  date_label_vet TEXT NOT NULL,
  executed_at_vet TEXT NOT NULL DEFAULT '23:59:59 VET',
  shifts_count INTEGER NOT NULL DEFAULT 1,
  merchant_badge TEXT NOT NULL DEFAULT 'BRONZE',
  summary_json JSONB NOT NULL,
  shifts_meta_json JSONB NOT NULL,
  orders_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date_iso_vet)
);

CREATE INDEX IF NOT EXISTS idx_p2p_daily_total_closures_user_month
  ON public.p2p_daily_total_closures (user_id, month_iso_vet DESC, date_iso_vet ASC);

-- 7. Permisos y Políticas de Acceso (RLS)
ALTER TABLE public.p2p_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_closings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_tax_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_hourly_candles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_active_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_shift_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_daily_total_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_sync_day_coverage ENABLE ROW LEVEL SECURITY;

-- Políticas seguras: acceso cerrado a `anon` / `authenticated` (solo backend con `service_role`)
DROP POLICY IF EXISTS "Allow Backend MVP Access Users" ON public.p2p_users;
DROP POLICY IF EXISTS "Allow Backend MVP Access Credentials" ON public.api_credentials;
DROP POLICY IF EXISTS "Allow Backend MVP Access Orders" ON public.p2p_orders;
DROP POLICY IF EXISTS "Allow Backend MVP Access Closings" ON public.daily_closings;
DROP POLICY IF EXISTS "Allow Backend MVP Access TaxConfig" ON public.p2p_tax_config;
DROP POLICY IF EXISTS "Allow Backend MVP Access HourlyCandles" ON public.p2p_hourly_candles;
DROP POLICY IF EXISTS "Allow Backend MVP Access ActiveShifts" ON public.p2p_active_shifts;
DROP POLICY IF EXISTS "Allow Backend MVP Access ShiftClosures" ON public.p2p_shift_closures;
DROP POLICY IF EXISTS "Allow Backend MVP Access DailyTotalClosures" ON public.p2p_daily_total_closures;
DROP POLICY IF EXISTS "Allow Backend MVP Access SyncState" ON public.p2p_sync_state;
DROP POLICY IF EXISTS "Allow Backend MVP Access SyncDayCoverage" ON public.p2p_sync_day_coverage;

REVOKE ALL ON TABLE public.p2p_users FROM anon, authenticated;
REVOKE ALL ON TABLE public.api_credentials FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_orders FROM anon, authenticated;
REVOKE ALL ON TABLE public.daily_closings FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_tax_config FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_hourly_candles FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_active_shifts FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_shift_closures FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_daily_total_closures FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_sync_state FROM anon, authenticated;
REVOKE ALL ON TABLE public.p2p_sync_day_coverage FROM anon, authenticated;

GRANT ALL ON TABLE public.p2p_users TO service_role;
GRANT ALL ON TABLE public.api_credentials TO service_role;
GRANT ALL ON TABLE public.p2p_orders TO service_role;
GRANT ALL ON TABLE public.daily_closings TO service_role;
GRANT ALL ON TABLE public.p2p_tax_config TO service_role;
GRANT ALL ON TABLE public.p2p_hourly_candles TO service_role;
GRANT ALL ON TABLE public.p2p_active_shifts TO service_role;
GRANT ALL ON TABLE public.p2p_shift_closures TO service_role;
GRANT ALL ON TABLE public.p2p_daily_total_closures TO service_role;
GRANT ALL ON TABLE public.p2p_sync_state TO service_role;
GRANT ALL ON TABLE public.p2p_sync_day_coverage TO service_role;

-- 8. Recolección 24/7 Automática en la Nube (Opcional con pg_cron + pg_net en Supabase)
-- Activa las extensiones pg_cron y pg_net en Dashboard -> Database -> Extensions y ejecuta:
-- SELECT cron.schedule(
--   'collect-p2p-hourly-candles-24-7',
--   '*/5 * * * *',
--   $$ SELECT net.http_get(url := 'https://p2p-desk-00.vercel.app/api/p2p/collect-candles'); $$
-- );
