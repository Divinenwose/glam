import { useState, useEffect, Suspense } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Calendar, MessageSquare, Heart, Settings,
  User, Bell, Menu, X, ChevronLeft, LogOut, HelpCircle, Wallet, Star
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { LoadingSpinner } from '../ui'
import { supabase } from '../../lib/supabase'
import { useLiveQuery } from '../../hooks/useLiveQuery'

const sidebarLinks = {
  customer: [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Bookings', href: '/bookings', icon: Calendar },
    { name: 'Messages', href: '/messages', icon: MessageSquare },
    { name: 'Favorites', href: '/favorites', icon: Heart },
    { name: 'Payments', href: '/wallet', icon: Wallet },
    { name: 'Reviews', href: '/reviews', icon: Star },
    { name: 'Profile', href: '/profile', icon: User },
    { name: 'Settings', href: '/settings', icon: Settings },
  ],
  stylist: [
    { name: 'Dashboard', href: '/stylist/dashboard', icon: LayoutDashboard },
    { name: 'Bookings', href: '/stylist/bookings', icon: Calendar },
    { name: 'Calendar', href: '/stylist/calendar', icon: Calendar },
    { name: 'Services', href: '/stylist/services', icon: Settings },
    { name: 'Portfolio', href: '/stylist/portfolio', icon: User },
    { name: 'Messages', href: '/messages', icon: MessageSquare },
    { name: 'Reviews', href: '/stylist/reviews', icon: User },
    { name: 'Earnings', href: '/stylist/earnings', icon: Settings },
    { name: 'Profile', href: '/stylist/profile', icon: User },
    { name: 'Settings', href: '/settings', icon: Settings },
  ],
  admin: [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Customers', href: '/admin/customers', icon: User },
    { name: 'Stylists', href: '/admin/stylists', icon: User },
    { name: 'Bookings', href: '/admin/bookings', icon: Calendar },
    { name: 'Payments', href: '/admin/payments', icon: Settings },
    { name: 'Reviews', href: '/admin/reviews', icon: User },
    { name: 'Support', href: '/admin/support', icon: HelpCircle },
    { name: 'Styles & Photos', href: '/admin/styles', icon: Settings },
    { name: 'Service Categories', href: '/admin/categories', icon: Settings },
    { name: 'Settings', href: '/admin/settings', icon: Settings },
  ],
}

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, profile, role, loading, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const links = sidebarLinks[role] || sidebarLinks.customer

  // Live count of unread notifications (updates the moment a new one arrives)
  const { data: unread } = useLiveQuery(
    async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false)
      if (error) throw error
      return count || 0
    },
    [user?.id],
    { enabled: !!user?.id, initial: 0, realtime: user?.id ? [{ table: 'notifications', filter: `user_id=eq.${user.id}` }] : [] },
  )

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const isActive = (path) => location.pathname === path

  // Only signed-in people may be here, and each role only sees its own area.
  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />

  const homeFor = { customer: '/dashboard', stylist: '/stylist/dashboard', admin: '/admin/dashboard' }
  const path = location.pathname
  const inCustomerArea = ['/dashboard', '/bookings', '/favorites', '/profile', '/wallet', '/reviews']
    .some((p) => path === p || path.startsWith(`${p}/`))
  const wrongArea = path.startsWith('/stylist')
    ? role !== 'stylist'
    : path.startsWith('/admin')
      ? role !== 'admin'
      : inCustomerArea && role !== 'customer'
  if (wrongArea) return <Navigate to={homeFor[role] || '/dashboard'} replace />

  return (
    <div className="min-h-screen bg-neutral-950">
      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-64 bg-neutral-900 border-r border-neutral-800 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-neutral-800">
          <Link to="/" className="flex items-center gap-2">
            <div className="p-2 bg-burgundy-600 rounded-xl">
              <Settings className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-display font-semibold text-white">
              GlamBook
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 rounded-lg text-neutral-300 hover:bg-neutral-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 space-y-1">
          {links.map((link) => (
            <Link
              key={link.name}
              to={link.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isActive(link.href)
                ? 'text-gold-400 bg-burgundy-900/20 font-medium'
                : 'text-neutral-400 hover:bg-neutral-800'
                }`}
            >
              <link.icon className="w-5 h-5" />
              {link.name}
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-neutral-800">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-red-400 hover:bg-red-900/20"
          >
            <LogOut className="w-5 h-5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-neutral-900 border-b border-neutral-800">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-neutral-400 hover:bg-neutral-800"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-lg font-semibold text-white">
                {links.find(l => isActive(l.href))?.name || 'Dashboard'}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/notifications"
                className="relative p-2 rounded-lg text-neutral-400 hover:bg-neutral-800"
              >
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-burgundy-600 text-white text-[10px] font-semibold rounded-full flex items-center justify-center">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <Link
                to={role === 'stylist' ? '/stylist/profile' : role === 'admin' ? '/admin/settings' : '/profile'}
                className="flex items-center gap-2 p-1.5 pr-3 rounded-full bg-neutral-800 hover:bg-neutral-700"
              >
                <div className="w-8 h-8 rounded-full bg-burgundy-600 text-white flex items-center justify-center">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span className="text-sm font-medium">{profile?.full_name?.[0] || 'U'}</span>
                  )}
                </div>
                <span className="hidden sm:inline text-sm font-medium text-neutral-300">
                  {profile?.full_name?.split(' ')[0] || 'User'}
                </span>
              </Link>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">
          <Suspense
            fallback={
              <div className="min-h-[60vh] flex items-center justify-center">
                <LoadingSpinner size="lg" />
              </div>
            }
        >
            <Outlet />
        </Suspense>
        </main>
      </div>
    </div>
  )
}

