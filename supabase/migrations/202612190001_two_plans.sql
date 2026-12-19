alter table public.setlist_members add column collaborative boolean not null default false;
alter table public.setlist_invites add column collaborative boolean not null default false;
create or replace function private.paid(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.user_subscriptions where user_id = p_user and plan_type in ('base','pro') and status in ('active','trialing'));
$$;
create or replace function private.edits_setlist(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.owns_setlist(p_id) or exists(select 1 from public.setlist_members
    where setlist_id=p_id and user_id=auth.uid() and (collaborative or private.paid(auth.uid())));
$$;
create or replace function private.content_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total bigint;
begin
  if tg_op='UPDATE' then
    if new.owner_id is distinct from old.owner_id then raise exception 'Ownership cannot be changed'; end if;
    new.created_by := old.created_by;
    return new;
  end if;
  new.owner_id := coalesce(new.owner_id,auth.uid());
  if new.owner_id is null then raise exception 'Owner required'; end if;
  select email into new.created_by from auth.users where id=new.owner_id;
  -- Same lock is used for membership acceptance: concurrent requests cannot exceed the quota.
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text,0));
  if not private.paid(new.owner_id) then
    if tg_table_name='songs' then
      select count(*) into total from public.songs where owner_id=new.owner_id;
      if total >= 10 then raise exception 'O plano Free permite até 10 músicas.'; end if;
    else
      select count(*) into total from public.setlists where owner_id=new.owner_id;
      if total >= 1 then raise exception 'FREE_SETLIST'; end if;
    end if;
  end if;
  return new;
end $$;
create or replace function public.create_setlist_invite(p_setlist_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  if not private.owns_setlist(p_setlist_id) then raise exception 'Owner required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if not private.paid(auth.uid()) and (select count(*) from public.setlists where owner_id=auth.uid()) > 1
    then raise exception 'FREE_SETLIST'; end if;
  perform 1 from public.setlists where id=p_setlist_id for update;
  token := replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
  update public.setlist_invites set revoked_at=now() where setlist_id=p_setlist_id and revoked_at is null;
  insert into public.setlist_invites(setlist_id,token_hash,created_by,expires_at,collaborative)
    values(p_setlist_id,encode(sha256(convert_to(token,'UTF8')),'hex'),auth.uid(),now()+interval '7 days',true);
  return token;
end $$;
create or replace function public.accept_setlist_invite(p_setlist_id uuid,p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); email text; editable boolean;
begin
  if caller is null then raise exception 'Faça login para aceitar.'; end if;
  select collaborative into editable from public.setlist_invites where setlist_id=p_setlist_id
    and token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and expires_at>now() and revoked_at is null for share;
  if not found then
    raise exception 'Convite inválido ou expirado. Solicite um novo link ao dono.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text,0));
  if private.reads_setlist(p_setlist_id) then
    if editable then update public.setlist_members set collaborative=true where user_id=caller and setlist_id=p_setlist_id; end if;
    return p_setlist_id; end if;

  select u.email into email from auth.users u where u.id=caller;
  insert into public.setlist_members(setlist_id,user_id,member_email,collaborative) values(p_setlist_id,caller,email,editable) on conflict do nothing;
  return p_setlist_id;
end $$;
-- Count successful imports only. Receipts survive song deletion and plan changes.
create table private.lyric_imports (
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null, song_id uuid not null,
 charged boolean not null, created_at timestamptz not null default now(),
 primary key(user_id,request_id)
);
revoke all on private.lyric_imports from public,anon,authenticated;
alter table private.lyric_imports enable row level security;

create function public.download_balance() returns integer
language sql stable security definer set search_path='' as $$
 select case when private.paid(auth.uid()) then null else
  greatest(0,5-count(*)::integer) end from private.lyric_imports
 where user_id=auth.uid() and charged;
$$;
revoke all on function public.download_balance() from public,anon;
grant execute on function public.download_balance() to authenticated;

create function public.import_online_song(p_user uuid,p_request uuid,p_song jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved uuid; charge boolean;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select song_id into saved from private.lyric_imports where user_id=p_user and request_id=p_request;
 if found then return saved; end if;
 charge := not private.paid(p_user);
 if charge and (select count(*) from private.lyric_imports where user_id=p_user and charged)>=5
 then raise exception 'FREE_DOWNLOADS'; end if;
 if nullif(trim(p_song->>'lyrics_text'),'') is null then raise exception 'EMPTY_LYRICS'; end if;
 insert into public.songs(owner_id,title,artist,lyrics_text,duration_seconds,timecode_blocks)
 values(p_user,p_song->>'title',p_song->>'artist',p_song->>'lyrics_text',(p_song->>'duration_seconds')::integer,p_song->'timecode_blocks')
 returning id into saved;
 insert into private.lyric_imports(user_id,request_id,song_id,charged) values(p_user,p_request,saved,charge);
 return saved;
end $$;
revoke all on function public.import_online_song(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.import_online_song(uuid,uuid,jsonb) to service_role;
