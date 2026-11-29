ALTER TABLE "auto_reply_templates" ADD COLUMN "reply_en" text;--> statement-breakpoint
ALTER TABLE "auto_reply_templates" ADD COLUMN "reply_bn" text;--> statement-breakpoint
ALTER TABLE "auto_reply_templates" ADD COLUMN "enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- AR-T2: the single reply text becomes the Bangla reply (0048 copied the Bangla text first); 0050 drops it.
UPDATE "auto_reply_templates" SET "reply_bn" = "reply_text";
