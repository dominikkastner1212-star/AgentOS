SET ROLE postgres;

CREATE FUNCTION public.search_knowledge(
  p_team_id uuid,
  p_embedding vector(1536),
  p_limit integer DEFAULT 8
)
RETURNS TABLE (chunk_id uuid, source_id uuid, content text, similarity double precision)
LANGUAGE sql
STABLE
AS $$
  SELECT kc.id, kc.source_id, kc.content, 1 - (kc.embedding <=> p_embedding)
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
  ORDER BY kc.embedding <=> p_embedding
  LIMIT LEAST(GREATEST(p_limit, 1), 20);
$$;
