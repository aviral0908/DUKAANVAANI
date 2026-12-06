import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import { getAppBaseUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getSavedLanguage,
  hasChosenInitialLanguage,
  setAppLanguage,
} from '../i18n';

export type ShopRole = 'owner' | 'manager' | 'cashier';

export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'unverified_email'
  | 'needs_onboarding'
  | 'authenticated';

export interface UserProfile {
  id: string;
  preferred_language: string;
  auto_detect_voice: boolean;
  tts_enabled: boolean;
  voice_language_override: string | null;
  full_name: string | null;
  phone: string | null;
}

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  business_type: string;
  low_stock_threshold: number;
  created_at: string;
}

export interface OnboardingInput {
  shopName: string;
  businessType: string;
  language: string;
  lowStockThreshold: number;
}

export interface AuthActionResult {
  error: AuthError | Error | null;
  needsEmailVerification?: boolean;
}

export interface AuthContextValue {
  authStatus: AuthStatus;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  shop: Shop | null;
  shopRole: ShopRole | null;
  isPasswordRecovery: boolean;
  supabaseReady: boolean;
  refreshAuthState: () => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string,
    captchaToken?: string
  ) => Promise<AuthActionResult>;
  signUpWithEmail: (
    email: string,
    password: string,
    captchaToken?: string
  ) => Promise<AuthActionResult>;
  signInWithPhoneOtp: (phone: string, captchaToken?: string) => Promise<AuthActionResult>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  resendVerificationEmail: (email: string) => Promise<AuthActionResult>;
  sendPasswordResetEmail: (email: string, captchaToken?: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  updateEmail: (newEmail: string) => Promise<AuthActionResult>;
  updatePhone: (newPhone: string) => Promise<AuthActionResult>;
  completeOnboarding: (input: OnboardingInput) => Promise<AuthActionResult>;
  updateShopDetails: (input: {
    name: string;
    business_type: string;
    low_stock_threshold: number;
  }) => Promise<AuthActionResult>;
  updateLanguagePreferences: (input: {
    preferred_language?: string;
    auto_detect_voice?: boolean;
    tts_enabled?: boolean;
    voice_language_override?: string | null;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  signOutAllDevices: () => Promise<void>;
  deleteAccount: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function isUserEmailVerified(user: User | null): boolean {
  if (!user) return false;
  // Phone-only users have no email requirement; OAuth users come verified;
  // Email/password users require email_confirmed_at (or confirmed_at).
  if (!user.email) return Boolean(user.phone);
  return Boolean(user.email_confirmed_at || (user as { confirmed_at?: string }).confirmed_at);
}

export function deriveAuthStatus(params: {
  initializing: boolean;
  user: User | null;
  shop: Shop | null;
}): AuthStatus {
  if (params.initializing) return 'loading';
  if (!params.user) return 'unauthenticated';
  if (!isUserEmailVerified(params.user)) return 'unverified_email';
  if (!params.shop) return 'needs_onboarding';
  return 'authenticated';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initializing, setInitializing] = useState<boolean>(true);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [shopRole, setShopRole] = useState<ShopRole | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);

  const supabaseReady = isSupabaseConfigured();

  const loadUserWorkspace = useCallback(async (activeUser: User | null) => {
    if (!activeUser || !supabase) {
      setProfile(null);
      setShop(null);
      setShopRole(null);
      return;
    }

    // Fetch user profile
    const { data: profileData } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', activeUser.id)
      .maybeSingle();

    if (profileData) {
      const loadedProfile = profileData as UserProfile;
      setProfile(loadedProfile);
      // Sync saved profile language if user hasn't explicitly picked one on this device yet
      if (loadedProfile.preferred_language && !hasChosenInitialLanguage()) {
        await setAppLanguage(loadedProfile.preferred_language, { markPicked: false });
      }
    } else {
      // Create profile row automatically if verified user doesn't have one yet
      const currentLang = getSavedLanguage();
      const { data: insertedProfile } = await supabase
        .from('user_profiles')
        .upsert(
          {
            id: activeUser.id,
            preferred_language: currentLang,
            auto_detect_voice: true,
            tts_enabled: true,
            phone: activeUser.phone ?? null,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .maybeSingle();

      setProfile((insertedProfile as UserProfile | null) ?? null);
    }

    // Fetch shop directly by owner_id first (avoids PostgREST embedded-join cache issues),
    // then fall back to shop_members for future staff roles (manager / cashier).
    const { data: ownedShop, error: ownedErr } = await supabase
      .from('shops')
      .select('*')
      .eq('owner_id', activeUser.id)
      .maybeSingle();

    if (ownedErr) {
      // Preserve current shop state on transient/query errors rather than flickering back to /onboarding
      return;
    }

    if (ownedShop) {
      setShop(ownedShop as Shop);
      setShopRole('owner');
      return;
    }

    const { data: membershipData, error: memberErr } = await supabase
      .from('shop_members')
      .select('shop_id, role')
      .eq('user_id', activeUser.id)
      .limit(1)
      .maybeSingle();

    if (memberErr) {
      return;
    }

    if (membershipData) {
      const { data: memberShop, error: memberShopErr } = await supabase
        .from('shops')
        .select('*')
        .eq('id', (membershipData as { shop_id: string }).shop_id)
        .maybeSingle();

      if (memberShopErr) {
        return;
      }

      if (memberShop) {
        setShop(memberShop as Shop);
        setShopRole((membershipData as { role: ShopRole }).role ?? 'cashier');
        return;
      }
    }

    setShop(null);
    setShopRole(null);
  }, []);

  const refreshAuthState = useCallback(async () => {
    if (!supabase) {
      setInitializing(false);
      return;
    }

    try {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      let activeUser = currentSession?.user ?? null;
      if (currentSession) {
        const { data: userCheck } = await supabase.auth.getUser();
        if (userCheck.user) {
          activeUser = userCheck.user;
        }
      }

      setSession(currentSession);
      setUser(activeUser);

      if (activeUser && isUserEmailVerified(activeUser)) {
        await loadUserWorkspace(activeUser);
      } else {
        setProfile(null);
        setShop(null);
        setShopRole(null);
      }
    } finally {
      setInitializing(false);
    }
  }, [loadUserWorkspace]);

  useEffect(() => {
    void refreshAuthState();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }

      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      setUser(nextUser);

      if (nextUser && isUserEmailVerified(nextUser)) {
        await loadUserWorkspace(nextUser);
      } else {
        setProfile(null);
        setShop(null);
        setShopRole(null);
      }
      setInitializing(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadUserWorkspace, refreshAuthState]);

  const signInWithEmail = async (
    email: string,
    password: string,
    captchaToken?: string
  ): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error) return { error };
    if (data.user && !isUserEmailVerified(data.user)) {
      return { error: null, needsEmailVerification: true };
    }
    return { error: null };
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    captchaToken?: string
  ): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${getAppBaseUrl()}/auth/callback`,
        captchaToken: captchaToken || undefined,
        data: {
          preferred_language: getSavedLanguage(),
        },
      },
    });
    if (error) return { error };

    // Supabase may return a user with no session when email confirmation is required
    const needsVerification = !data.session || !isUserEmailVerified(data.user);
    return { error: null, needsEmailVerification: needsVerification };
  };

  const signInWithPhoneOtp = async (
    phone: string,
    captchaToken?: string
  ): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.signInWithOtp({
      phone: phone.trim(),
      options: {
        captchaToken: captchaToken || undefined,
        data: {
          preferred_language: getSavedLanguage(),
        },
      },
    });
    return { error };
  };

  const verifyPhoneOtp = async (
    phone: string,
    token: string
  ): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.verifyOtp({
      phone: phone.trim(),
      token: token.trim(),
      type: 'sms',
    });
    if (!error) {
      await refreshAuthState();
    }
    return { error };
  };

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${getAppBaseUrl()}/auth/callback`,
      },
    });
    return { error };
  };

  const resendVerificationEmail = async (email: string): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${getAppBaseUrl()}/auth/callback`,
      },
    });
    return { error };
  };

  const sendPasswordResetEmail = async (
    email: string,
    captchaToken?: string
  ): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${getAppBaseUrl()}/reset-password`,
      captchaToken: captchaToken || undefined,
    });
    return { error };
  };

  const updatePassword = async (newPassword: string): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) {
      setIsPasswordRecovery(false);
    }
    return { error };
  };

  const updateEmail = async (newEmail: string): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.updateUser(
      { email: newEmail.trim() },
      { emailRedirectTo: `${getAppBaseUrl()}/settings` }
    );
    return { error };
  };

  const updatePhone = async (newPhone: string): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { error } = await supabase.auth.updateUser({ phone: newPhone.trim() });
    return { error };
  };

  const completeOnboarding = async (
    input: OnboardingInput
  ): Promise<AuthActionResult> => {
    if (!supabase || !user) return { error: new Error('SUPABASE_NOT_CONFIGURED') };

    const finalizeOnboardingState = async (createdShop: Shop) => {
      await setAppLanguage(input.language);
      setShop(createdShop);
      setShopRole('owner');
      setProfile((prev) =>
        prev
          ? { ...prev, preferred_language: input.language }
          : {
              id: user.id,
              preferred_language: input.language,
              auto_detect_voice: true,
              tts_enabled: true,
              voice_language_override: null,
              full_name: null,
              phone: user.phone ?? null,
            }
      );
    };

    const { data, error } = await supabase.rpc('create_shop_with_owner', {
      p_name: input.shopName.trim(),
      p_business_type: input.businessType,
      p_language: input.language,
      p_low_stock_threshold: input.lowStockThreshold,
    });

    if (error) {
      // Fallback: if RPC isn't exposed in PostgREST schema cache yet, attempt direct RLS-protected inserts
      const rpcErrCode = (error as { code?: string }).code ?? '';
      const rpcErrMsg = (error.message ?? '').toLowerCase();
      if (rpcErrCode === 'PGRST202' || rpcErrMsg.includes('could not find the function')) {
        await supabase.from('user_profiles').upsert(
          { id: user.id, preferred_language: input.language },
          { onConflict: 'id' }
        );
        const { data: createdShop, error: shopErr } = await supabase
          .from('shops')
          .upsert(
            {
              owner_id: user.id,
              name: input.shopName.trim(),
              business_type: input.businessType,
              low_stock_threshold: Math.max(0, input.lowStockThreshold),
            },
            { onConflict: 'owner_id' }
          )
          .select('*')
          .single();

        if (shopErr || !createdShop) {
          return { error: shopErr ?? error };
        }

        await supabase
          .from('shop_members')
          .upsert(
            {
              shop_id: (createdShop as Shop).id,
              user_id: user.id,
              role: 'owner',
            },
            { onConflict: 'shop_id,user_id' }
          );

        await finalizeOnboardingState(createdShop as Shop);
        return { error: null };
      }

      return { error };
    }

    const created = data as Shop | null;
    if (!created || !created.id) {
      return { error: new Error('Shop record was not returned by database') };
    }

    await finalizeOnboardingState(created);
    return { error: null };
  };

  const updateShopDetails = async (input: {
    name: string;
    business_type: string;
    low_stock_threshold: number;
  }): Promise<AuthActionResult> => {
    if (!supabase || !shop) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { data, error } = await supabase
      .from('shops')
      .update({
        name: input.name.trim(),
        business_type: input.business_type,
        low_stock_threshold: input.low_stock_threshold,
      })
      .eq('id', shop.id)
      .select('*')
      .single();

    if (error) return { error };
    setShop(data as Shop);
    return { error: null };
  };

  const updateLanguagePreferences = async (input: {
    preferred_language?: string;
    auto_detect_voice?: boolean;
    tts_enabled?: boolean;
    voice_language_override?: string | null;
  }): Promise<AuthActionResult> => {
    if (input.preferred_language) {
      await setAppLanguage(input.preferred_language);
    }

    if (!supabase || !user) {
      return { error: null };
    }

    const { data, error } = await supabase
      .from('user_profiles')
      .upsert(
        {
          id: user.id,
          preferred_language:
            input.preferred_language ?? profile?.preferred_language ?? getSavedLanguage(),
          auto_detect_voice:
            input.auto_detect_voice ?? profile?.auto_detect_voice ?? true,
          tts_enabled: input.tts_enabled ?? profile?.tts_enabled ?? true,
          voice_language_override:
            input.voice_language_override !== undefined
              ? input.voice_language_override
              : (profile?.voice_language_override ?? null),
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (error) return { error };
    setProfile(data as UserProfile);
    return { error: null };
  };

  const signOut = async (): Promise<void> => {
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' });
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setShop(null);
    setShopRole(null);
  };

  const signOutAllDevices = async (): Promise<void> => {
    if (supabase) {
      await supabase.auth.signOut({ scope: 'global' });
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setShop(null);
    setShopRole(null);
  };

  const deleteAccount = async (): Promise<AuthActionResult> => {
    if (!supabase) return { error: new Error('SUPABASE_NOT_CONFIGURED') };
    const { data, error } = await supabase.functions.invoke('delete-account', {
      body: { confirm: true },
    });
    if (error || !(data as { deleted?: boolean } | null)?.deleted) {
      return { error: error ?? new Error('DELETE_ACCOUNT_FAILED') };
    }
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setUser(null);
    setProfile(null);
    setShop(null);
    setShopRole(null);
    return { error: null };
  };

  const authStatus = deriveAuthStatus({ initializing, user, shop });

  return (
    <AuthContext.Provider
      value={{
        authStatus,
        session,
        user,
        profile,
        shop,
        shopRole,
        isPasswordRecovery,
        supabaseReady,
        refreshAuthState,
        signInWithEmail,
        signUpWithEmail,
        signInWithPhoneOtp,
        verifyPhoneOtp,
        signInWithGoogle,
        resendVerificationEmail,
        sendPasswordResetEmail,
        updatePassword,
        updateEmail,
        updatePhone,
        completeOnboarding,
        updateShopDetails,
        updateLanguagePreferences,
        signOut,
        signOutAllDevices,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
