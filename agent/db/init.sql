CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS documents (
  id    text PRIMARY KEY,
  type  text NOT NULL,
  title text NOT NULL
);

CREATE TABLE IF NOT EXISTS chunks (
  id          bigserial PRIMARY KEY,
  document_id text NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  content     text NOT NULL,
  embedding   vector(1536) NOT NULL,
  search_text tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
  UNIQUE (document_id, position)
);

CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS chunks_search_text_idx ON chunks USING gin (search_text);

CREATE OR REPLACE FUNCTION search_chunks_by_meaning(
  question_embedding vector,
  max_chunks         integer,
  min_similarity     double precision
)
RETURNS TABLE (document_id text, "position" integer, content text, similarity double precision)
LANGUAGE sql STABLE
AS $$
  WITH nearest AS MATERIALIZED (
    SELECT chunks.document_id, chunks.position, chunks.content, chunks.embedding <=> question_embedding AS distance
    FROM chunks
    ORDER BY distance
    LIMIT max_chunks
  )
  SELECT nearest.document_id, nearest.position, nearest.content, 1 - nearest.distance AS similarity
  FROM nearest
  WHERE 1 - nearest.distance >= min_similarity
  ORDER BY nearest.distance
$$;

CREATE OR REPLACE FUNCTION search_chunks_by_words(question text, max_chunks integer)
RETURNS TABLE (document_id text, "position" integer, content text)
LANGUAGE sql STABLE
AS $$
  WITH words AS (
    SELECT replace(plainto_tsquery('english', question)::text, ' & ', ' | ')::tsquery AS query
  )
  SELECT chunks.document_id, chunks.position, chunks.content
  FROM chunks, words
  WHERE chunks.search_text @@ words.query
  ORDER BY ts_rank(chunks.search_text, words.query) DESC, chunks.id
  LIMIT max_chunks
$$;

CREATE OR REPLACE PROCEDURE replace_knowledge_base(new_documents jsonb, new_chunks jsonb)
LANGUAGE sql
AS $$
  DELETE FROM documents;

  INSERT INTO documents (id, type, title)
  SELECT id, type, title
  FROM jsonb_to_recordset(new_documents) AS document (id text, type text, title text);

  INSERT INTO chunks (document_id, position, content, embedding)
  SELECT document_id, position, content, embedding
  FROM jsonb_to_recordset(new_chunks) AS chunk (document_id text, position integer, content text, embedding vector);
$$;
