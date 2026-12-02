CREATE TABLE "user_blocks" (
	"blocker_id" uuid NOT NULL,
	"blocked_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_blocks_blocker_id_blocked_id_pk" PRIMARY KEY("blocker_id","blocked_id"),
	CONSTRAINT "user_blocks_not_self" CHECK ("user_blocks"."blocker_id" <> "user_blocks"."blocked_id")
);
--> statement-breakpoint
ALTER TABLE "user_blocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocker_id_users_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_id_users_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_blocks_blocked_idx" ON "user_blocks" USING btree ("blocked_id");--> statement-breakpoint
CREATE POLICY "user_blocks_owner" ON "user_blocks" AS PERMISSIVE FOR ALL TO public USING ("user_blocks"."blocker_id"::text = current_setting('app.user_id', true) OR current_setting('app.role', true) = 'SERVICE') WITH CHECK ("user_blocks"."blocker_id"::text = current_setting('app.user_id', true) OR current_setting('app.role', true) = 'SERVICE');--> statement-breakpoint
ALTER TABLE "user_blocks" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- A member no longer reads threads or replies by people they blocked (App Store guideline 1.2).
-- Service-context feed queries apply the same rule in code (ForumDiscoveryRepository).
ALTER POLICY forum_threads_read ON "forum_threads"
  USING (
    (deleted_at IS NULL AND current_setting('app.user_id', true) <> ''
      AND NOT EXISTS (
        SELECT 1 FROM "user_blocks" ub
        WHERE ub.blocker_id = nullif(current_setting('app.user_id', true), '')::uuid
          AND ub.blocked_id = "forum_threads".author_id
      ))
    OR current_setting('app.role', true) IN ('SERVICE', 'ADMIN')
  );--> statement-breakpoint
ALTER POLICY forum_posts_read ON "forum_posts"
  USING (
    (deleted_at IS NULL AND current_setting('app.user_id', true) <> ''
      AND NOT EXISTS (
        SELECT 1 FROM "user_blocks" ub
        WHERE ub.blocker_id = nullif(current_setting('app.user_id', true), '')::uuid
          AND ub.blocked_id = "forum_posts".author_id
      ))
    OR current_setting('app.role', true) IN ('SERVICE', 'ADMIN')
  );
