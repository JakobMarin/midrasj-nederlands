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
