import { supabase } from '@/lib/supabase';

export const feedbackCategories = [
  'feature_request',
  'improvement',
  'general_feedback',
] as const;
export type FeedbackCategory = (typeof feedbackCategories)[number];

export const feedbackStatuses = [
  'New',
  'Under Review',
  'Planned',
  'In Progress',
  'Completed',
  'Not Planned',
] as const;
export type FeedbackStatus = (typeof feedbackStatuses)[number];

export type FeedbackRecord = {
  id: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  status: FeedbackStatus;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
  vote_count: number;
  has_voted: boolean;
  is_mine: boolean;
};

export async function fetchFeedback(): Promise<FeedbackRecord[]> {
  const { data, error } = await supabase.rpc('get_feedback_board');
  if (error) throw error;
  return (data ?? []) as FeedbackRecord[];
}

export async function submitFeedback(input: {
  userId: string;
  category: FeedbackCategory;
  title: string;
  description: string;
}) {
  const { error } = await supabase.from('feedback').insert({
    user_id: input.userId,
    category: input.category,
    title: input.title.trim(),
    description: input.description.trim(),
  });
  if (error) throw error;
}

export async function setFeedbackVote(feedbackId: string, userId: string, voted: boolean) {
  if (voted) {
    const { error } = await supabase
      .from('feedback_votes')
      .delete()
      .eq('feedback_id', feedbackId)
      .eq('user_id', userId);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('feedback_votes').insert({
    feedback_id: feedbackId,
    user_id: userId,
  });
  if (error && error.code !== '23505') throw error;
}

export async function updateFeedbackAsAdmin(input: {
  id: string;
  status: FeedbackStatus;
  adminResponse: string;
}) {
  const { data, error } = await supabase
    .from('feedback')
    .update({ status: input.status, admin_response: input.adminResponse.trim() || null })
    .eq('id', input.id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This suggestion could not be updated.');
}

export async function deleteFeedbackAsAdmin(id: string) {
  const { data, error } = await supabase
    .from('feedback')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This suggestion could not be deleted.');
}
