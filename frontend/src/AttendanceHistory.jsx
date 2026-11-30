import { useEffect, useState } from 'react'

export default function AttendanceHistory({ auth }) {

  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {

    const controller = new AbortController()

    async function loadAttendance() {

      setLoading(true)
      setError('')
      setRecords([])

      try {

        const response = await fetch('/api/student/attendance', {
          headers: {
            Authorization: `Bearer ${auth?.token}`
          },
          signal: controller.signal
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.message || 'Unable to load attendance history.'
          )
        }

        setRecords(data)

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
      loadAttendance()
    }

    return () => controller.abort()

  }, [auth?.token, auth?.user?.role])

  if (auth?.user?.role !== 'student') {
    return null
  }

  const present = records.filter(
    record => record.status === 'present'
  ).length

  const absent = records.filter(
    record => record.status === 'absent'
  ).length

  const late = records.filter(
    record => record.status === 'late'
  ).length

  const stats = [
    {
      label: 'Total Records',
      value: records.length,
      color: 'text-blue-700'
    },
    {
      label: 'Present',
      value: present,
      color: 'text-green-600'
    },
    {
      label: 'Absent',
      value: absent,
      color: 'text-red-600'
    },
    {
      label: 'Late',
      value: late,
      color: 'text-orange-600'
    }
  ]

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h2 className="text-2xl font-bold text-slate-900">
          My Attendance History
        </h2>

        <p className="mt-2 text-slate-500">
          View and track your academic attendance records.
        </p>

      </div>

      {loading && (
        <p className="text-slate-500">
          Loading attendance history...
        </p>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            {stats.map(stat => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >

                <p className="text-sm font-medium text-slate-500">
                  {stat.label}
                </p>

                <h3 className={`mt-3 text-3xl font-bold ${stat.color}`}>
                  {stat.value}
                </h3>

              </div>
            ))}

          </div>

          <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
  Missed eligible sessions are automatically marked as absent
  after the attendance code expires. History also includes
  previous attendance records.
</div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">

            <h3 className="text-xl font-bold text-slate-900">
              Attendance Records
            </h3>

            {records.length === 0 && (
              <p className="mt-6 text-center text-slate-500">
                No attendance records found.
              </p>
            )}

            <div className="mt-6 space-y-4">

              {records.map(record => (

                <div
                  key={record.id}
                  className="rounded-2xl border border-slate-200 p-5"
                >

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <h4 className="text-lg font-bold text-slate-900">
                      {record.subject}
                    </h4>

                    <span className={`rounded-full px-4 py-2 text-sm font-semibold ${
                      record.status === 'present'
                        ? 'bg-green-100 text-green-700'
                        : record.status === 'absent'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-orange-100 text-orange-700'
                    }`}>

                      {record.status.toUpperCase()}

                    </span>

                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">

                    <div>
                      <p className="text-sm text-slate-500">Date</p>
                      <p className="font-semibold">
                        {new Date(record.marked_at).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata'
                        })}
                      </p>
                    </div>

                    <div>
                     <p className="text-sm text-slate-500">
  {record.status === 'absent'
    ? 'Session Expiry Time'
    : 'Attendance Time'}
</p>
                      <p className="font-semibold">
                        {new Date(record.marked_at).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata'
                        })}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Classroom</p>
                      <p className="font-semibold">
                        {record.classroom} - {record.building}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Faculty</p>
                      <p className="font-semibold">
                        {record.faculty_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Department</p>
                      <p className="font-semibold">
                        {record.department}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-500">Semester</p>
                      <p className="font-semibold">
                        {record.semester}
                      </p>
                    </div>

                  </div>

                </div>

              ))}

            </div>

          </div>

        </>
      )}

    </section>
  )
}