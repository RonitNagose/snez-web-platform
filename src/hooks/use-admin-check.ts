import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';

import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

type AdminRoleState = {
  userId: string | null;
  role: string | null;
  status: 'loading' | 'unauthenticated' | 'allowed' | 'denied' | 'error';
  error: string | null;
};

type AdminCheckResult = {
  isAdmin: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  retry: () => void;
};

const initialState: AdminRoleState = {
  userId: null,
  role: null,
  status: 'loading',
  error: null,
};

const AdminRoleContext = createContext<(AdminRoleState & { retry: () => void }) | null>(null);

export function AdminRoleProvider({ children }: PropsWithChildren) {
  const { session, isReady } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<AdminRoleState>(initialState);
  const [retryCount, setRetryCount] = useState(0);

  const retry = useCallback(() => setRetryCount((c) => c + 1), []);

  useEffect(() => {
    if (!isReady) return;
    let active = true;

    if (!userId) {
      setState({
        userId: null,
        role: null,
        status: 'unauthenticated',
        error: null,
      });
      return;
    }

    setState({ userId, role: null, status: 'loading', error: null });

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle();

        if (!active) return;
        if (error) throw new Error(error.message);

        setState({
          userId,
          role: data?.role ?? null,
          status: data?.role === 'admin' ? 'allowed' : 'denied',
          error: null,
        });
      } catch (error) {
        if (!active) return;
        setState({
          userId,
          role: null,
          status: 'error',
          error: getFriendlyErrorMessage(error, 'loading', 'Could not verify the current user role'),
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [isReady, userId, retryCount]);

  return createElement(
    AdminRoleContext.Provider,
    { value: { ...state, retry } },
    children,
  );
}

export function useAdminCheck(): AdminCheckResult {
  const state = useContext(AdminRoleContext);
  if (!state) {
    throw new Error('useAdminCheck must be used within AdminRoleProvider.');
  }

  return {
    isAdmin: state.status === 'allowed',
    isLoading: state.status === 'loading',
    isAuthenticated: state.userId !== null,
    error: state.error,
    retry: state.retry,
  };
}
