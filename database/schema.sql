-- Schema voor Supabase (PostgreSQL)
-- Uitvoeren in de Supabase SQL Editor

create extension if not exists "uuid-ossp";

create table if not exists midrash_passages (
  id uuid primary key default uuid_generate_v4(),
  sefaria_ref text unique not null,
  book text not null,
  chapter integer,
  verse_start integer,
  verse_end integer,
  hebrew_text text,
  dutch_text text,
  status text default 'draft' check (status in ('draft', 'reviewed', 'published')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists suggestions (
  id uuid primary key default uuid_generate_v4(),
  passage_id uuid references midrash_passages(id) on delete cascade,
  suggested_text text not null,
  reason text,
  status text default 'open' check (status in ('open', 'accepted', 'rejected')),
  created_by text,
  created_at timestamptz default now()
);

create index if not exists idx_midrash_book_chapter on midrash_passages(book, chapter);
create index if not exists idx_suggestions_passage on suggestions(passage_id);

-- Row Level Security (aanbevolen)
alter table midrash_passages enable row level security;
alter table suggestions enable row level security;

-- Publieke lees-toegang
create policy "Public read passages" on midrash_passages for select using (true);
create policy "Public insert suggestions" on suggestions for insert with check (true);

-- Rashi-commentaar (Rosenbaum & Silbermann, 1929-1934, Public Domain, via Sefaria)
create table if not exists rashi_comments (
  id uuid primary key default uuid_generate_v4(),
  sefaria_ref text unique not null,        -- bv. Rashi_on_Genesis.1.1.1
  book text not null,
  chapter integer not null,
  verse integer not null,
  comment_index integer not null,          -- volgorde binnen het vers
  dibur_hamatchil text,                    -- Hebreeuws lemma (kopje)
  dibur_hamatchil_nl text,                 -- Nederlandse weergave van het lemma
  hebrew_text text,                        -- Hebreeuwse Rashi (Public Domain)
  english_text text,                       -- Engelse bron (Rosenbaum & Silbermann, PD)
  dutch_text text,                         -- Nederlandse vertaling (door ons)
  status text default 'draft' check (status in ('draft', 'reviewed', 'published')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_rashi_book_chapter on rashi_comments(book, chapter, verse, comment_index);
alter table rashi_comments enable row level security;
create policy "Public read published rashi" on rashi_comments for select using (status = 'published');
