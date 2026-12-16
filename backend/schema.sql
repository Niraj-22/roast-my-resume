create table if not exists roasts (
    id uuid primary key default gen_random_uuid(),
    level text not null check (level in ('mild', 'spicy', 'brutal')),
    score int not null check (score between 0 and 100),
    headline text not null,
    is_public boolean not null default false,
    created_at timestamptz not null default now()
);

-- Rate-limit counters. Visitor keys are salted hashes, never raw IP addresses.
create table if not exists usage (
    key text not null,
    window_start timestamptz not null,
    count int not null,
    primary key (key, window_start)
);
