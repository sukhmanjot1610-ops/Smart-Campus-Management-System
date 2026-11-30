import { useEffect, useState } from 'react'
export default function FacultyDashboard({ auth, setActivePage }) {

const [facultyStats, setFacultyStats] = useState(null)
const [statsError, setStatsError] = useState('')

useEffect(() => {
  const controller = new AbortController()

  async function loadStats() {

    setStatsError('')
    setFacultyStats(null)

    try {

      const response = await fetch('/api/faculty/stats', {
        headers: {
          Authorization: `Bearer ${auth?.token}`
        },
        signal: controller.signal
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to load faculty statistics.'
        )
      }

      setFacultyStats(data)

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
    label: 'Attendance Sessions',
    value: facultyStats?.total_sessions ?? '—',
    icon: '📚',
    color: 'bg-blue-50 text-blue-700'
  },
  {
    label: 'Student Check-ins',
    value: facultyStats?.student_checkins ?? '—',
    icon: '👥',
    color: 'bg-green-50 text-green-700'
  },
  {
    label: 'My Bookings',
    value: facultyStats?.total_bookings ?? '—',
    icon: '📅',
    color: 'bg-purple-50 text-purple-700'
  },
  {
    label: 'Active Sessions',
    value: facultyStats?.active_sessions ?? '—',
    icon: '⏱',
    color: 'bg-orange-50 text-orange-700'
  }
]

  const actions = [
    {
      label: 'Generate Attendance Code',
      icon: '✓',
      page: 'faculty-attendance'
    },
    {
      label: 'View Attendance Reports',
      icon: '📊',
      page: 'faculty-reports'
    },
    {
      label: 'Book a Classroom',
      icon: '📅',
      page: 'booking'
    },
    {
      label: 'AI Campus Assistant',
      icon: '✦',
      page: 'assistant'
    }
  ]

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-6">

        <h2 className="text-2xl font-bold text-blue-900">
          Welcome, {auth?.user?.name}!
        </h2>

        <p className="mt-2 text-slate-600">
          Manage classrooms, bookings and student attendance
          from your faculty workspace.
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
      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h3 className="text-xl font-bold text-slate-900">
          Quick Actions
        </h3>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">

          {actions.map((action, index) => (
            <button
              key={action.page}
              
              onClick={() => setActivePage(action.page)}
              className={`rounded-xl p-5 text-left font-semibold transition disabled:opacity-50 ${
                index === 0
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-blue-50'
              }`}
            >
              <span className="mr-3">{action.icon}</span>
              {action.label}
              
            </button>
          ))}

        </div>

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h3 className="text-xl font-bold text-slate-900">
          Faculty Information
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
            <p className="font-semibold">Faculty</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Login Status</p>
            <p className="font-semibold text-green-600">
              Authenticated
            </p>
          </div>

        </div>

      </div>

    </section>
  )
}