import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { configError, supabase } from '../services/supabase.js'

const AuthContext = createContext(null)

const PROFILE_COLUMNS = 'id, email, full_name, role, nim_nip, avatar_url'

// Profil dibuat otomatis oleh trigger database saat akun dibuat.
// Ulangi sebentar jika baris profil belum terbaca.
async function fetchProfile(userId) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()
    if (error) return { profile: null, error }
    if (data) return { profile: data, error: null }
    await new Promise((resolve) => setTimeout(resolve, 600))
  }
  return { profile: null, error: null }
}

const NO_CONFIG = { error: { message: configError ?? 'Supabase belum dikonfigurasi.' } }

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [sessionReady, setSessionReady] = useState(!supabase)
  const [profile, setProfile] = useState(null)
  const [profileStatus, setProfileStatus] = useState('idle') // idle | loading | ready | error
  const [profileError, setProfileError] = useState(null)

  const userId = session?.user?.id ?? null

  // 1. Pantau sesi login
  useEffect(() => {
    if (!supabase) return undefined
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setSessionReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // 2. Muat profil (dan peran) setiap kali pengguna berganti
  useEffect(() => {
    if (!supabase) return undefined
    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setProfileStatus('idle')
      return undefined
    }
    let active = true
    setProfileStatus('loading')
    fetchProfile(userId).then(({ profile: loaded, error }) => {
      if (!active) return
      setProfile(loaded)
      setProfileError(error ? error.message : null)
      setProfileStatus(loaded ? 'ready' : 'error')
    })
    return () => {
      active = false
    }
  }, [userId])

  const refreshProfile = useCallback(async () => {
    if (!supabase || !userId) return
    setProfileStatus('loading')
    const { profile: loaded, error } = await fetchProfile(userId)
    setProfile(loaded)
    setProfileError(error ? error.message : null)
    setProfileStatus(loaded ? 'ready' : 'error')
  }, [userId])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) return NO_CONFIG
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error }
  }, [])

  // Semua akun baru berperan mahasiswa (ditetapkan oleh database, bukan browser).
  const signUp = useCallback(async ({ email, password, fullName, nimNip }) => {
    if (!supabase) return NO_CONFIG
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, nim_nip: nimNip || null } },
    })
    if (error) return { error }
    // Email sudah terdaftar (jika Confirm email aktif, Supabase tidak mengirim error)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { error: { code: 'user_already_exists', message: 'User already registered' } }
    }
    return { error: null, needsEmailConfirmation: !data.session }
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }, [])

  const profileMatchesUser = Boolean(profile) && profile.id === userId
  const loading =
    !sessionReady || (Boolean(userId) && !profileMatchesUser && profileStatus !== 'error')

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      profile: profileMatchesUser ? profile : null,
      profileError,
      loading,
      configError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, profileMatchesUser, profileError, loading, signIn, signUp, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.')
  return context
}
