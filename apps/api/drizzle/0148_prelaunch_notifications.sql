CREATE TABLE "notification_optional_email_usage" (
	"day" date PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notification_optional_email_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mobile_push_tokens" ADD COLUMN "session_id" uuid;--> statement-breakpoint
CREATE POLICY "optional_email_service" ON "notification_optional_email_usage" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.role', true) = 'SERVICE') WITH CHECK (current_setting('app.role', true) = 'SERVICE');
--> statement-breakpoint
ALTER TABLE "notification_optional_email_usage" FORCE ROW LEVEL SECURITY;
