CREATE TABLE "auto_reply_settings" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auto_reply_templates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"category" text NOT NULL,
	"meaning" text NOT NULL,
	"phrases" text[] DEFAULT '{}' NOT NULL,
	"reply_text" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auto_reply_templates_category_check" CHECK (category in ('SAFE_INQUIRY', 'COMPETITOR_POACH', 'SCAM_PHISHING', 'SPAM_IRRELEVANT', 'ABUSIVE_TOXIC')),
	CONSTRAINT "auto_reply_templates_meaning_check" CHECK (char_length(meaning) between 1 and 80),
	CONSTRAINT "auto_reply_templates_reply_text_check" CHECK (char_length(reply_text) between 1 and 500),
	CONSTRAINT "auto_reply_templates_phrases_check" CHECK (cardinality(phrases) <= 20 and array_position(phrases, null) is null)
);
--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP CONSTRAINT "moderation_policies_safe_inquiry_reply_check";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP CONSTRAINT "moderation_policies_competitor_poach_reply_check";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP CONSTRAINT "moderation_policies_scam_phishing_reply_check";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP CONSTRAINT "moderation_policies_spam_irrelevant_reply_check";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP CONSTRAINT "moderation_policies_abusive_toxic_reply_check";--> statement-breakpoint
ALTER TABLE "auto_reply_settings" ADD CONSTRAINT "auto_reply_settings_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auto_reply_templates" ADD CONSTRAINT "auto_reply_templates_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auto_reply_templates_workspace_id_created_at_index" ON "auto_reply_templates" USING btree ("workspace_id","created_at");--> statement-breakpoint
-- AR-T1 data: every per-category auto-reply that was switched on becomes a catch-all template
-- (meaning "Any comment", no phrases) with its Bangla text (English when Bangla is missing), and its
-- workspace gets the new module switch on. Switched-off texts are not copied.
INSERT INTO "auto_reply_templates" ("id", "workspace_id", "category", "meaning", "phrases", "reply_text")
SELECT gen_random_uuid(), p."workspace_id", v."category", 'Any comment', '{}', coalesce(v."bn", v."en")
FROM "moderation_policies" AS p
CROSS JOIN LATERAL (VALUES
	('SAFE_INQUIRY', p."safe_inquiry_auto_reply", p."safe_inquiry_reply_en", p."safe_inquiry_reply_bn"),
	('COMPETITOR_POACH', p."competitor_poach_auto_reply", p."competitor_poach_reply_en", p."competitor_poach_reply_bn"),
	('SCAM_PHISHING', p."scam_phishing_auto_reply", p."scam_phishing_reply_en", p."scam_phishing_reply_bn"),
	('SPAM_IRRELEVANT', p."spam_irrelevant_auto_reply", p."spam_irrelevant_reply_en", p."spam_irrelevant_reply_bn"),
	('ABUSIVE_TOXIC', p."abusive_toxic_auto_reply", p."abusive_toxic_reply_en", p."abusive_toxic_reply_bn")
) AS v ("category", "on", "en", "bn")
WHERE v."on" AND coalesce(v."bn", v."en") IS NOT NULL;
--> statement-breakpoint
INSERT INTO "auto_reply_settings" ("workspace_id", "enabled")
SELECT DISTINCT "workspace_id", true FROM "auto_reply_templates"
ON CONFLICT ("workspace_id") DO NOTHING;
--> statement-breakpoint
-- AR-T1 plans: the auto-reply feature flag becomes a template limit (Starter 5 · Growth 10 · Pro 30;
-- Free 0). Only where the key is missing, so admin edits survive a re-run; the old flag is removed.
UPDATE "plans" AS p
SET "feature_config" = jsonb_set(p."feature_config", '{limits,autoReplyTemplates}', to_jsonb(v."n"))
FROM (VALUES ('free', 0), ('starter', 5), ('growth', 10), ('pro', 30)) AS v ("slug", "n")
WHERE p."slug" = v."slug"
	AND jsonb_typeof(p."feature_config" -> 'limits') = 'object'
	AND NOT ((p."feature_config" -> 'limits') ? 'autoReplyTemplates');
--> statement-breakpoint
UPDATE "plans" SET "feature_config" = "feature_config" #- '{features,autoReplyTemplates}'
WHERE ("feature_config" -> 'features') ? 'autoReplyTemplates';
--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "safe_inquiry_auto_reply";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "safe_inquiry_reply_en";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "safe_inquiry_reply_bn";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "competitor_poach_auto_reply";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "competitor_poach_reply_en";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "competitor_poach_reply_bn";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "scam_phishing_auto_reply";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "scam_phishing_reply_en";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "scam_phishing_reply_bn";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "spam_irrelevant_auto_reply";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "spam_irrelevant_reply_en";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "spam_irrelevant_reply_bn";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "abusive_toxic_auto_reply";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "abusive_toxic_reply_en";--> statement-breakpoint
ALTER TABLE "moderation_policies" DROP COLUMN "abusive_toxic_reply_bn";