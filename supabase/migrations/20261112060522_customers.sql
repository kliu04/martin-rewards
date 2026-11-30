create table customers (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    email text not null unique,
    stamps int not null default 0,
    auth_token uuid not null default gen_random_uuid(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table customers enable row level security;
grant select, insert, update, delete on table public.customers to service_role;

create function customers_set_updated_at() returns trigger
language plpgsql as $$
    begin
        new.updated_at := now();
        return new;
    end
$$;


create or replace trigger customers_set_updated_at before update on customers
    for each row execute function customers_set_updated_at();
