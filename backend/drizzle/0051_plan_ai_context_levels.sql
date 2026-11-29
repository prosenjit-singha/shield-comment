-- D8 AI analysis levels per plan (admin-editable flags in feature_config.features).
-- Seed: every plan comment only, Growth/Pro + Page name, Pro + post caption. Plans that already
-- carry the flags (edited by an admin) are left alone, so a re-run never overwrites them.
UPDATE "plans"
SET "feature_config" = jsonb_set(
	"feature_config",
	'{features}',
	coalesce("feature_config"->'features', '{}'::jsonb) || jsonb_build_object(
		'aiContextCommentOnly', true,
		'aiContextPageName', "slug" IN ('growth', 'pro'),
		'aiContextPostCaption', "slug" = 'pro'
	)
)
WHERE NOT coalesce("feature_config"->'features', '{}'::jsonb) ? 'aiContextCommentOnly';
