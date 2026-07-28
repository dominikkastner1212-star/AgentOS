CREATE FUNCTION public.cosine_similarity(
  p_left real[],
  p_right real[]
)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  WITH components AS (
    SELECT left_value::double precision, right_value::double precision
    FROM unnest(p_left, p_right) AS embedding_values(left_value, right_value)
  ), totals AS (
    SELECT
      sum(left_value * right_value) AS dot_product,
      sqrt(sum(left_value * left_value)) AS left_norm,
      sqrt(sum(right_value * right_value)) AS right_norm
    FROM components
  )
  SELECT CASE
    WHEN cardinality(p_left) <> cardinality(p_right) OR cardinality(p_left) = 0 THEN NULL
    WHEN left_norm = 0 OR right_norm = 0 THEN NULL
    ELSE dot_product / (left_norm * right_norm)
  END
  FROM totals;
$$;

CREATE FUNCTION public.search_knowledge(
  p_team_id uuid,
  p_embedding real[],
  p_limit integer DEFAULT 8
)
RETURNS TABLE (chunk_id uuid, source_id uuid, content text, similarity double precision)
LANGUAGE sql
STABLE
AS $$
  SELECT kc.id, kc.source_id, kc.content, public.cosine_similarity(kc.embedding, p_embedding)
  FROM public.knowledge_chunks kc
  WHERE kc.team_id = p_team_id
    AND EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = kc.team_id
        AND tm.user_id = (
          NULLIF(current_setting('hasura.user', true), '')::jsonb ->> 'x-hasura-user-id'
        )::uuid
    )
  ORDER BY public.cosine_similarity(kc.embedding, p_embedding) DESC NULLS LAST
  LIMIT LEAST(GREATEST(p_limit, 1), 20);
$$;
