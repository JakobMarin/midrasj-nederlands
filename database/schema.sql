-- Database schema voor Nederlandse Midrasj

CREATE TABLE midrash_passages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sefaria_ref TEXT UNIQUE NOT NULL,
  book TEXT NOT NULL,
  chapter INTEGER,
  verse_start INTEGER,
  verse_end INTEGER,
  hebrew_text TEXT,
  dutch_text TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'published')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passage_id UUID REFERENCES midrash_passages(id),
  suggested_text TEXT NOT NULL,
  reason TEXT,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'rejected')),
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_midrash_book_chapter ON midrash_passages(book, chapter);
CREATE INDEX idx_suggestions_passage ON suggestions(passage_id);
