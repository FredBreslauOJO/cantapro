begin;
alter table public.cp_receipts add constraint cp_settlement_complete check (
 (settled_at is null and settled_by is null and pix_reference is null) or
 (settled_at is not null and settled_by is not null and pix_reference is not null and
 pix_reference ~ '^E[A-Za-z0-9]{31}$' and settled_at>=due_at and voided_at is null));
alter table public.cp_receipts add constraint cp_minimum_hold check (due_at>=paid_at+interval '720 hours');
create function public.cp_preserve_history() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='cp_receipts' then
  if old.settled_at is not null or old.voided_at is not null then
   raise exception 'Final receipt cannot be overwritten';
  end if;
  if new.settled_at is not null and (now()<old.due_at or not exists(select 1 from public.cp_ledger where invoice=old.invoice)) then
   raise exception 'Not eligible for settlement';
  end if;
 elsif tg_table_name='cp_partners' and old.approved_at is not null then
  raise exception 'Approval already recorded';
 end if;
 return new;
end $$;
revoke all on function public.cp_preserve_history() from public,anon,authenticated;
create trigger cp_protect_receipts before update on public.cp_receipts for each row execute function public.cp_preserve_history();
create trigger cp_protect_approval before update on public.cp_partners for each row execute function public.cp_preserve_history();
commit;
