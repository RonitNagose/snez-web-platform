import { supabase } from '@/lib/supabase';

export type NotificationCategory = 'general' | 'event' | 'academic' | 'urgent';
export type NotificationStatus = 'draft' | 'sent' | 'archived';

export type NotificationRecord = {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  created_by: string;
  status: NotificationStatus;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  recipient_count?: number;
};

export type StudentNotification = NotificationRecord & {
  assignment_id: string;
  is_read: boolean;
  read_at: string | null;
};

const notificationColumns =
  'id,title,message,category,created_by,status,created_at,updated_at,sent_at';

export async function fetchStudentNotifications(userId: string): Promise<StudentNotification[]> {
  const { data: assignments, error } = await supabase
    .from('user_notifications')
    .select('id,notification_id,is_read,read_at,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  if (!assignments?.length) return [];

  const { data: notifications, error: notificationError } = await supabase
    .from('notifications')
    .select(notificationColumns)
    .eq('status', 'sent')
    .in(
      'id',
      assignments.map((row) => row.notification_id),
    )
    .returns<NotificationRecord[]>();
  if (notificationError) throw new Error(notificationError.message);

  const byId = new Map((notifications ?? []).map((row) => [row.id, row]));
  return assignments.flatMap((assignment) => {
    const notification = byId.get(assignment.notification_id);
    return notification
      ? [
          {
            ...notification,
            assignment_id: assignment.id,
            is_read: assignment.is_read,
            read_at: assignment.read_at,
          },
        ]
      : [];
  });
}

export async function markNotificationRead(assignmentId: string, userId: string) {
  const { error } = await supabase
    .from('user_notifications')
    .update({ is_read: true })
    .eq('id', assignmentId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string, assignmentIds: string[]) {
  if (assignmentIds.length === 0) return;
  const { error } = await supabase
    .from('user_notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
    .in('id', assignmentIds);
  if (error) throw new Error(error.message);
}

export async function fetchUnreadNotificationCount(userId: string) {
  const { count, error } = await supabase
    .from('user_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}
