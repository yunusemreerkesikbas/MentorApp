CREATE TABLE "google_mobile_attempts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"verifier_hash" text NOT NULL,
	"nonce" text NOT NULL,
	"signed_state" text NOT NULL,
	"outcome" jsonb,
	"opened_at" timestamp with time zone,
	"callback_claimed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "google_mobile_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "google_mobile_attempts_expiry_idx" ON "google_mobile_attempts" USING btree ("expires_at");--> statement-breakpoint
CREATE POLICY "google_mobile_attempts_service" ON "google_mobile_attempts" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.role', true) = 'SERVICE') WITH CHECK (current_setting('app.role', true) = 'SERVICE');--> statement-breakpoint
ALTER TABLE "google_mobile_attempts" FORCE ROW LEVEL SECURITY;
