import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { User, LoginRequest, RegisterRequest } from 'shared';
import { client } from '../utils/client.js';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
  resetPassword: (token: string, newPassword: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client<{ data: { user: User } }>('/api/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (data: LoginRequest) => {
    const res = await client<{ data: { user: User } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setUser(res.data.user);
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    const res = await client<{ data: { user: User } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async () => {
    await client('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    const res = await client<{ data: { message: string } }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.data.message;
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    const res = await client<{ data: { message: string } }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
    return res.data.message;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, forgotPassword, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export { AuthContext };
export type { AuthContextValue };
