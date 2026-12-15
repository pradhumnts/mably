-- Allow Pro as a third paid plan key
alter table public.freelancer_subscriptions
  drop constraint if exists freelancer_subscriptions_plan_key_check;

alter table public.freelancer_subscriptions
  add constraint freelancer_subscriptions_plan_key_check
  check (plan_key is null or plan_key in ('starter', 'growth', 'pro'));
