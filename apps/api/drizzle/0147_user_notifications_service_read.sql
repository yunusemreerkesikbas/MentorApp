-- The service context inserts notifications with RETURNING (and ON CONFLICT DO NOTHING). Postgres checks
-- a returned row against the SELECT policies, and user_notifications had none for SERVICE/ADMIN, so under
-- the production runtime role (no BYPASSRLS) every in-app notification failed with 42501 and the daily
-- reminder cron answered 500. Every other service-written table already has this read policy.
CREATE POLICY user_notifications_service_read ON "user_notifications" FOR SELECT
  USING (current_setting('app.role', true) IN ('SERVICE', 'ADMIN'));
