import React, { useState, useCallback } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, googleProvider, db as firestoreDb } from '../services/firebase';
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

  const loginWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    const userRef = doc(firestoreDb, 'users', fbUser.uid);
    const userSnap = await getDoc(userRef);

    let safeUser;
    if (userSnap.exists()) {
      safeUser = userSnap.data();
    } else {
      safeUser = {
        id: fbUser.uid,
        name: fbUser.displayName || 'Pengguna Google',
        email: fbUser.email,
        role: 'parent',
        avatarColor: 'from-blue-400 to-indigo-500',
        createdAt: new Date().toISOString(),
      };
      await setDoc(userRef, safeUser);
    }

    setSessionUser(safeUser);
    setUser(safeUser);

    const kidsQuery = query(collection(firestoreDb, 'children'), where('userId', '==', fbUser.uid));
    const kidsSnap = await getDocs(kidsQuery);
    const kids = kidsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    setUserChildren(kids);
    setActiveChild(kids.length > 0 ? kids[0] : null);

    return safeUser;
  }, []);

  const logout = useCallback(() => {
    signOut(auth).catch(() => {});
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
        loginWithGoogle,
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
