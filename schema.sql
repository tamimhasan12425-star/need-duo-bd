-- Run once in Supabase > SQL Editor
create table accounts(id uuid primary key references auth.users on delete cascade,
 role text not null default 'player' check(role in('player','admin')),
 status text not null default 'active' check(status in('active','suspended','banned')),
 created_at timestamptz default now());
create table profiles(id uuid primary key references accounts on delete cascade,
 nick text not null check(length(nick) between 2 and 24), avatar text,
 gender text check(length(gender)<12), br_rank text not null, cs_rank text not null,
 mode text not null check(mode in('BR','CS','Both')), style text not null,
 mic boolean not null default false, lang text not null, availability text check(length(availability)<60),
 looking text not null check(looking in('Duo','Squad','Both')), bio text check(length(bio)<=200),
 accepting boolean not null default true, show_online boolean not null default true,
 show_uid boolean not null default false, last_seen timestamptz, created_at timestamptz default now());
create table player_uid(user_id uuid primary key references profiles on delete cascade,
 uid text not null check(uid ~ '^[0-9]{6,15}$'));
create table requests(id bigint generated always as identity primary key,
 sender uuid not null references profiles on delete cascade, receiver uuid not null references profiles on delete cascade,
 status text not null default 'pending' check(status in('pending','accepted','rejected')),
 created_at timestamptz default now(), check(sender<>receiver));
create unique index one_pair on requests(least(sender,receiver),greatest(sender,receiver));
create table messages(id bigint generated always as identity primary key,
 sender uuid not null references profiles on delete cascade, receiver uuid not null references profiles on delete cascade,
 body text not null check(length(trim(body)) between 1 and 500), created_at timestamptz default now(), read_at timestamptz);
create table blocks(blocker uuid references profiles on delete cascade, blocked uuid references profiles on delete cascade,
 primary key(blocker,blocked));
create table reports(id bigint generated always as identity primary key,
 reporter uuid not null references profiles on delete cascade, target uuid not null references profiles on delete cascade,
 reason text not null check(length(reason) between 5 and 300), evidence text,
 status text not null default 'open' check(status in('open','closed')), created_at timestamptz default now());
create table notifications(id bigint generated always as identity primary key,
 user_id uuid references profiles on delete cascade, actor uuid references profiles on delete cascade,
 kind text, is_read boolean default false, created_at timestamptz default now());
create table announcements(id bigint generated always as identity primary key,
 body text not null check(length(body)<=500), created_at timestamptz default now());

create function is_admin() returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from accounts where id=auth.uid() and role='admin' and status='active')$$;
create function is_active() returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from accounts where id=auth.uid() and status='active')$$;
create function ok_user(u uuid) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from accounts where id=u and status='active')$$;
create function blocked_me(o uuid) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from blocks where blocker=o and blocked=auth.uid())$$;
create function any_block(o uuid) returns boolean language sql stable security definer set search_path=public as
$$select exists(select 1 from blocks where (blocker=o and blocked=auth.uid()) or (blocked=o and blocker=auth.uid()))$$;
create function partner(o uuid) returns boolean language sql stable security definer set search_path=public as
$$select not any_block(o) and ok_user(o) and exists(select 1 from requests where status='accepted'
 and ((sender=auth.uid() and receiver=o) or (receiver=auth.uid() and sender=o)))$$;
create function can_request(o uuid) returns boolean language sql stable security definer set search_path=public as
$$select not any_block(o) and ok_user(o) and exists(select 1 from profiles where id=o and accepting)$$;

create function new_account() returns trigger language plpgsql security definer set search_path=public as
$$begin insert into accounts(id) values(new.id); return new; end$$;
create trigger on_signup after insert on auth.users for each row execute function new_account();

-- spam, rate limits, contact details
create function guard() returns trigger language plpgsql security definer set search_path=public as $$
declare t text; bad text := '((\+?88)?[\s-]*0[\s-]*1[\s-]*[3-9]([\s-]*[0-9]){8}|https?://|www\.|wa\.me|t\.me/|[^ ]+@[^ ]+\.[a-z]{2,})';
begin
 if tg_table_name='messages' then t:=new.body;
  perform pg_advisory_xact_lock(hashtext(new.sender::text));
  if (select count(*) from messages where sender=new.sender and created_at>now()-interval '1 minute')>=20 then raise 'Slow down: 20 messages per minute'; end if;
  new.created_at:=now(); new.read_at:=null;
 elsif tg_table_name='profiles' then t:=concat_ws(' ',new.nick,new.bio,new.availability);
 elsif tg_table_name='requests' then
  perform pg_advisory_xact_lock(hashtext(new.sender::text));
  if (select count(*) from requests where sender=new.sender and created_at>now()-interval '1 day')>=20 then raise 'Daily limit: 20 requests'; end if;
  new.created_at:=now();
 else
  if (select count(*) from reports where reporter=new.reporter and created_at>now()-interval '1 day')>=5 then raise 'Daily limit: 5 reports'; end if;
  new.status:='open'; new.created_at:=now();
  select string_agg(body,E'\n') into new.evidence from (select body from messages where sender=new.target and receiver=new.reporter order by id desc limit 10) m;
 end if;
 if t ~* bad then raise 'Phone numbers, emails and links are not allowed'; end if;
 return new;
end$$;
create trigger g1 before insert on messages for each row execute function guard();
create trigger g2 before insert or update on profiles for each row execute function guard();
create trigger g3 before insert on requests for each row execute function guard();
create trigger g4 before insert on reports for each row execute function guard();

create function notify() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then insert into notifications(user_id,actor,kind) values(new.receiver,new.sender,'request');
 elsif new.status<>old.status then insert into notifications(user_id,actor,kind) values(new.sender,new.receiver,new.status); end if;
 return new;
end$$;
create trigger n1 after insert or update on requests for each row execute function notify();

create function ping() returns void language sql security definer set search_path=public as
$$update profiles set last_seen=case when show_online then now() end where id=auth.uid() and is_active()$$;
create function stats() returns json language sql stable security definer set search_path=public as
$$select json_build_object('total',count(*),'active',count(*) filter(where last_seen>now()-interval '24 hours'),
 'online',count(*) filter(where last_seen>now()-interval '2 minutes')) from profiles where ok_user(id)$$;
create function admin_set_status(target uuid,new_status text) returns void language plpgsql security definer set search_path=public as
$$begin if not is_admin() or target=auth.uid() then raise 'Not allowed'; end if;
 update accounts set status=new_status where id=target and role<>'admin'; end$$;
create function admin_clean(target uuid) returns void language plpgsql security definer set search_path=public as
$$begin if not is_admin() then raise 'Not allowed'; end if;
 update profiles set bio='',availability='',avatar=null,nick='Player-'||left(target::text,6) where id=target; end$$;

do $$declare x text; begin foreach x in array array['accounts','profiles','player_uid','requests','messages','blocks','reports','notifications','announcements']
loop execute format('alter table %I enable row level security',x); execute format('revoke all on %I from anon,authenticated',x); end loop; end$$;

grant select on accounts,profiles,player_uid,requests,messages,blocks,reports,notifications,announcements to authenticated;
grant select on announcements to anon;
grant insert(id,nick,avatar,gender,br_rank,cs_rank,mode,style,mic,lang,availability,looking,bio,accepting,show_online,show_uid),
 update(nick,avatar,gender,br_rank,cs_rank,mode,style,mic,lang,availability,looking,bio,accepting,show_online,show_uid) on profiles to authenticated;
grant insert,update on player_uid to authenticated;
grant insert(sender,receiver), update(status) on requests to authenticated;
grant insert(sender,receiver,body), update(read_at) on messages to authenticated;
grant insert,delete on blocks to authenticated;
grant insert(reporter,target,reason), update(status) on reports to authenticated;
grant update(is_read) on notifications to authenticated;
grant insert(body), delete on announcements to authenticated;

create policy a on accounts for select using(id=auth.uid() or is_admin());
create policy p1 on profiles for select using(id=auth.uid() or is_admin() or (is_active() and ok_user(id) and not blocked_me(id)));
create policy p2 on profiles for insert with check(id=auth.uid() and is_active());
create policy p3 on profiles for update using(id=auth.uid() and is_active()) with check(id=auth.uid());
create policy u1 on player_uid for select using(user_id=auth.uid() or is_admin() or partner(user_id)
 or (is_active() and not any_block(user_id) and exists(select 1 from profiles where id=user_id and show_uid)));
create policy u2 on player_uid for insert with check(user_id=auth.uid() and is_active());
create policy u3 on player_uid for update using(user_id=auth.uid() and is_active()) with check(user_id=auth.uid());
create policy r1 on requests for select using(auth.uid() in(sender,receiver));
create policy r2 on requests for insert with check(sender=auth.uid() and is_active() and can_request(receiver));
create policy r3 on requests for update using(receiver=auth.uid() and status='pending' and is_active() and not any_block(sender))
 with check(receiver=auth.uid() and status in('accepted','rejected'));
create policy m1 on messages for select using(auth.uid() in(sender,receiver));
create policy m2 on messages for insert with check(sender=auth.uid() and is_active() and partner(receiver));
create policy m3 on messages for update using(receiver=auth.uid()) with check(receiver=auth.uid());
create policy b1 on blocks for all using(blocker=auth.uid()) with check(blocker=auth.uid() and blocked<>auth.uid());
create policy re1 on reports for insert with check(reporter=auth.uid() and target<>auth.uid() and is_active());
create policy re2 on reports for select using(is_admin());
create policy re3 on reports for update using(is_admin());
create policy no1 on notifications for select using(user_id=auth.uid());
create policy no2 on notifications for update using(user_id=auth.uid());
create policy an1 on announcements for select using(true);
create policy an2 on announcements for insert with check(is_admin());
create policy an3 on announcements for delete using(is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('avatars','avatars',true,1048576,'{image/jpeg,image/png,image/webp}');
create policy av1 on storage.objects for insert to authenticated with check(bucket_id='avatars' and name=auth.uid()::text and public.is_active());
create policy av2 on storage.objects for update to authenticated using(bucket_id='avatars' and name=auth.uid()::text and public.is_active());
create policy av3 on storage.objects for select to authenticated using(bucket_id='avatars' and (name=auth.uid()::text or public.is_admin()));
create policy av4 on storage.objects for delete to authenticated using(bucket_id='avatars' and (name=auth.uid()::text or public.is_admin()));

alter publication supabase_realtime add table messages, notifications;
