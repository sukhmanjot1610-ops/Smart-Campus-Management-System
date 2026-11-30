import { useState } from 'react'

export default function MarkAttendance({ auth }) {
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [attendance, setAttendance] = useState(null)

function getCurrentLocation() {

  return new Promise((resolve, reject) => {

    if (!navigator.geolocation) {
      reject(
        new Error('Location services are not supported by your browser.')
      )
      return
    }

    navigator.geolocation.getCurrentPosition(

      position => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        })
      },

      error => {

        let message = 'Unable to verify your location.'

        if (error.code === 1) {
          message = 'Please allow location access to mark attendance.'
        }

        if (error.code === 2) {
          message = 'Location unavailable. Please enable location services.'
        }

        if (error.code === 3) {
          message = 'Location request timed out. Please try again.'
        }

        reject(new Error(message))
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }

    )

  })

}

  async function markAttendance(event) {
    event.preventDefault()

    if (saving) return

    setMessage('')
    setSuccess(false)
    setAttendance(null)

    if (!/^[0-9]{4}$/.test(code)) {
      setMessage('Please enter a valid 4-digit attendance code.')
      return
    }

    setSaving(true)

    try {
      const location = await getCurrentLocation()
      const response = await fetch('/api/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth?.token}`
        },
        body: JSON.stringify({
  code,
  latitude: location.latitude,
  longitude: location.longitude,
  accuracy: location.accuracy
})
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to mark attendance.'
        )
      }

      setSuccess(true)
      setMessage(data.message)
      setAttendance(data.attendance)
      setCode('')

    } catch (err) {
      setMessage(err.message)

    } finally {
      setSaving(false)
    }
  }

  if (auth?.user?.role !== 'student') {
    return null
  }

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-8">

        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-4xl text-blue-700">
          ✓
        </div>

        <h2 className="mt-5 text-center text-2xl font-bold text-slate-900">
          Mark Your Attendance
        </h2>

        <p className="mt-2 text-center text-slate-500">
          Enter the 4-digit attendance code provided by your faculty member.
        </p>

        <form
          onSubmit={markAttendance}
          className="mx-auto mt-8 max-w-md space-y-6"
        >

          <div>
            <label className="mb-3 block text-center font-semibold">
              Attendance Code
            </label>

            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={code}
              onChange={e =>
                setCode(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="0000"
              className="w-full rounded-2xl border-2 border-blue-200 bg-blue-50 p-5 text-center text-4xl font-bold tracking-[0.5em] text-blue-700 outline-none focus:border-blue-600"
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving || code.length !== 4}
            className="w-full rounded-xl bg-blue-600 px-6 py-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
           {saving
  ? 'Verifying Location and Attendance...'
  : 'Submit Attendance'}
</button>

          {message && (
            <div
              role="status"
              className={`rounded-xl p-4 text-center font-medium ${
                success
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {message}
            </div>
          )}

        </form>

        {attendance && (
          <div className="mx-auto mt-6 max-w-md rounded-2xl border border-green-200 bg-green-50 p-6 text-center">

            <div className="text-4xl text-green-600">
              ✓
            </div>

            <h3 className="mt-3 text-xl font-bold text-green-700">
              Attendance Confirmed
            </h3>

            <p className="mt-2 text-green-700">
              Status: {attendance.status.toUpperCase()}
            </p>

            <p className="mt-2 text-sm text-slate-600">
              {new Date(attendance.marked_at).toLocaleString()}
            </p>

          </div>
        )}

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        
        
          <h3 className="text-lg font-bold text-slate-900">
  Attendance Guidelines
</h3>

<div className="mt-4 space-y-3 text-sm text-slate-600">
  <p>⏱ Attendance code is valid for 5 minutes.</p>
  <p>✓ Only one attendance record per session.</p>
  <p>🔒 Maximum 5 attempts per 5 minutes.</p>
  <p>🎓 Your department and semester must match the session.</p>
  <p>📍 You must be inside the university campus.</p>
  <p>🌐 Both Wi-Fi and mobile data are supported.</p>
  <p>🔒 Location permission is required to verify campus presence.</p>
        </div>

      </div>

    </section>
  )
}