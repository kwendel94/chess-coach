-- Pocket Chess Coach: run once in Supabase (SQL Editor > New query > Run).
-- One row per profile holding that player's progress. Row level security
-- means each signed-in player can only read and write their own row.
create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
drop policy if exists "read own progress" on public.progress;
drop policy if exists "add own progress" on public.progress;
drop policy if exists "update own progress" on public.progress;
create policy "read own progress" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own progress" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own progress" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
