import { useEffect, useState } from 'react'

export default function AdminDashboard({ auth, bookingVersion, setActivePage }) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadStats() {
      setLoading(true)
      setError('')
      setStats(null)

      try {
        const response = await fetch(
          '/api/admin/stats',
          {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${auth.token}`,
            },
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load dashboard.')
        }

        setStats(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to connect to the server.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadStats()
    return () => controller.abort()
  }, [auth.token, bookingVersion])

  const cards = stats
    ? [
        ['Total Classrooms', stats.total_classrooms],
        ['Total Faculty', stats.total_faculty],
        ['Active Bookings', stats.active_bookings],
        ['Cancelled Bookings', stats.cancelled_bookings],
      ]
    : []

  return (
  <section className="mt-8 space-y-6">

    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 to-blue-700 p-8 text-white shadow-lg">

      <p className="text-sm font-semibold tracking-widest text-blue-200">
        DAV UNIVERSITY • SMART CAMPUS
      </p>

      <h2 className="mt-4 text-3xl font-bold">
        Welcome, {auth.user.name}!
      </h2>

      <p className="mt-3 text-blue-100">
        Manage your campus intelligently from one place.
      </p>

      <div className="mt-6 inline-block rounded-full bg-white/20 px-4 py-2 text-sm">
        ● Administrator Workspace
      </div>

    </div>

    <div>
      <h3 className="text-2xl font-bold text-slate-900">
        Campus Overview
      </h3>

      <p className="mt-1 text-sm text-slate-500">
        Live campus statistics. Booking counts include all dates.
      </p>
    </div>

    {loading && (
      <p className="mt-4 text-slate-500">
        Loading dashboard...
      </p>
    )}

    {error && (
      <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-600">
        {error}
      </p>
    )}

    {!loading && !error && stats && (
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

        {cards.map(([label, value], index) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
          >

            <div
              className={`flex h-14 w-14 items-center justify-center rounded-xl text-2xl ${
                [
                  'bg-blue-100',
                  'bg-violet-100',
                  'bg-emerald-100',
                  'bg-red-100'
                ][index]
              }`}
            >
              {['🏫', '👥', '📅', '❌'][index]}
            </div>

            <p className="mt-5 text-sm font-medium text-slate-500">
              {label}
            </p>

            <p
              className={`mt-2 text-4xl font-bold ${
                [
                  'text-blue-700',
                  'text-violet-700',
                  'text-emerald-700',
                  'text-red-600'
                ][index]
              }`}
            >
              {value}
            </p>

            <p className="mt-3 text-xs text-slate-400">
              Campus database records
            </p>

          </div>
        ))}

      </div>
    )}

    <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-6">

      <p className="text-xs font-bold tracking-widest text-indigo-600">
        INTELLIGENT CAMPUS MANAGEMENT
      </p>

      <h3 className="mt-3 text-xl font-bold text-indigo-950">
        ✨ Smarter Decisions with AI
      </h3>

      <p className="mt-2 text-slate-600">
        Use the AI Campus Assistant to find suitable classrooms
        based on seating capacity, building preferences and
        projector requirements.
      </p>

    </div>
  <div className="mt-8">

  <h3 className="text-2xl font-bold text-slate-900">
    Quick Actions
  </h3>

  <p className="mt-1 text-sm text-slate-500">
    Access your campus tools instantly.
  </p>

  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

    {[
      ['assistant', '✨', 'AI Campus Assistant', 'Get intelligent room recommendations'],
      ['classrooms', '🔍', 'Find Classrooms', 'Explore suitable campus spaces'],
      ['booking', '📅', 'New Booking', 'Reserve a classroom'],
      ['analytics', '📊', 'Campus Analytics', 'Explore campus statistics']
    ].map(([page, icon, title, description]) => (

      <button
        key={page}
        type="button"
        onClick={() => {
          setActivePage(page)
          window.scrollTo(0, 0)
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
      >

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
          {icon}
        </div>

        <h4 className="font-bold text-slate-900">
          {title}
        </h4>

        <p className="mt-2 text-sm text-slate-500">
          {description}
        </p>

        <p className="mt-4 text-sm font-semibold text-blue-600">
          Explore →
        </p>

      </button>

    ))}

  </div>

</div>
  </section>

              
  )
}