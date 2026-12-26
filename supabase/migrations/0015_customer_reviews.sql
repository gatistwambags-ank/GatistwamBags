-- Run once in the Supabase SQL editor after 0014_require_auth_checkout.sql
--
-- Adds verified customer reviews with strict DB-enforced eligibility, ownership,
-- one-review-per-customer-per-product, and mandatory pending moderation.
--
-- Privacy guarantees:
--   - `user_id` is revoked from SELECT for BOTH `anon` and `authenticated`, so
--     neither guests nor other logged-in customers can read reviewer user IDs
--     via PostgREST (even with `?select=*`).
--   - `public.reviews` stores NO email or phone numbers.
--   - Existing admin moderation policies (0006_admin_content.sql) keep working.

alter table public.reviews
  add column if not exists user_id uuid null references auth.users (id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists set_reviews_updated_at on public.reviews;
create trigger set_reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- One review per customer per product (admin-added reviews with null user_id stay unrestricted).
create unique index if not exists idx_reviews_unique_user_product
  on public.reviews (user_id, product_id)
  where user_id is not null;

-- Index for fast delivered-order eligibility checks.
create index if not exists idx_order_items_product_id
  on public.order_items (product_id);

-- Enforce privacy: revoke broad SELECT and re-grant ONLY non-identifying columns.
-- Admin insert/update/delete grants and RLS policies from 0006 stay intact.
revoke select on public.reviews from anon, authenticated;
grant select (id, product_id, author, rating, title, body, verified, status, created_at, updated_at)
  on public.reviews to anon, authenticated;

-- Allow signed-in customers to read their own reviews (pending/approved/hidden).
drop policy if exists "Customers can read own reviews" on public.reviews;
create policy "Customers can read own reviews"
  on public.reviews
  for select
  to authenticated
  using (user_id = auth.uid());

-- Returns whether the signed-in customer has a delivered order for p_product_id
-- plus their existing review (if any), never exposing user_id/email/phone.
create or replace function public.get_customer_review_state(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_can_review boolean := false;
  v_review jsonb := null;
begin
  if v_uid is null then
    return jsonb_build_object('can_review', false, 'review', null);
  end if;

  select exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.user_id = v_uid
      and o.status = 'delivered'
      and oi.product_id = p_product_id
  ) into v_can_review;

  select jsonb_build_object(
    'id', r.id,
    'product_id', r.product_id,
    'author', r.author,
    'rating', r.rating,
    'title', coalesce(r.title, ''),
    'body', coalesce(r.body, ''),
    'status', r.status,
    'created_at', r.created_at,
    'updated_at', r.updated_at
  )
  into v_review
  from public.reviews r
  where r.user_id = v_uid
    and r.product_id = p_product_id
  limit 1;

  return jsonb_build_object(
    'can_review', v_can_review,
    'review', v_review
  );
end;
$$;

revoke all on function public.get_customer_review_state(uuid) from public, anon;
grant execute on function public.get_customer_review_state(uuid) to authenticated;

-- Lists all reviews authored by the signed-in customer (for /account).
create or replace function public.list_customer_own_reviews()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'product_id', r.product_id,
        'author', r.author,
        'rating', r.rating,
        'title', coalesce(r.title, ''),
        'body', coalesce(r.body, ''),
        'status', r.status,
        'created_at', r.created_at,
        'updated_at', r.updated_at
      )
      order by r.updated_at desc
    ),
    '[]'::jsonb
  )
  from public.reviews r
  where auth.uid() is not null
    and r.user_id = auth.uid();
$$;

revoke all on function public.list_customer_own_reviews() from public, anon;
grant execute on function public.list_customer_own_reviews() to authenticated;

-- Creates or updates the signed-in customer's single review for a product.
-- Enforces:
--   - Authenticated caller only (auth.uid() not null)
--   - Product exists and is published
--   - Caller has a DELIVERED order containing that product
--   - One review per (user_id, product_id)
--   - Status is ALWAYS forced to 'pending' on both create and edit
--   - verified is ALWAYS true (backed by delivered order)
--   - Ownership enforced via auth.uid(); cannot touch anyone else's review
create or replace function public.submit_customer_review(
  p_product_id uuid,
  p_author text,
  p_rating integer,
  p_title text default null,
  p_body text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_author text := btrim(coalesce(p_author, ''));
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := btrim(coalesce(p_body, ''));
  v_has_delivered boolean := false;
  v_existing_id uuid;
  v_saved public.reviews%rowtype;
  v_action text;
begin
  if v_uid is null then
    raise exception 'You must be signed in to submit a review.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.products
    where id = p_product_id
      and status = 'published'
  ) then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;

  select exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.user_id = v_uid
      and o.status = 'delivered'
      and oi.product_id = p_product_id
  ) into v_has_delivered;

  if not v_has_delivered then
    raise exception 'Only customers with a delivered order for this product can review it.'
      using errcode = '42501';
  end if;

  if char_length(v_author) < 1 or char_length(v_author) > 80 then
    raise exception 'Enter a display name (up to 80 characters).' using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5 stars.' using errcode = '22023';
  end if;

  if v_title is not null and char_length(v_title) > 120 then
    raise exception 'Title must be 120 characters or fewer.' using errcode = '22023';
  end if;

  if char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'Enter a short review (up to 1000 characters).' using errcode = '22023';
  end if;

  select id into v_existing_id
  from public.reviews
  where user_id = v_uid
    and product_id = p_product_id
  for update;

  if v_existing_id is null then
    insert into public.reviews (
      product_id,
      user_id,
      author,
      rating,
      title,
      body,
      verified,
      status
    )
    values (
      p_product_id,
      v_uid,
      v_author,
      p_rating::smallint,
      v_title,
      v_body,
      true,
      'pending'
    )
    returning * into v_saved;
    v_action := 'created';
  else
    -- Editing always sends the review back to pending moderation.
    update public.reviews
    set
      author = v_author,
      rating = p_rating::smallint,
      title = v_title,
      body = v_body,
      verified = true,
      status = 'pending'
    where id = v_existing_id
      and user_id = v_uid
    returning * into v_saved;
    v_action := 'updated';
  end if;

  return jsonb_build_object(
    'action', v_action,
    'review', jsonb_build_object(
      'id', v_saved.id,
      'product_id', v_saved.product_id,
      'author', v_saved.author,
      'rating', v_saved.rating,
      'title', coalesce(v_saved.title, ''),
      'body', coalesce(v_saved.body, ''),
      'status', v_saved.status,
      'created_at', v_saved.created_at,
      'updated_at', v_saved.updated_at
    )
  );
end;
$$;

revoke all on function public.submit_customer_review(uuid, text, integer, text, text) from public, anon;
grant execute on function public.submit_customer_review(uuid, text, integer, text, text) to authenticated;
