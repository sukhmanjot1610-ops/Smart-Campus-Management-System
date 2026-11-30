import { useEffect, useState } from 'react'
export default function StudentDashboard({ auth, setActivePage }) {
      const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      setProfileLoading(true)
      setProfileError('')
      setProfile(null)

      try {
        const response = await fetch('/api/student/profile', {
          headers: {
            Authorization: `Bearer ${auth?.token}`
          },
          signal: controller.signal
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load profile.')
        }

        setProfile(data)

      } catch (err) {
        if (err.name !== 'AbortError') {
          setProfileError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setProfileLoading(false)
        }
      }
    }

    if (auth?.token) {
      loadProfile()
    }

    return () => controller.abort()

  }, [auth?.token])

const [attendanceStats, setAttendanceStats] = useState(null)
const [statsError, setStatsError] = useState('')

useEffect(() => {
  const controller = new AbortController()

  async function loadStats() {
    setStatsError('')
    setAttendanceStats(null)

    try {
      const response = await fetch('/api/student/attendance/stats', {
        headers: {
          Authorization: `Bearer ${auth?.token}`
        },
        signal: controller.signal
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to load attendance statistics.'
        )
      }

      setAttendanceStats(data)

    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatsError(err.message)
      }
    }
  }

  if (auth?.token) {
    loadStats()
  }

  return () => controller.abort()

}, [auth?.token])

  const stats = [
  {
    label: 'Total Classes',
    value: attendanceStats?.total_classes ?? '—',
    icon: '📚',
    color: 'bg-blue-50 text-blue-700'
  },
  {
    label: 'Attended',
    value: attendanceStats
      ? attendanceStats.present + attendanceStats.late
      : '—',
    icon: '✓',
    color: 'bg-green-50 text-green-700'
  },
  {
    label: 'Absent',
    value: attendanceStats?.absent ?? '—',
    icon: '✕',
    color: 'bg-red-50 text-red-700'
  },
  {
    label: 'Attendance Percentage',
    value: attendanceStats?.percentage != null
      ? `${attendanceStats.percentage}%`
      : '—',
    icon: '📊',
    color: 'bg-purple-50 text-purple-700'
  }
]

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl bg-blue-50 border border-blue-100 p-6">

        <h2 className="text-2xl font-bold text-blue-900">
          Welcome, {auth?.user?.name}!
        </h2>

        <p className="mt-2 text-slate-600">
          Manage your academic attendance and campus profile.
        </p>

      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map(stat => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >

            <div className={`inline-flex rounded-xl p-3 text-xl ${stat.color}`}>
              {stat.icon}
            </div>

            <p className="mt-4 text-sm font-medium text-slate-500">
              {stat.label}
            </p>

            <h3 className="mt-2 text-3xl font-bold text-slate-900">
              {stat.value}
            </h3>

          </div>
        ))}

      </div>
{statsError && (
  <p className="rounded-xl bg-red-50 p-4 text-red-700">
    {statsError}
  </p>
)}

<p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
  Statistics include completed attendance sessions with a saved
  student eligibility list. Late attendance counts as attended.
</p>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h3 className="text-xl font-bold text-slate-900">
          Quick Actions
        </h3>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">

          <button
            onClick={() => setActivePage('attendance')}
            className="rounded-xl bg-blue-600 px-5 py-4 font-semibold text-white hover:bg-blue-700"
          >
            Mark Attendance
          </button>

          <button
            onClick={() => setActivePage('attendance-history')}
            className="rounded-xl border border-blue-600 px-5 py-4 font-semibold text-blue-600 hover:bg-blue-50"
          >
            View Attendance History
          </button>

        </div>

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h3 className="text-xl font-bold text-slate-900">
          Student Information
          {profileLoading && (
  <p className="mt-3 text-slate-500">
    Loading student profile...
  </p>
)}

{profileError && (
  <p className="mt-3 text-red-600">
    {profileError}
  </p>
)}
        </h3>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">

          <div>
            <p className="text-sm text-slate-500">Full Name</p>
            <p className="font-semibold">{auth?.user?.name}</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Email Address</p>
            <p className="font-semibold">{auth?.user?.email}</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Account Type</p>
            <p className="font-semibold">Student</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Login Status</p>
            <p className="font-semibold text-green-600">
              Authenticated
            </p>
          </div>
          <div>
  <p className="text-sm text-slate-500">
    University Registration Number
  </p>
  <p className="font-semibold">
    {profile?.registration_no ?? '—'}
  </p>
</div>

<div>
  <p className="text-sm text-slate-500">
    Department
  </p>
  <p className="font-semibold">
    {profile?.department ?? '—'}
  </p>
</div>

<div>
  <p className="text-sm text-slate-500">
    Semester
  </p>
  <p className="font-semibold">
    {profile?.semester ?? '—'}
  </p>
</div>

        </div>

      </div>

    </section>
  )
}