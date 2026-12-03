-- Tulay database schema for Supabase.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run again after changes: tables use IF NOT EXISTS, functions use
-- CREATE OR REPLACE, and every policy is dropped before it is re-created.

create table if not exists public.profiles(id uuid primary key references auth.users on delete cascade, name text not null, grade text default '8', role text not null default 'student' check(role in ('student','teacher')), avatar jsonb default '{}', env text default 'Garden');
create table if not exists public.rooms(id uuid primary key default gen_random_uuid(), name text not null, type text check(type in ('class','social')), owner uuid not null references public.profiles);
create table if not exists public.members(room uuid references public.rooms on delete cascade, uid uuid references public.profiles on delete cascade, primary key(room,uid));
create table if not exists public.lessons(id uuid primary key, room uuid references public.rooms on delete cascade, owner uuid references public.profiles, data jsonb not null);
create table if not exists public.progress(uid uuid references public.profiles on delete cascade, lesson text, room uuid references public.rooms on delete cascade, xp integer not null, primary key(uid,lesson));
create table if not exists public.messages(id bigint generated always as identity primary key, room uuid references public.rooms on delete cascade, uid uuid references public.profiles, text text check(length(text)<=300), created_at timestamptz default now());
create or replace function public.is_member(r uuid) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from members where room=r and uid=auth.uid())$$;
create or replace function public.owns(r uuid) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from rooms where id=r and owner=auth.uid())$$;
create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and role='teacher')$$;
create or replace function public.can_see(u uuid) returns boolean language sql stable security definer set search_path=public as $$select u=auth.uid() or exists(select 1 from members m join rooms r on r.id=m.room where m.uid=u and r.owner=auth.uid()) or exists(select 1 from members a join members b on a.room=b.room where a.uid=auth.uid() and b.uid=u)$$;

-- Row level security: users only see rooms they belong to and people in those rooms.
alter table public.profiles enable row level security; alter table public.rooms enable row level security; alter table public.members enable row level security; alter table public.lessons enable row level security; alter table public.progress enable row level security; alter table public.messages enable row level security;
drop policy if exists profile_read on public.profiles;
create policy profile_read on public.profiles for select to authenticated using(public.can_see(id));
drop policy if exists profile_insert on public.profiles;
create policy profile_insert on public.profiles for insert to authenticated with check(id=auth.uid() and role='student');
drop policy if exists profile_update on public.profiles;
create policy profile_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
revoke update on public.profiles from authenticated; grant update(name,grade,avatar,env) on public.profiles to authenticated;
drop policy if exists room_read on public.rooms;
create policy room_read on public.rooms for select to authenticated using(public.is_member(id) or owner=auth.uid());
drop policy if exists member_read on public.members;
create policy member_read on public.members for select to authenticated using(public.is_member(room) or public.owns(room));
drop policy if exists lesson_read on public.lessons;
create policy lesson_read on public.lessons for select to authenticated using(public.is_member(room) or public.owns(room));
drop policy if exists lesson_insert on public.lessons;
create policy lesson_insert on public.lessons for insert to authenticated with check(owner=auth.uid() and public.owns(room) and public.is_teacher());
drop policy if exists progress_read on public.progress;
create policy progress_read on public.progress for select to authenticated using(uid=auth.uid() or public.owns(room));
drop policy if exists message_read on public.messages;
create policy message_read on public.messages for select to authenticated using(public.is_member(room));
drop policy if exists message_insert on public.messages;
create policy message_insert on public.messages for insert to authenticated with check(uid=auth.uid() and public.is_member(room));
create or replace function public.make_room(n text,t text) returns uuid language plpgsql security definer set search_path=public as $$declare r uuid; begin if auth.uid() is null or t not in ('class','social') or (t='class' and not public.is_teacher()) then raise exception 'Not permitted'; end if; insert into rooms(name,type,owner) values(left(n,100),t,auth.uid()) returning id into r; insert into members values(r,auth.uid()); return r; end$$;
create or replace function public.join_room(r uuid) returns void language plpgsql security definer set search_path=public as $$begin if auth.uid() is null then raise exception 'Sign in first'; end if; insert into members values(r,auth.uid()) on conflict do nothing; end$$;
create or replace function public.finish_lesson(l uuid,a integer) returns integer language plpgsql security definer set search_path=public as $$declare v lessons%rowtype; reward integer; begin select * into v from lessons where id=l; if not found or not public.is_member(v.room) then raise exception 'Not permitted'; end if; if a<>(v.data->>'correct')::integer then return 0; end if; reward=least(200,greatest(1,(v.data->>'xp')::integer)); insert into progress values(auth.uid(),l::text,v.room,reward) on conflict do nothing; return reward; end$$;
revoke execute on function public.make_room(text,text),public.join_room(uuid),public.finish_lesson(uuid,integer) from public,anon; grant execute on function public.make_room(text,text),public.join_room(uuid),public.finish_lesson(uuid,integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Live rooms (Supabase Realtime)
-- ---------------------------------------------------------------------------
-- 1) Push new chat messages to the app instantly (Postgres Changes).
--    Supabase still applies the message_read policy above, so only room
--    members receive a room's messages.
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- 2) Private channels 'room:<room id>' (avatars: presence + movement) and
--    'chat:<room id>' (chat push). Only members of that room may join or send.
create or replace function public.can_use_topic(t text) returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from members where uid=auth.uid() and t in ('room:'||room::text,'chat:'||room::text))$$;
revoke execute on function public.can_use_topic(text) from public,anon; grant execute on function public.can_use_topic(text) to authenticated;

drop policy if exists tulay_realtime_read on realtime.messages;
create policy tulay_realtime_read on realtime.messages for select to authenticated
  using (public.can_use_topic((select realtime.topic())));

drop policy if exists tulay_realtime_write on realtime.messages;
create policy tulay_realtime_write on realtime.messages for insert to authenticated
  with check (public.can_use_topic((select realtime.topic())) and realtime.messages.extension in ('broadcast','presence'));
