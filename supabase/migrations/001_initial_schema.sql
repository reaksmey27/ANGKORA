-- BE Cambodia Telegram Mini App — Supabase PostgreSQL Schema
-- Tables: profiles, user_settings, user_activity, inquiries, notifications, support_tickets
-- Note: No payment, KHQR, ABA PayWay, or banking columns/tables by design.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Member Profiles (linked to Telegram user ID and/or Supabase Auth user ID)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  telegram_id BIGINT UNIQUE,
  username TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Phnom Penh',
  hair_profile TEXT NOT NULL DEFAULT 'Normal to Dry Scalp',
  member_tier TEXT NOT NULL DEFAULT 'Kénz Member',
  telegram_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Settings
CREATE TABLE IF NOT EXISTS public.user_settings (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'telegram' CHECK (theme IN ('light', 'dark', 'telegram')),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'km')),
  routine_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  campaign_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  haptic_feedback BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Daily Hair Care Routine Steps
CREATE TABLE IF NOT EXISTS public.routine_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  ritual_step TEXT NOT NULL,
  completed_today BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, product_id)
);

-- 4. Product & Order Inquiries (No payment/banking integration)
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reference_code TEXT NOT NULL UNIQUE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 20),
  delivery_district TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending Review'
    CHECK (status IN ('Pending Review', 'Confirmed', 'Completed', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. User Activity Feed
CREATE TABLE IF NOT EXISTS public.user_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('routine', 'inquiry', 'profile', 'support', 'system')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('campaign', 'routine', 'inquiry', 'account')),
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Help & Support Tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast per-user timeline queries
CREATE INDEX IF NOT EXISTS idx_user_activity_profile_created
  ON public.user_activity (profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_profile_read
  ON public.notifications (profile_id, read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_profile_created
  ON public.inquiries (profile_id, created_at DESC);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routine_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Authenticated user can only access rows linked to their own profile
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = auth_user_id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = auth_user_id);

CREATE POLICY "Users manage own settings"
  ON public.user_settings FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users manage own routine"
  ON public.routine_steps FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users manage own inquiries"
  ON public.inquiries FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users view own activity"
  ON public.user_activity FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users manage own notifications"
  ON public.notifications FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));

CREATE POLICY "Users manage own support tickets"
  ON public.support_tickets FOR ALL
  USING (profile_id IN (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid()));
