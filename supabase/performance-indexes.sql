-- =========================================================================
-- Fase 2: Índices de Alto Volumen — P2P Desk (Supabase PostgreSQL)
-- Script 100% idempotente y seguro (NO modifica tablas, columnas ni datos).
-- Ejecutar en Supabase -> SQL Editor:
-- https://supabase.com/dashboard/project/[PROJECT-REF]/sql/new
-- =========================================================================

-- 1. Índice compuesto para paginación SQL filtrada por tipo y estado (Espejo P2P / Modo Contador)
CREATE INDEX IF NOT EXISTS idx_p2p_orders_user_trade_status_time
  ON public.p2p_orders (user_id, trade_type, status_category, create_time_ms DESC, order_number DESC);

-- 2. Índice compuesto para filtrado por estado en orden cronológico exacto
CREATE INDEX IF NOT EXISTS idx_p2p_orders_user_status_time
  ON public.p2p_orders (user_id, status_category, create_time_ms DESC, order_number DESC);

-- 3. Índice parcial exclusivo para órdenes elegibles del Motor de Vuelta y Excel (COMPLETED + USDT + VES)
CREATE INDEX IF NOT EXISTS idx_p2p_orders_completed_usdt_ves
  ON public.p2p_orders (user_id, create_time_ms DESC, order_number DESC)
  WHERE status_category = 'COMPLETED' AND asset = 'USDT' AND fiat = 'VES';

-- 4. Índice de cobertura por usuario y estado de completitud (acelera detección de días ya cerrados)
CREATE INDEX IF NOT EXISTS idx_p2p_sync_day_coverage_complete
  ON public.p2p_sync_day_coverage (user_id, date_iso_vet DESC)
  WHERE is_complete = TRUE;

-- 5. Actualizar estadísticas del planificador de consultas de PostgreSQL
ANALYZE public.p2p_orders;
ANALYZE public.p2p_sync_day_coverage;
ANALYZE public.p2p_hourly_candles;
ANALYZE public.p2p_daily_total_closures;
