import { useEffect, useState } from 'react'

export default function CampusAnalytics({
  rooms = [],
  auth,
  bookingVersion = 0
}) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadStats() {
      setError('')
      try {
        const response = await fetch(
          '/api/admin/stats',
          {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${auth.token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.message || 'Unable to load analytics.'
          )
        }

        setStats(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
        }
      }
    }

    if (auth?.token && auth?.user?.role === 'admin') {
      loadStats()
    }

    return () => controller.abort()
  }, [auth, bookingVersion])

  const totalCapacity = rooms.reduce(
    (sum, room) => sum + Number(room.capacity), 0
  )

  const projectorRooms = rooms.filter(
    room => room.projector
  ).length

  const projectorPercent = rooms.length
    ? Math.round(projectorRooms / rooms.length * 100)
    : 0

  const maxCapacity = Math.max(
    1, ...rooms.map(room => Number(room.capacity))
  )

  const active = Number(stats?.active_bookings || 0)
  const cancelled = Number(stats?.cancelled_bookings || 0)
  const totalBookings = active + cancelled

  const activePercent = totalBookings
    ? Math.round(active / totalBookings * 100)
    : 0

  const cards = [
    {
      label: 'Total Classrooms',
      value: rooms.length,
      icon: '🏫',
      color: 'bg-blue-50 text-blue-700'
    },
    {
      label: 'Total Seating Capacity',
      value: totalCapacity,
      icon: '👥',
      color: 'bg-indigo-50 text-indigo-700'
    },
    {
      label: 'Projector-enabled Rooms',
      value: projectorRooms,
      icon: '📽',
      color: 'bg-emerald-50 text-emerald-700'
    },
    {
      label: 'Total Bookings',
      value: stats ? totalBookings : '—',
      icon: '📅',
      color: 'bg-amber-50 text-amber-700'
    }
  ]

  if (auth?.user?.role !== 'admin') {
    return null
  }

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-800 p-8 text-white">
        <p className="text-sm font-semibold tracking-widest text-blue-300">
          SMART CAMPUS INSIGHTS
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          Campus Analytics
        </h2>

        <p className="mt-2 text-blue-100">
          Monitor campus resources and booking activity.
        </p>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 p-4 text-red-600">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {cards.map(card => (
          <div
            key={card.label}
            className={`rounded-2xl p-5 ${card.color}`}
          >
            <div className="text-3xl">
              {card.icon}
            </div>

            <p className="mt-4 text-sm font-medium">
              {card.label}
            </p>

            <p className="mt-2 text-4xl font-bold">
              {card.value}
            </p>
          </div>
        ))}

      </div>

      <div className="grid gap-6 lg:grid-cols-2">

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

          <h3 className="text-xl font-bold text-slate-900">
            Classroom Seating Capacity
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Compare available campus spaces
          </p>

          <div className="mt-6 space-y-5">

            {rooms.map((room, index) => (
              <div key={room.id}>

                <div className="mb-2 flex justify-between">
                  <span className="font-medium text-slate-700">
                    {room.name}
                  </span>

                  <span className="text-sm font-bold text-blue-700">
                    {room.capacity} seats
                  </span>
                </div>

                <div className="h-5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      [
                        'bg-blue-600',
                        'bg-indigo-500',
                        'bg-emerald-500',
                        'bg-sky-500'
                      ][index % 4]
                    }`}
                    style={{
                      width: `${room.capacity / maxCapacity * 100}%`
                    }}
                  />
                </div>

              </div>
            ))}

          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

          <h3 className="text-xl font-bold text-slate-900">
            Booking Overview
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Booking status across all dates
          </p>

          {!stats ? (
            <p className="mt-6 text-slate-500">
              {error ? 'Booking statistics unavailable.' : 'Loading statistics...'}
            </p>
          ) : (
            <>
              <div className="my-8 flex justify-center">

                <div
                  className="flex h-48 w-48 items-center justify-center rounded-full"
                  style={{
                    background: totalBookings
                      ? `conic-gradient(#2563eb 0% ${activePercent}%, #f87171 ${activePercent}% 100%)`
                      : '#e2e8f0'
                  }}
                >
                  <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-white">

                    <span className="text-4xl font-bold text-slate-900">
                      {totalBookings}
                    </span>

                    <span className="text-sm text-slate-500">
                      Total Bookings
                    </span>

                  </div>
                </div>

              </div>

              <div className="space-y-3">

                <div className="flex items-center justify-between rounded-xl bg-blue-50 p-4">
                  <span className="font-medium text-blue-700">
                    Active Bookings
                  </span>
                  <strong>{active}</strong>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-red-50 p-4">
                  <span className="font-medium text-red-600">
                    Cancelled Bookings
                  </span>
                  <strong>{cancelled}</strong>
                </div>

              </div>
            </>
          )}

        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <h3 className="text-xl font-bold text-slate-900">
          Campus Facilities
        </h3>

        <div className="mt-5 flex justify-between">
          <span className="font-medium">
            Projector Availability
          </span>

          <strong className="text-emerald-600">
            {projectorPercent}%
          </strong>
        </div>

        <div className="mt-3 h-5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-700"
            style={{
              width: `${projectorPercent}%`
            }}
          />
        </div>

        <p className="mt-3 text-sm text-slate-500">
          {projectorRooms} out of {rooms.length} classrooms
          are equipped with projectors.
        </p>

      </div>

      <p className="text-center text-xs text-slate-400">
        Analytics generated from campus database records.
      </p>

    </section>
  )
}