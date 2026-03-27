-- Enable extensions
create extension if not exists "uuid-ossp";

-- Profiles
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  user_id text not null unique,
  avatar_url text,
  elo_rating integer not null default 1200,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "Users are viewable by everyone"
on public.users for select
using (true);

create policy "User can update own profile"
on public.users for update
using (auth.uid() = id);

create policy "User can create own profile"
on public.users for insert
with check (auth.uid() = id);

-- Friend requests
create table if not exists public.friends (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users(id) on delete cascade,
  receiver_id uuid not null references public.users(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique (sender_id, receiver_id)
);

alter table public.friends enable row level security;

create policy "Friend rows visible to participants"
on public.friends for select
using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users can send requests"
on public.friends for insert
with check (auth.uid() = sender_id);

create policy "Receiver can respond"
on public.friends for update
using (auth.uid() = receiver_id);

create policy "Sender can cancel pending"
on public.friends for delete
using (auth.uid() = sender_id and status = 'pending');

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "Users can read own notifications"
on public.notifications for select
using (auth.uid() = user_id);

-- Games
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  player_white uuid references public.users(id),
  player_black uuid references public.users(id),
  game_state text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'active', 'completed', 'draw')),
  winner uuid references public.users(id),
  last_move_at timestamptz,
  suspicion_score integer not null default 0,
  mode text not null default 'blitz' check (mode in ('blitz', 'rapid', 'classical')),
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

create policy "Games are public for reading"
on public.games for select
using (true);

create policy "Players can create games"
on public.games for insert
with check (auth.uid() = player_white or auth.uid() = player_black);

create policy "Only participating player can update game"
on public.games for update
using (auth.uid() = player_white or auth.uid() = player_black);

-- Tournaments
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('knockout', 'round_robin', 'swiss')),
  time_mode text not null default 'blitz' check (time_mode in ('blitz', 'rapid', 'classical')),
  starts_at timestamptz not null default now(),
  created_by uuid not null references public.users(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.tournaments enable row level security;

create policy "Tournament read access"
on public.tournaments for select
using (true);

create policy "Users create tournaments"
on public.tournaments for insert
with check (auth.uid() = created_by);

create policy "Creator can update tournament"
on public.tournaments for update
using (auth.uid() = created_by);

-- Tournament invites
create table if not exists public.tournament_invites (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  receiver_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (tournament_id, receiver_id)
);

alter table public.tournament_invites enable row level security;

create policy "Invites visible to participants"
on public.tournament_invites for select
using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users can send tournament invites"
on public.tournament_invites for insert
with check (auth.uid() = sender_id);

create policy "Receiver can respond to invite"
on public.tournament_invites for update
using (auth.uid() = receiver_id);

create policy "Sender can cancel tournament invite"
on public.tournament_invites for update
using (auth.uid() = sender_id);

create table if not exists public.tournament_players (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  points numeric not null default 0,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

alter table public.tournament_players enable row level security;

create policy "Players list read"
on public.tournament_players for select
using (true);

create policy "Players can join tournament"
on public.tournament_players for insert
with check (auth.uid() = user_id);

-- Tournament rounds (basic pairing support)
create table if not exists public.tournament_rounds (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_no int not null,
  white_player uuid references public.users(id),
  black_player uuid references public.users(id),
  game_id uuid references public.games(id),
  result text check (result in ('white', 'black', 'draw')),
  created_at timestamptz not null default now()
);

alter table public.tournament_rounds enable row level security;

create policy "Rounds are readable"
on public.tournament_rounds for select
using (true);

-- Presence support table (online/offline)
create table if not exists public.presence (
  user_id uuid primary key references public.users(id) on delete cascade,
  is_online boolean not null default false,
  last_seen timestamptz not null default now()
);

alter table public.presence enable row level security;

create policy "Presence read access"
on public.presence for select
using (true);

create policy "User updates own presence"
on public.presence for insert
with check (auth.uid() = user_id);

create policy "User updates own presence row"
on public.presence for update
using (auth.uid() = user_id);

-- Realtime publication
alter publication supabase_realtime add table
  public.friends,
  public.games,
  public.notifications,
  public.presence,
  public.tournaments,
  public.tournament_players,
  public.tournament_invites;
