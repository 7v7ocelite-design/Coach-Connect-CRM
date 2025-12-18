import React, { createContext, useContext, useEffect, useState } from 'react';

interface User {
  id: string;
  email: string;
  name?: string;
  isAdmin?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  hasActiveSubscription: boolean;
  subscriptionStatus: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(null);

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/me', { credentials: 'include' });
      const data = await res.json();
      
      if (data.user) {
        setUser(data.user);
        setHasActiveSubscription(data.hasActiveSubscription || false);
        setSubscriptionStatus(data.subscriptionStatus || null);
      } else {
        setUser(null);
        setHasActiveSubscription(false);
        setSubscriptionStatus(null);
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
      setUser(null);
      setHasActiveSubscription(false);
      setSubscriptionStatus(null);
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, []);

  const signIn = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    
    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    
    setUser(data.user);
    setHasActiveSubscription(data.hasActiveSubscription || false);
    setSubscriptionStatus(data.subscriptionStatus || null);
  };

  const signUp = async (email: string, password: string, name?: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password, name }),
    });
    
    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed');
    }
    
    setUser(data.user);
    setHasActiveSubscription(data.hasActiveSubscription || false);
    setSubscriptionStatus(data.subscriptionStatus || null);
  };

  const signOut = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    setUser(null);
    setHasActiveSubscription(false);
    setSubscriptionStatus(null);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      hasActiveSubscription, 
      subscriptionStatus, 
      signIn, 
      signUp, 
      signOut, 
      refreshUser 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
