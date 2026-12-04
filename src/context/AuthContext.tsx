import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/config';
import { ensureUserInitialized, updateUserProfileDoc } from '../firebase/firestoreService';
import type { UserProfile } from '../types';
import { normalizePhoneNumber } from '../utils/phone';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  isFirebaseConfigured: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    seedSampleData?: boolean,
    phoneNumber?: string
  ) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateDisplayName: (newName: string) => Promise<void>;
  updateProfileDetails: (details: { displayName: string; phoneNumber?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for assistance.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completion.';
    case 'auth/operation-not-allowed':
      return 'This authentication provider is not enabled in Firebase Console.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);

  // Prevents a race where onAuthStateChanged fires before register() sets displayName, phone & seed preference
  const pendingRegistrationRef = useRef<{
    displayName: string;
    phoneNumber?: string;
    seedSampleData: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const pending = pendingRegistrationRef.current;
        pendingRegistrationRef.current = null;

        const fallbackName =
          pending?.displayName ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'User';

        const profile = await ensureUserInitialized(firebaseUser.uid, {
          displayName: fallbackName,
          email: firebaseUser.email || '',
          phoneNumber: pending?.phoneNumber,
          seedSampleData: pending?.seedSampleData ?? false,
        });

        setUser(firebaseUser);
        setUserProfile(profile);
      } catch (err) {
        console.error('Failed to initialize user profile:', err);
        setUser(firebaseUser);
        setUserProfile({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          email: firebaseUser.email || '',
          currency: 'INR',
          createdAt: new Date().toISOString(),
        });
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    seedSampleData: boolean = false,
    phoneNumber?: string
  ) => {
    if (!auth) throw new Error('Firebase is not configured.');
    const trimmedName = name.trim();
    const normalizedPhone = phoneNumber ? normalizePhoneNumber(phoneNumber) : undefined;
    pendingRegistrationRef.current = {
      displayName: trimmedName,
      phoneNumber: normalizedPhone || undefined,
      seedSampleData,
    };

    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (trimmedName) {
        await updateProfile(credential.user, { displayName: trimmedName });
      }
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: trimmedName || prev.displayName,
              ...(normalizedPhone ? { phoneNumber: normalizedPhone } : {}),
            }
          : {
              uid: credential.user.uid,
              displayName: trimmedName || email.split('@')[0],
              email: credential.user.email || email,
              ...(normalizedPhone ? { phoneNumber: normalizedPhone } : {}),
              currency: 'INR',
              createdAt: new Date().toISOString(),
            }
      );
    } catch (err) {
      pendingRegistrationRef.current = null;
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase is not configured.');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const updateDisplayName = async (newName: string) => {
    if (!auth || !auth.currentUser) throw new Error('No user signed in.');
    const trimmed = newName.trim();
    if (!trimmed) throw new Error('Display name cannot be empty.');
    await updateProfile(auth.currentUser, { displayName: trimmed });
    await updateUserProfileDoc(auth.currentUser.uid, { displayName: trimmed });
    setUserProfile((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
  };

  const updateProfileDetails = async (details: { displayName: string; phoneNumber?: string }) => {
    if (!auth || !auth.currentUser) throw new Error('No user signed in.');
    const trimmed = details.displayName.trim();
    if (!trimmed) throw new Error('Display name cannot be empty.');
    const normalizedPhone = details.phoneNumber ? normalizePhoneNumber(details.phoneNumber) : '';
    await updateProfile(auth.currentUser, { displayName: trimmed });
    await updateUserProfileDoc(auth.currentUser.uid, {
      displayName: trimmed,
      phoneNumber: normalizedPhone,
    });
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            displayName: trimmed,
            phoneNumber: normalizedPhone || undefined,
          }
        : prev
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        authLoading,
        isFirebaseConfigured,
        login,
        register,
        loginWithGoogle,
        logout,
        resetPassword,
        updateDisplayName,
        updateProfileDetails,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
