import { useEffect, useState } from 'react'

function formatTime(time) {
  const [hours, minutes] = time.split(':')
  const hour = Number(hours)
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? 'PM' : 'AM'}`
}

function formatDate(date) {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

export default function BookingList({ bookingVersion = 0, auth, onCancelled }) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelMessage, setCancelMessage] = useState('')
  async function cancelBooking(id) {
  if (cancellingId !== null) return

  setCancellingId(id)
  setCancelMessage('')

  try {
    const response = await fetch(
      `/api/bookings/${id}/cancel`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${auth.token}`,
        },
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to cancel booking.')
    }

    setCancelMessage('Booking successfully cancelled.')

    if (onCancelled) {
      onCancelled()
    } else {
      setRefresh(value => value + 1)
    }
  } catch (err) {
    setCancelMessage(err.message)
  } finally {
    setCancellingId(null)
  }
}

  useEffect(() => {
    const controller = new AbortController()

    async function loadBookings() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          '/api/bookings',
          {
           signal: controller.signal,
           headers: {
            Authorization: `Bearer ${auth.token}`,
         },
        }
        )
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to save booking. Please try again..')
        }

        setBookings(data)
      } catch (err) {
        if (controller.signal.aborted) return
        setError('Unable to load bookings. Please try again..')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadBookings()
    return () => controller.abort()
  }, [refresh, bookingVersion, auth.token])

  return (
    <section className="mt-8 border-t border-slate-200 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-slate-900">
          {auth.user.role === 'admin' ? 'All Classroom Bookings' : 'My Bookings'}
        </h2>

        <button
          type="button"
          onClick={() => setRefresh(value => value + 1)}
          disabled={loading}
          className="rounded-lg bg-slate-800 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Refresh bookings'}
        </button>
      </div>

      {loading && (
        <p className="mt-4 text-slate-500">Loading bookings...</p>
      )}

      {!loading && error && (
        <p role="alert" className="mt-4 text-red-600">{error}</p>
      )}

      {!loading && !error && bookings.length === 0 && (
        <p className="mt-4 text-slate-500">No bookings found.</p>
      )}

      {!loading && !error && (
        <div className="mt-5 space-y-4">
          {bookings.map(booking => (
            <article
              key={booking.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <h3 className="text-lg font-bold text-blue-700">
                {booking.room_name}
              </h3>

              <p className="mt-2 text-slate-700">
                Date: {formatDate(booking.booking_date)}
              </p>

              <p className="text-slate-700">
                Time: {formatTime(booking.start_time)} –{' '}
                {formatTime(booking.end_time)}
              </p>

              <p className="text-slate-700">
                Booked by: {booking.booked_by}
              </p>

              <p className="text-slate-700">
                Purpose: {booking.purpose}
              </p>

            
            <p className="mt-2 font-medium text-slate-700">
  Status: {booking.status === 'cancelled' ? 'Cancelled' : 'Active'}
</p>

{booking.status === 'active' && (
  <button
    type="button"
    onClick={() => cancelBooking(booking.id)}
    disabled={cancellingId !== null}
    className="mt-3 rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-50"
  >
    {cancellingId === booking.id ? 'Cancelling...' : 'Cancel booking'}
  </button>
)}
        

            </article>
          ))}
        </div>
      )}

    {cancelMessage && (
  <p role="status" className="mt-4 font-medium text-slate-700">
    {cancelMessage}
  </p>
)}

    </section>
  )
}