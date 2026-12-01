import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext()

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadedFor = useRef(null)

  useEffect(() => {
    // onAuthStateChange also reports the initial session. Never await Supabase calls inside
    // the callback itself (it can deadlock the auth lock), so the profile load is deferred.
    // `loading` stays true until the profile is known, so role-based redirects never see a
    // half-loaded account (an admin would otherwise be bounced as a "customer").
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null
      setUser(next)
      if (!next) {
        loadedFor.current = null
        setProfile(null)
        setLoading(false)
        return
      }
      if (loadedFor.current === next.id) { setLoading(false); return }
      setLoading(true)
      setTimeout(async () => {
        await fetchProfile(next.id)
        setLoading(false)
      }, 0)
    })

    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (!error && data) {
        setProfile(data)
        loadedFor.current = userId
      }
    } catch (err) {
      console.error('Error fetching profile:', err)
    }
  }

  const signUp = async (email, password, metadata = {}) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
      },
    })
    return { data, error }
  }

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    return { data, error }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (!error) {
      setUser(null)
      setProfile(null)
    }
    return { error }
  }

  // The role saved in the database wins; until the profile loads, use what the
  // person picked at sign-up. Anything unknown is treated as a customer.
  const rawRole = profile?.role ?? user?.user_metadata?.role
  const role = ['customer', 'stylist', 'admin'].includes(rawRole) ? rawRole : 'customer'

  const value = {
    user,
    profile,
    role,
    loading,
    signUp,
    signIn,
    signOut,
    refreshProfile: () => user && fetchProfile(user.id),
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

