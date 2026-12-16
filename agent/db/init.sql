CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE documents (
  id    text PRIMARY KEY,
  type  text NOT NULL,
  title text NOT NULL
);

CREATE TABLE chunks (
  id          bigserial PRIMARY KEY,
  document_id text NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  content     text NOT NULL,
  embedding   vector(1536) NOT NULL,
  search_text tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
  UNIQUE (document_id, position)
);

CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX chunks_search_text_idx ON chunks USING gin (search_text);
