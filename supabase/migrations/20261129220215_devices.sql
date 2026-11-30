create table devices (
    id text primary key, -- given to us by apple
    push_token text not null,
    created_at timestamptz not null default now()
);

alter table devices enable row level security;
grant insert, select, update, delete on table public.devices to service_role;
