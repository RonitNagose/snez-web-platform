import { supabase } from '@/lib/supabase';

export type ProfileRecord = {
  id: string;
  full_name: string | null;
  username: string | null;
  role: string | null;
};

export async function usernameIsTaken(username: string) {
  const normalized = username.trim().toLowerCase();
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .ilike('username', normalized)
    .maybeSingle();

  if (error) {
    return { taken: false, couldNotCheck: true as const };
  }

  return { taken: Boolean(data), couldNotCheck: false as const };
}

export async function ensureStudentProfile(input: {
  userId: string;
  fullName: string;
  username: string;
}) {
  const username = input.username.trim().toLowerCase();
  const fullName = input.fullName.trim();

  const { data: existing, error: existingError } = await supabase
    .from('profiles')
    .select('id,role')
    .eq('id', input.userId)
    .maybeSingle();

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (existing) {
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName,
        username,
      })
      .eq('id', input.userId);

    if (error) {
      throw new Error(mapProfileError(error.message));
    }
    return;
  }

  const { error } = await supabase.from('profiles').insert({
    id: input.userId,
    full_name: fullName,
    username,
    role: 'student',
  });

  if (error) {
    throw new Error(mapProfileError(error.message));
  }
}

function mapProfileError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes('username') && (lower.includes('unique') || lower.includes('duplicate'))) {
    return 'That username is already taken. Choose another one.';
  }
  return message;
}
