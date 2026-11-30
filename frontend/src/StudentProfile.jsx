import { useEffect, useState } from 'react'

export default function StudentProfile({ auth }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      setLoading(true)
      setError('')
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
          setError(err.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    if (auth?.token && auth?.user?.role === 'student') {
      loadProfile()
    }

    return () => controller.abort()

  }, [auth?.token, auth?.user?.role])

  if (auth?.user?.role !== 'student') {
    return null
  }

  if (loading) {
    return (
      <p className="mt-8 text-slate-500">
        Loading student profile...
      </p>
    )
  }

  if (error) {
    return (
      <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-700">
        {error}
      </p>
    )
  }

  const details = [
    { label: 'Full Name', value: profile?.name },
    { label: 'Email Address', value: profile?.email },
    { label: 'Account Type', value: 'Student' },
    {
      label: 'University Registration Number',
      value: profile?.registration_no
    },
    { label: 'Department', value: profile?.department },
    { label: 'Semester', value: profile?.semester }
  ]

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <div className="flex flex-wrap items-center gap-5">

          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-100 text-4xl font-bold text-blue-700">
            {profile?.name?.charAt(0).toUpperCase()}
          </div>

          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              {profile?.name}
            </h2>

            <p className="mt-1 text-slate-500">
              DAV University, Jalandhar
            </p>

            <span className="mt-3 inline-block rounded-full bg-green-50 px-4 py-2 text-sm font-semibold text-green-700">
              Authenticated Student
            </span>
          </div>

        </div>

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h3 className="text-xl font-bold text-slate-900">
          Personal Information
        </h3>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">

          {details.map(item => (
            <div
              key={item.label}
              className="rounded-xl bg-slate-50 p-4"
            >
              <p className="text-sm text-slate-500">
                {item.label}
              </p>

              <p className="mt-2 break-words font-semibold text-slate-900">
                {item.value ?? '—'}
              </p>
            </div>
          ))}

        </div>

        <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          Academic information is managed by the campus administrator.
          Contact the administrator if any information needs correction.
        </div>

      </div>

    </section>
  )
}