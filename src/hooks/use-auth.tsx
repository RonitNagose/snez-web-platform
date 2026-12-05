import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import type { Session } from '@supabase/supabase-js';

import { ensureStudentProfile } from '@/data/profiles';
import { supabase } from '@/lib/supabase';

type AuthContextValue = {
  session: Session | null;
  isReady: boolean;
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(false);
  const sessionRef = useRef<Session | null>(null);

  const applySession = useCallback((next: Session | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) throw new Error(error.message);
        applySession(data.session);
      } catch (error) {
        console.error('Could not restore auth session:', error);
        if (active) applySession(null);
      } finally {
        if (active) setIsReady(true);
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'INITIAL_SESSION') return;
      applySession(nextSession);
      if (event === 'SIGNED_IN' && nextSession?.user) {
        const metadata = nextSession.user.user_metadata ?? {};
        const fullName = typeof metadata.full_name === 'string' ? metadata.full_name : '';
        const username = typeof metadata.username === 'string' ? metadata.username : '';
        if (fullName && username) {
          void ensureStudentProfile({
            userId: nextSession.user.id,
            fullName,
            username,
          }).catch((err) => {
            console.error('Could not ensure student profile:', err);
          });
        }
      }
    });

    void bootstrap();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applySession]);

  const value = useMemo(
    () => ({
      session,
      isReady,
      isAuthenticated: session !== null,
      signOut,
    }),
    [isReady, session, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return value;
}
