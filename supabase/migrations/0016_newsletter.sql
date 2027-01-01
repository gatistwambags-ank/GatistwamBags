-- Run once in the Supabase SQL editor after 0015_customer_reviews.sql
--
-- Double opt-in newsletter with strict RLS, DB-level rate limits, one-click
-- unsubscribe support, and campaign history (no service-role key needed).
-- Existing customers are NOT automatically subscribed.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique
    check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirm_token text unique,
  unsubscribe_token text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  confirm_sent_at timestamptz,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newsletter_subscribers_status
  on public.newsletter_subscribers (status);

drop trigger if exists set_newsletter_subscribers_updated_at on public.newsletter_subscribers;
create trigger set_newsletter_subscribers_updated_at
  before update on public.newsletter_subscribers
  for each row execute function public.set_updated_at();

alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;
grant select, delete on public.newsletter_subscribers to authenticated;

drop policy if exists "Admins can read newsletter subscribers" on public.newsletter_subscribers;
create policy "Admins can read newsletter subscribers"
  on public.newsletter_subscribers
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can delete newsletter subscribers" on public.newsletter_subscribers;
create policy "Admins can delete newsletter subscribers"
  on public.newsletter_subscribers
  for delete
  to authenticated
  using (public.is_admin());

-- Internal rate-limit log for public signup RPC (never exposed to clients).
create table if not exists public.newsletter_signup_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  rate_key text,
  created_at timestamptz not null default now()
);

create index if not exists idx_newsletter_attempts_created_at
  on public.newsletter_signup_attempts (created_at desc);
create index if not exists idx_newsletter_attempts_email_created
  on public.newsletter_signup_attempts (email, created_at desc);
create index if not exists idx_newsletter_attempts_key_created
  on public.newsletter_signup_attempts (rate_key, created_at desc);

alter table public.newsletter_signup_attempts enable row level security;
revoke all on public.newsletter_signup_attempts from anon, authenticated;

-- Sent newsletter campaigns (prevents double sends & records delivery status).
create table if not exists public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 160),
  heading text not null check (char_length(heading) between 1 and 160),
  message text not null check (char_length(message) between 1 and 4000),
  image_url text,
  button_text text check (button_text is null or char_length(button_text) <= 40),
  button_url text,
  status text not null default 'sending'
    check (status in ('sending', 'sent', 'partial', 'failed')),
  recipient_count integer not null default 0 check (recipient_count >= 0),
  sent_count integer not null default 0 check (sent_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  error_summary text check (error_summary is null or char_length(error_summary) <= 500),
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists idx_newsletter_campaigns_created_at
  on public.newsletter_campaigns (created_at desc);

alter table public.newsletter_campaigns enable row level security;
revoke all on public.newsletter_campaigns from anon, authenticated;
grant select, insert, update on public.newsletter_campaigns to authenticated;

drop policy if exists "Admins can read newsletter campaigns" on public.newsletter_campaigns;
create policy "Admins can read newsletter campaigns"
  on public.newsletter_campaigns
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can insert newsletter campaigns" on public.newsletter_campaigns;
create policy "Admins can insert newsletter campaigns"
  on public.newsletter_campaigns
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update newsletter campaigns" on public.newsletter_campaigns;
create policy "Admins can update newsletter campaigns"
  on public.newsletter_campaigns
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Public double-opt-in signup RPC with DB-level rate limits.
-- Returns should_send=false for already-confirmed emails or cooldown hits so
-- the public UI always shows the exact same neutral message (no enumeration).
create or replace function public.request_newsletter_signup(
  p_email text,
  p_rate_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_rate_key text := nullif(left(btrim(coalesce(p_rate_key, '')), 120), '');
  v_existing public.newsletter_subscribers%rowtype;
  v_token text;
  v_global_10m integer;
  v_key_1h integer;
  v_email_1h integer;
begin
  if char_length(v_email) < 5 or char_length(v_email) > 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('newsletter_signup_rate_limit'));

  -- Opportunistic cleanup of old rate-limit rows (> 2 days)
  delete from public.newsletter_signup_attempts
  where created_at < now() - interval '2 days';

  select count(*) into v_global_10m
  from public.newsletter_signup_attempts
  where created_at > now() - interval '10 minutes';

  if v_global_10m >= 60 then
    raise exception 'Too many signup requests right now. Please try again later.'
      using errcode = 'P0001';
  end if;

  if v_rate_key is not null then
    select count(*) into v_key_1h
    from public.newsletter_signup_attempts
    where created_at > now() - interval '1 hour'
      and rate_key = v_rate_key;

    if v_key_1h >= 5 then
      raise exception 'Too many signup requests from your connection. Please try again later.'
        using errcode = 'P0001';
    end if;
  end if;

  select count(*) into v_email_1h
  from public.newsletter_signup_attempts
  where created_at > now() - interval '1 hour'
    and email = v_email;

  insert into public.newsletter_signup_attempts (email, rate_key)
  values (v_email, v_rate_key);

  if v_email_1h >= 3 then
    return jsonb_build_object('ok', true, 'should_send', false);
  end if;

  select * into v_existing
  from public.newsletter_subscribers
  where email = v_email
  for update;

  if found then
    -- Already confirmed: silently succeed without leaking subscription state.
    if v_existing.status = 'confirmed' then
      return jsonb_build_object('ok', true, 'should_send', false);
    end if;

    -- Respect 5-minute cooldown between confirmation emails for same address.
    if v_existing.confirm_sent_at is not null
       and v_existing.confirm_sent_at > now() - interval '5 minutes' then
      return jsonb_build_object('ok', true, 'should_send', false);
    end if;

    v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

    update public.newsletter_subscribers
    set
      status = 'pending',
      confirm_token = v_token,
      confirm_sent_at = now(),
      unsubscribed_at = null
    where id = v_existing.id;

    return jsonb_build_object(
      'ok', true,
      'should_send', true,
      'confirm_token', v_token,
      'unsubscribe_token', v_existing.unsubscribe_token
    );
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.newsletter_subscribers (
    email,
    status,
    confirm_token,
    confirm_sent_at
  )
  values (
    v_email,
    'pending',
    v_token,
    now()
  )
  returning * into v_existing;

  return jsonb_build_object(
    'ok', true,
    'should_send', true,
    'confirm_token', v_token,
    'unsubscribe_token', v_existing.unsubscribe_token
  );
end;
$$;

revoke all on function public.request_newsletter_signup(text, text) from public;
grant execute on function public.request_newsletter_signup(text, text) to anon, authenticated;

-- Confirms a pending subscription (called ONLY from POST button click, never GET).
create or replace function public.confirm_newsletter_subscription(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_row public.newsletter_subscribers%rowtype;
begin
  if char_length(v_token) < 32 then
    return jsonb_build_object('ok', false);
  end if;

  update public.newsletter_subscribers
  set
    status = 'confirmed',
    confirmed_at = now(),
    confirm_token = null,
    unsubscribed_at = null
  where confirm_token = v_token
    and status = 'pending'
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.confirm_newsletter_subscription(text) from public;
grant execute on function public.confirm_newsletter_subscription(text) to anon, authenticated;

-- Unsubscribes a subscriber (idempotent; callable by POST page or RFC 8058 one-click).
create or replace function public.unsubscribe_newsletter(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_row public.newsletter_subscribers%rowtype;
begin
  if char_length(v_token) < 32 then
    return jsonb_build_object('ok', false);
  end if;

  update public.newsletter_subscribers
  set
    status = 'unsubscribed',
    unsubscribed_at = coalesce(unsubscribed_at, now()),
    confirm_token = null
  where unsubscribe_token = v_token
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.unsubscribe_newsletter(text) from public;
grant execute on function public.unsubscribe_newsletter(text) to anon, authenticated;

-- Admin overview: subscriber counts + recent campaigns.
create or replace function public.admin_get_newsletter_overview()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_confirmed integer;
  v_pending integer;
  v_unsubscribed integer;
  v_campaigns jsonb;
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  select count(*) into v_confirmed from public.newsletter_subscribers where status = 'confirmed';
  select count(*) into v_pending from public.newsletter_subscribers where status = 'pending';
  select count(*) into v_unsubscribed from public.newsletter_subscribers where status = 'unsubscribed';

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'subject', c.subject,
        'status', c.status,
        'recipient_count', c.recipient_count,
        'sent_count', c.sent_count,
        'failed_count', c.failed_count,
        'error_summary', c.error_summary,
        'created_at', c.created_at,
        'sent_at', c.sent_at
      )
      order by c.created_at desc
    ),
    '[]'::jsonb
  )
  into v_campaigns
  from (
    select * from public.newsletter_campaigns
    order by created_at desc
    limit 20
  ) c;

  return jsonb_build_object(
    'confirmed_count', v_confirmed,
    'pending_count', v_pending,
    'unsubscribed_count', v_unsubscribed,
    'campaigns', v_campaigns
  );
end;
$$;

revoke all on function public.admin_get_newsletter_overview() from public, anon;
grant execute on function public.admin_get_newsletter_overview() to authenticated;

-- Admin recipient fetch: strictly CONFIRMED subscribers only (never pending/unsubscribed).
create or replace function public.admin_get_confirmed_newsletter_recipients()
returns table (
  id uuid,
  email text,
  unsubscribe_token text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  select s.id, s.email, s.unsubscribe_token
  from public.newsletter_subscribers s
  where s.status = 'confirmed'
  order by s.created_at asc;
end;
$$;

revoke all on function public.admin_get_confirmed_newsletter_recipients() from public, anon;
grant execute on function public.admin_get_confirmed_newsletter_recipients() to authenticated;
