ALTER TABLE "auto_reply_templates" DROP CONSTRAINT "auto_reply_templates_meaning_check";--> statement-breakpoint
ALTER TABLE "auto_reply_templates" DROP CONSTRAINT "auto_reply_templates_reply_text_check";--> statement-breakpoint
ALTER TABLE "auto_reply_templates" DROP COLUMN "meaning";--> statement-breakpoint
ALTER TABLE "auto_reply_templates" DROP COLUMN "reply_text";--> statement-breakpoint
ALTER TABLE "auto_reply_templates" ADD CONSTRAINT "auto_reply_templates_replies_check" CHECK ((reply_en is not null or reply_bn is not null) and (reply_en is null or char_length(reply_en) between 1 and 500) and (reply_bn is null or char_length(reply_bn) between 1 and 500));