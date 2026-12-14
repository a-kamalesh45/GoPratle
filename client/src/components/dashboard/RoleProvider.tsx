'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createDemoSession,
  getCurrentSession,
  getDemoAccounts,
  getStoredToken,
  loginWithCredentials,
  registerAccount,
  setStoredToken,
} from '@/lib/api';
import type {
  DemoAccountOption,
  ProfessionalProfile,
  UserAccount,
  UserRole,
} from '@/types';

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Extract<UserRole, 'CLIENT' | 'PROFESSIONAL'>;
  city?: string;
  phone?: string;
  headline?: string;
  serviceCategories?: string[];
  skills?: string[];
  serviceLocations?: string[];
}

interface AuthContextValue {
  user: UserAccount | null;
  account: UserAccount;
  accounts: DemoAccountOption[];
  professionalProfile: ProfessionalProfile | null;
  role: UserRole;
  token: string | null;
  loading: boolean;
  switching: boolean;
  isAuthenticated: boolean;
  setRole: (role: UserRole) => Promise<void>;
  selectAccount: (userId: string) => Promise<void>;
  login: (email: string, password: string) => Promise<UserAccount>;
  register: (input: RegisterInput) => Promise<UserAccount>;
  logout: () => void;
  refreshSession: () => Promise<void>;
}

const FALLBACK_ACCOUNTS: DemoAccountOption[] = [
  { id: 'client-1', role: 'CLIENT', name: 'Aarav Patel', email: 'aarav@gather.events', city: 'Bengaluru' },
  { id: 'client-2', role: 'CLIENT', name: 'Neha Gupta', email: 'neha@gather.events', city: 'Jaipur' },
  { id: 'pro-1', role: 'PROFESSIONAL', name: 'Ananya Rao', email: 'ananya@gather.events', city: 'Bengaluru' },
  { id: 'pro-2', role: 'PROFESSIONAL', name: 'Vikram Mehta', email: 'vikram@gather.events', city: 'Jaipur' },
  { id: 'admin-1', role: 'ADMIN', name: 'Operations Admin', email: 'admin@gather.events', city: 'Bengaluru' },
];

const GUEST_ACCOUNT: UserAccount = {
  id: 'guest',
  role: 'CLIENT',
  name: 'Guest',
  email: '',
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [accounts, setAccounts] = useState<DemoAccountOption[]>(FALLBACK_ACCOUNTS);
  const [professionalProfile, setProfessionalProfile] =
    useState<ProfessionalProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);

  const applySession = useCallback(
    (session: {
      token: string;
      user: UserAccount;
      professionalProfile: ProfessionalProfile | null;
    }) => {
      setStoredToken(session.token);
      setToken(session.token);
      setUser(session.user);
      setProfessionalProfile(session.professionalProfile);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    const saved = getStoredToken();
    if (saved) {
      try {
        const session = await getCurrentSession({ token: saved });
        setToken(saved);
        setUser(session.user);
        setProfessionalProfile(session.professionalProfile);
        setLoading(false);
        return;
      } catch {
        setStoredToken(null);
      }
    }

    // Auto-initialize default demo session via real backend JWT
    try {
      const session = await createDemoSession('client-1');
      applySession(session);
    } catch {
      setToken(null);
      setUser(null);
      setProfessionalProfile(null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSession();
      getDemoAccounts()
        .then((list) => {
          if (list.length > 0) setAccounts(list);
        })
        .catch(() => {});
    }, 0);

    function handleStorage(event: StorageEvent) {
      if (event.key === 'gather_auth_token') {
        void refreshSession();
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshSession]);

  const selectAccount = useCallback(
    async (userId: string) => {
      setSwitching(true);
      try {
        const session = await createDemoSession(userId);
        applySession(session);
      } finally {
        setSwitching(false);
      }
    },
    [applySession],
  );

  const setRole = useCallback(
    async (nextRole: UserRole) => {
      const match =
        accounts.find((acc) => acc.role === nextRole) ||
        FALLBACK_ACCOUNTS.find((acc) => acc.role === nextRole);
      if (match) {
        await selectAccount(match.id);
      }
    },
    [accounts, selectAccount],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await loginWithCredentials({ email, password });
      applySession(session);
      setLoading(false);
      return session.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const session = await registerAccount(input);
      applySession(session);
      setLoading(false);
      return session.user;
    },
    [applySession],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setProfessionalProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      account: user || GUEST_ACCOUNT,
      accounts,
      professionalProfile,
      role: user?.role || 'CLIENT',
      token,
      loading,
      switching,
      isAuthenticated: Boolean(user && token),
      setRole,
      selectAccount,
      login,
      register,
      logout,
      refreshSession,
    }),
    [
      user,
      accounts,
      professionalProfile,
      token,
      loading,
      switching,
      setRole,
      selectAccount,
      login,
      register,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useRole() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useRole must be used within RoleProvider.');
  }
  return context;
}

export const useAuth = useRole;
