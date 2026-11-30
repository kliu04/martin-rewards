create or replace function record_scan(p_customer_id uuid, p_scanner_id uuid)
returns table (stamps int, redeemed boolean, cooldown boolean)
language plpgsql
as $$
declare
    current_stamps int;
begin
    select c.stamps into current_stamps
    from customers c
    where c.id = p_customer_id
    for update;

    if not found then
        raise exception 'unknown customer';
    end if;

    if exists (
        select 1 from scans s
        where s.customer_id = p_customer_id
            and s.created_at > now() - interval '1 minute'
    ) then
        return query select current_stamps, false, true;
        return;
    end if;

    if current_stamps = 6 then
        update customers set stamps = 0 where id = p_customer_id;
        insert into scans (customer_id, scanner_id, stamps_after, kind)
            values (p_customer_id, p_scanner_id, 0, 'redeem');
        return query select 0, true, false;
    else
        update customers set stamps = current_stamps + 1 where id = p_customer_id;
        insert into scans (customer_id, scanner_id, stamps_after, kind)
            values (p_customer_id, p_scanner_id, current_stamps + 1, 'stamp');
        return query select current_stamps + 1, false, false;
    end if;
end;
$$;

revoke execute on function record_scan(uuid, uuid) from public, anon, authenticated;
grant execute on function record_scan(uuid, uuid) to service_role;
