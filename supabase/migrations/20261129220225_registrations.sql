-- relationship between customer passes (in customer table) and their devices
create table registrations (
    id uuid primary key default gen_random_uuid(),
    customer_id uuid not null references customers(id) on delete cascade,
    device_id text not null references devices(id) on delete cascade,
    created_at timestamptz not null default now(),
    constraint registrations_customer_device_unique unique (customer_id, device_id)
);

alter table registrations enable row level security;
grant select, insert, delete on table public.registrations to service_role;
