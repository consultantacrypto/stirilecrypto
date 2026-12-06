BEGIN;
CREATE TABLE IF NOT EXISTS public.sc_affiliate_click_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  site text NOT NULL DEFAULT 'stirilecrypto',
  event_type text NOT NULL,
  partner text,
  product text,
  placement text NOT NULL,
  article_slug text,
  page_path text NOT NULL,
  slot_index integer,
  session_id text NOT NULL,
  utm_source text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  referrer text,
  CONSTRAINT sc_aff_site_check CHECK (site = 'stirilecrypto'),
  CONSTRAINT sc_aff_event_type_check CHECK (event_type IN ('view','click','code_copy')),
  CONSTRAINT sc_aff_partner_check CHECK (partner IS NULL OR partner ~ '^[a-z0-9-]{1,40}$'),
  CONSTRAINT sc_aff_product_check CHECK (product IS NULL OR product ~ '^[a-z0-9-]{1,80}$'),
  CONSTRAINT sc_aff_placement_check CHECK (placement ~ '^[a-z0-9_/-]{1,60}$'),
  CONSTRAINT sc_aff_article_slug_check CHECK (article_slug IS NULL OR article_slug ~ '^[a-z0-9-]{1,200}$'),
  CONSTRAINT sc_aff_page_path_check CHECK (char_length(page_path) <= 240 AND page_path ~ '^/' AND page_path !~ '[?@#]'),
  CONSTRAINT sc_aff_slot_check CHECK (slot_index IS NULL OR (slot_index >= 0 AND slot_index <= 40)),
  CONSTRAINT sc_aff_session_check CHECK (session_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  CONSTRAINT sc_aff_utm_len_check CHECK ((utm_source IS NULL OR char_length(utm_source) <= 120) AND (utm_medium IS NULL OR char_length(utm_medium) <= 120) AND (utm_campaign IS NULL OR char_length(utm_campaign) <= 120) AND (utm_content IS NULL OR char_length(utm_content) <= 120) AND (utm_term IS NULL OR char_length(utm_term) <= 120)),
  CONSTRAINT sc_aff_referrer_check CHECK (referrer IS NULL OR (char_length(referrer) <= 200 AND referrer !~ '[?@#]' AND referrer ~ '^https?://')),
  CONSTRAINT sc_aff_shape_check CHECK ((event_type = 'view' AND partner IS NULL AND product IS NULL AND slot_index IS NULL) OR (event_type IN ('click','code_copy') AND partner IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS sc_aff_dedup_idx ON public.sc_affiliate_click_events (session_id, event_type, placement, partner, product, article_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS sc_aff_created_idx ON public.sc_affiliate_click_events (created_at DESC);
CREATE INDEX IF NOT EXISTS sc_aff_article_idx ON public.sc_affiliate_click_events (article_slug, created_at DESC) WHERE article_slug IS NOT NULL;
COMMENT ON TABLE public.sc_affiliate_click_events IS 'Append-only anonymous affiliate/wallet clicks, wallet page views and code copies on stirilecrypto.ro. No IP, no PII.';
ALTER TABLE public.sc_affiliate_click_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sc_affiliate_click_events FROM PUBLIC;
REVOKE ALL ON TABLE public.sc_affiliate_click_events FROM anon;
REVOKE ALL ON TABLE public.sc_affiliate_click_events FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.sc_affiliate_click_events TO service_role;
CREATE OR REPLACE VIEW public.sc_affiliate_click_daily WITH (security_invoker = true) AS
SELECT (created_at AT TIME ZONE 'Europe/Bucharest')::date AS day, COALESCE(partner,'(none)') AS partner, COALESCE(product,'(none)') AS product, placement, COALESCE(article_slug,'(none)') AS article_slug, COALESCE(utm_source,'(none)') AS utm_source,
  count(*) FILTER (WHERE event_type='view') AS views, count(*) FILTER (WHERE event_type='click') AS clicks, count(*) FILTER (WHERE event_type='code_copy') AS code_copies, count(DISTINCT session_id) FILTER (WHERE event_type='click') AS click_sessions
FROM public.sc_affiliate_click_events GROUP BY 1,2,3,4,5,6;
REVOKE ALL ON TABLE public.sc_affiliate_click_daily FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.sc_affiliate_click_daily TO service_role;
COMMIT;
-- ROLLBACK: BEGIN; DROP VIEW IF EXISTS public.sc_affiliate_click_daily; DROP TABLE IF EXISTS public.sc_affiliate_click_events; COMMIT;
