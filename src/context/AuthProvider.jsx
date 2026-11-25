import React, { useState, useCallback } from 'react';
import { AuthContext } from './authContextDef';
import {
  getSessionUser,
  setSessionUser,
  authenticateUser,
  registerUser,
  getUserChildren,
  addChildProfile,
} from '../services/db';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return getSessionUser();
    } catch {
      return null;
    }
  });

  const [userChildren, setUserChildren] = useState(() => {
    try {
      const sessionUser = getSessionUser();
      return sessionUser ? getUserChildren(sessionUser.id) : [];
    } catch {
      return [];
    }
  });

  const [activeChild, setActiveChild] = useState(() => {
    try {
      const sessionUser = getSessionUser();
      if (!sessionUser) return null;
      const kids = getUserChildren(sessionUser.id);
      return kids.length > 0 ? kids[0] : null;
    } catch {
      return null;
    }
  });

  const [loading] = useState(false);

  const loadUserChildren = useCallback((userId) => {
    const kids = getUserChildren(userId);
    setUserChildren(kids);
    if (kids.length > 0) {
      setActiveChild(kids[0]);
    } else {
      setActiveChild(null);
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const safeUser = authenticateUser(email, password);
      setUser(safeUser);
      loadUserChildren(safeUser.id);
      return safeUser;
    },
    [loadUserChildren]
  );

  const register = useCallback(
    async (formData) => {
      await new Promise((resolve) => setTimeout(resolve, 450));
      const { user: newUser, child: newChild } = registerUser(formData);
      setUser(newUser);
      setUserChildren([newChild]);
      setActiveChild(newChild);
      return newUser;
    },
    []
  );

  const logout = useCallback(() => {
    setSessionUser(null);
    setUser(null);
    setUserChildren([]);
    setActiveChild(null);
  }, []);

  const addChild = useCallback(
    (childData) => {
      if (!user) return null;
      const child = addChildProfile(user.id, childData);
      setUserChildren((prev) => [...prev, child]);
      if (!activeChild) setActiveChild(child);
      return child;
    },
    [user, activeChild]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userChildren,
        activeChild,
        setActiveChild,
        loading,
        login,
        register,
        logout,
        addChild,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
