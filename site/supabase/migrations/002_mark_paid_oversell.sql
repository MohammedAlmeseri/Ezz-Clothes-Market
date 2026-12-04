-- =============================================================
-- 002: payment completion flags oversold orders.
-- Safe to run more than once (create or replace).
-- =============================================================

-- Marks an order paid and counts stock down, in one transaction.
-- The size rows are locked first, so two payments for the last piece queue
-- up instead of both passing. If counted stock was already too low, the order
-- gets an "oversold" note for the owner instead of failing silently.
create or replace function public.mark_order_paid(p_order_id uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  short_lines integer;
begin
  update public.orders
     set status = 'paid', paid_at = now(), payment_reference = p_reference
   where id = p_order_id and status = 'pending_payment';
  if not found then
    return; -- already paid or cancelled: nothing to do, safe to call twice
  end if;

  -- Lock this order's size rows until the transaction ends.
  perform 1
    from public.variant_sizes s
    join public.order_items i on i.variant_id = s.variant_id and i.size = s.size
   where i.order_id = p_order_id
     for update of s;

  select count(*) into short_lines
    from public.order_items i
    join public.variant_sizes s on s.variant_id = i.variant_id and s.size = i.size
   where i.order_id = p_order_id and s.stock is not null and s.stock < i.quantity;

  update public.variant_sizes s
     set stock = greatest(s.stock - i.quantity, 0)
    from public.order_items i
   where i.order_id = p_order_id
     and s.variant_id = i.variant_id
     and s.size = i.size
     and s.stock is not null;

  insert into public.order_events (order_id, kind, from_status, to_status)
  values (p_order_id, 'paid', 'pending_payment', 'paid');

  if short_lines > 0 then
    insert into public.order_events (order_id, kind, note)
    values (p_order_id, 'note', 'Oversold: stock was lower than this order when it was paid. Check before shipping.');
  end if;
end;
$$;

revoke execute on function public.mark_order_paid(uuid, text) from public, anon, authenticated;
