create table public.cp_partners (
 id uuid primary key references auth.users(id), code text unique not null default replace(gen_random_uuid()::text,'-',''),
 legal_name text not null, email text not null, pix text not null, terms_version text not null,
 terms_text text not null, accepted_at timestamptz not null default now(),
 approved_at timestamptz, approved_by uuid
);
create table public.cp_referrals (
 member uuid primary key references auth.users(id), partner uuid not null references public.cp_partners(id),
 linked_at timestamptz not null default now(), check(member<>partner)
);
create index cp_by_partner on public.cp_referrals(partner);
create table public.cp_receipts (
 invoice text primary key, member uuid not null references public.cp_referrals(member),
 subscription text not null, cents integer not null check(cents>0), paid_at timestamptz not null,
 due_at timestamptz not null, settled_at timestamptz, settled_by uuid, pix_reference text unique,
 voided_at timestamptz
);
create index cp_by_member on public.cp_receipts(member,paid_at);
alter table public.cp_partners enable row level security;
alter table public.cp_referrals enable row level security;
alter table public.cp_receipts enable row level security;
create view public.cp_ledger with (security_invoker=true) as
 select invoice,partner,cents,paid_at,due_at,settled_at,pix_reference,voided_at from (
 select r.*,f.partner,row_number() over(partition by r.member order by paid_at,invoice) as seq
 from public.cp_receipts r join public.cp_referrals f using(member)
 ) ranked where seq<=2;
revoke all on public.cp_partners,public.cp_referrals,public.cp_receipts,public.cp_ledger from public,anon,authenticated,service_role;
grant select,insert on public.cp_partners,public.cp_referrals,public.cp_receipts to service_role;
grant select on public.cp_ledger to service_role;
grant update(approved_at,approved_by) on public.cp_partners to service_role;
grant update(settled_at,settled_by,pix_reference,voided_at) on public.cp_receipts to service_role;
