-- Wave 4 (M1-P1-12): Immutable PostgreSQL full-text search helpers matching V21's search_vector expression
-- so JPA Criteria specifications can leverage websearch_to_tsquery and ts_rank without breaking ddl-auto: validate.
CREATE OR REPLACE FUNCTION sakan_fts_match(p_title TEXT, p_description TEXT, p_query TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT (
        setweight(to_tsvector('simple', coalesce(p_title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(p_description, '')), 'B')
    ) @@ websearch_to_tsquery('simple', p_query);
$$;

CREATE OR REPLACE FUNCTION sakan_fts_rank(p_title TEXT, p_description TEXT, p_query TEXT)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT ts_rank(
        setweight(to_tsvector('simple', coalesce(p_title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(p_description, '')), 'B'),
        websearch_to_tsquery('simple', p_query)
    )::double precision;
$$;
