import { useCallback, useEffect, useState } from 'react';

import {
  fetchAssignedOwnerCanteen,
  type CampusCanteen,
  type CanteenOwnerRecord,
} from '@/data/food';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

export type CanteenOwnerCheckState = {
  isOwner: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  owner: CanteenOwnerRecord | null;
  canteen: CampusCanteen | null;
  error: string | null;
  retry: () => void;
};

export function useCanteenOwnerCheck(): CanteenOwnerCheckState {
  const { session, isReady } = useAuth();
  const userId = session?.user.id ?? null;
  const [isLoading, setIsLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [owner, setOwner] = useState<CanteenOwnerRecord | null>(null);
  const [canteen, setCanteen] = useState<CampusCanteen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);

  useEffect(() => {
    if (!isReady) return;
    let active = true;

    if (!userId) {
      setIsOwner(false);
      setOwner(null);
      setCanteen(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    void (async () => {
      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle<{ role: string | null }>();

        if (!active) return;
        if (profileError) throw new Error(profileError.message);

        if (profile?.role !== 'canteen_owner') {
          setIsOwner(false);
          setOwner(null);
          setCanteen(null);
          return;
        }

        const assigned = await fetchAssignedOwnerCanteen(userId);
        if (!active) return;

        setIsOwner(true);
        setOwner(assigned.owner);
        setCanteen(assigned.canteen);
      } catch (err) {
        if (!active) return;
        setIsOwner(false);
        setOwner(null);
        setCanteen(null);
        setError(getFriendlyErrorMessage(err, 'loading', 'Could not verify canteen owner access'));
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isReady, userId, retryCount]);

  return {
    isOwner,
    isLoading,
    isAuthenticated: userId !== null,
    owner,
    canteen,
    error,
    retry,
  };
}
