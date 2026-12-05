import { supabase } from '@/lib/supabase';

export type EventCategory =
  | 'Technical'
  | 'Cultural'
  | 'Sports'
  | 'Music'
  | 'Workshops'
  | 'Other';

export type CampusEvent = {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  venue: string;
  image: string | null;
  description: string;
  featured: boolean;
};

export type SupabaseEvent = {
  id: string;
  title: string;
  category: string;
  venue: string | null;
  starts_at: string;
  image_url: string | null;
  description: string | null;
  is_featured: boolean;
};

export type SupabaseEventDetails = SupabaseEvent & {
  ends_at: string | null;
  registration_deadline: string | null;
  capacity: number | null;
  club_name: string | null;
  redirect_url: string | null;
};

export type EventDetails = CampusEvent &
  Pick<
    SupabaseEventDetails,
    'starts_at' | 'ends_at' | 'registration_deadline' | 'capacity' | 'club_name' | 'redirect_url'
  >;

export const antragini2026Description =
  'One of Nagpur’s most loved annual celebrations, Antragini brings our campus to life every year. The 2026 edition is getting closer, and we’re counting down to the celebration we wait all year for. Stay tuned—the best is just around the corner.';

export function isAntragini2026(title: string) {
  const normalizedTitle = title.trim().toLowerCase().replace(/\s+/g, ' ');
  return /^ant(?:a)?ragini 2026$/.test(normalizedTitle);
}

export const eventCategories: EventCategory[] = [
  'Technical',
  'Cultural',
  'Sports',
  'Music',
  'Workshops',
  'Other',
];

export function mapSupabaseEvent(row: SupabaseEvent): CampusEvent {
  const startsAt = new Date(row.starts_at);
  const category =
    eventCategories.find((value) => value.toLowerCase() === row.category.toLowerCase()) ?? 'Other';

  return {
    id: row.id,
    title: isAntragini2026(row.title) ? 'Antragini 2026' : row.title,
    category,
    date: startsAt.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    time: startsAt.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }),
    venue: row.venue?.trim() || 'Venue to be announced',
    image: row.image_url,
    description: row.description?.trim() || 'More event details will be available soon.',
    featured: row.is_featured,
  };
}

export async function fetchPublishedEvents(): Promise<CampusEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select('id, title, category, venue, starts_at, image_url, description, is_featured')
    .eq('status', 'published')
    .order('starts_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapSupabaseEvent(row as SupabaseEvent));
}

export async function fetchPublishedEventById(id: string): Promise<EventDetails | null> {
  const { data, error } = await supabase
    .from('events')
    .select(
      'id, title, category, venue, starts_at, ends_at, registration_deadline, capacity, image_url, description, is_featured, club_name, redirect_url',
    )
    .eq('id', id)
    .eq('status', 'published')
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as SupabaseEventDetails;
  return {
    ...mapSupabaseEvent(row),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    registration_deadline: row.registration_deadline,
    capacity: row.capacity,
    club_name: row.club_name,
    redirect_url: row.redirect_url,
  };
}
