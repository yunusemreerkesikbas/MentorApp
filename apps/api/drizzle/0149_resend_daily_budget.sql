CREATE TABLE "notification_resend_daily_usage" (
	"day" date PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"general_attempts" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notification_resend_daily_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "resend_usage_service" ON "notification_resend_daily_usage" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.role', true) = 'SERVICE') WITH CHECK (current_setting('app.role', true) = 'SERVICE'); --> statement-breakpoint
ALTER TABLE "notification_resend_daily_usage" FORCE ROW LEVEL SECURITY;
