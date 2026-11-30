import { useEffect, useState } from 'react'

export default function AdminDashboard({ auth, bookingVersion = 0 }) {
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
          'http://localhost:5001/api/admin/stats',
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
    <section className="my-8 rounded-xl border border-slate-200 p-6">
      <h2 className="text-2xl font-bold text-slate-900">
        Admin Dashboard
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Booking counts include all dates.
      </p>

      {loading && <p className="mt-4">Loading dashboard...</p>}

      {error && (
        <p role="alert" className="mt-4 text-red-600">
          {error}
        </p>
      )}

      {!loading && !error && stats && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {cards.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-blue-50 p-5">
              <p className="font-medium text-slate-600">{label}</p>
              <p className="mt-2 text-3xl font-bold text-blue-700">
                {value}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}