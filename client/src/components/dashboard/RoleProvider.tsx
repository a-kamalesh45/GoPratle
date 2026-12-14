'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserRole } from '@/types';

interface RoleContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>('ADMIN');

  useEffect(() => {
    const savedRole = window.localStorage.getItem('event-booking-demo-role');
    if (savedRole === 'ADMIN' || savedRole === 'CLIENT') {
      setRole(savedRole);
    }
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole: (nextRole: UserRole) => {
        window.localStorage.setItem('event-booking-demo-role', nextRole);
        setRole(nextRole);
      },
    }),
    [role],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within RoleProvider.');
  }
  return context;
}
