import { useEffect, useState } from 'react'

export default function FacultyReports({ auth }) {

  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedSession, setSelectedSession] = useState(null)
  const [studentRecords, setStudentRecords] = useState([])
  const [studentLoading, setStudentLoading] = useState(false)
  const [studentError, setStudentError] = useState('')

  useEffect(() => {

    const controller = new AbortController()

    async function loadReports() {

      setLoading(true)
      setError('')

      try {

        const response = await fetch(
          '/api/faculty/attendance/reports',
          {
            headers: {
              Authorization: `Bearer ${auth?.token}`
            },
            signal: controller.signal
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.message || 'Unable to load attendance reports.'
          )
        }

        setSessions(data)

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

    if (auth?.token && auth?.user?.role === 'faculty') {
      loadReports()
    }

    return () => controller.abort()

  }, [auth?.token, auth?.user?.role])

  if (auth?.user?.role !== 'faculty') {
    return null
  }

async function viewStudents(sessionId) {

  if (studentLoading) return

  if (selectedSession === sessionId) {
    setSelectedSession(null)
    setStudentRecords([])
    setStudentError('')
    return
  }

  setSelectedSession(sessionId)
  setStudentLoading(true)
  setStudentError('')
  setStudentRecords([])

  try {

    const response = await fetch(
      `/api/faculty/attendance/reports/${sessionId}/students`,
      {
        headers: {
          Authorization: `Bearer ${auth?.token}`
        }
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(
        data.message || 'Unable to load student records.'
      )
    }

    setStudentRecords(data)

  } catch (err) {

    setStudentError(err.message)

  } finally {

    setStudentLoading(false)

  }
}

  const totalCheckins = sessions.reduce(
    (total, session) => total + Number(session.attended),
    0
  )

  const activeSessions = sessions.filter(
    session => session.session_status === 'active'
  ).length

  const completedSessions = sessions.filter(
    session => session.session_status === 'completed'
  ).length

  const stats = [
    {
      label: 'Total Sessions',
      value: sessions.length,
      color: 'text-blue-700'
    },
    {
      label: 'Student Check-ins',
      value: totalCheckins,
      color: 'text-green-600'
    },
    {
      label: 'Completed Sessions',
      value: completedSessions,
      color: 'text-purple-600'
    },
    {
      label: 'Active Sessions',
      value: activeSessions,
      color: 'text-orange-600'
    }
  ]

  const filteredSessions = sessions.filter(session =>
    `${session.subject} ${session.department} ${session.classroom}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h2 className="text-2xl font-bold text-slate-900">
          Faculty Attendance Reports
        </h2>

        <p className="mt-2 text-slate-500">
          Monitor and analyse your classroom attendance sessions.
        </p>

      </div>

      {loading && (
        <p className="text-slate-500">
          Loading attendance reports...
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

          <div className="rounded-2xl border border-slate-200 bg-white p-6">

            <h3 className="text-xl font-bold text-slate-900">
              Subject-wise Attendance Reports
            </h3>

            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search subject, department or classroom..."
              className="mt-5 w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-blue-600"
            />

            {filteredSessions.length === 0 && (
              <p className="mt-6 text-center text-slate-500">
                No attendance sessions found.
              </p>
            )}

            <div className="mt-6 space-y-5">

              {filteredSessions.map(session => {

                const total = Number(session.total_students)
                const attended = Number(session.attended)

                const percentage =
                  total > 0 &&
                  session.session_status === 'completed'
                    ? Math.round((attended / total) * 100)
                    : null

                return (

                  <div
                    key={session.id}
                    className="rounded-2xl border border-slate-200 p-5"
                  >

                    <div className="flex flex-wrap items-center justify-between gap-3">

                      <h4 className="text-xl font-bold text-slate-900">
                        {session.subject}
                      </h4>

                      <span className={`rounded-full px-4 py-2 text-sm font-semibold ${
                        session.session_status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {session.session_status.toUpperCase()}
                      </span>

                    </div>

                    <p className="mt-2 text-sm text-slate-500">
                      {session.department} | Semester {session.semester}
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">

                      <div>
                        <p className="text-sm text-slate-500">
                          Classroom
                        </p>

                        <p className="font-semibold">
                          {session.classroom} - {session.building}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm text-slate-500">
                          Session Date and Time
                        </p>

                        <p className="font-semibold">
                          {new Date(session.created_at).toLocaleString(
                            'en-IN',
                            { timeZone: 'Asia/Kolkata' }
                          )}
                        </p>
                      </div>

                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3">

                      <div className="rounded-xl bg-blue-50 p-4 text-center">
                        <p className="text-sm text-blue-700">
                          Eligible Students
                        </p>

                        <h3 className="mt-2 text-2xl font-bold text-blue-700">
                          {total > 0 ? total : '—'}
                        </h3>
                      </div>

                      <div className="rounded-xl bg-green-50 p-4 text-center">
                        <p className="text-sm text-green-700">
                          Attended
                        </p>

                        <h3 className="mt-2 text-2xl font-bold text-green-700">
                          {attended}
                        </h3>
                      </div>

                      <div className="rounded-xl bg-red-50 p-4 text-center">
                        <p className="text-sm text-red-700">
                          Absent
                        </p>

                        <h3 className="mt-2 text-2xl font-bold text-red-700">
                          {total > 0
                            ? session.absent ?? '—'
                            : '—'}
                        </h3>
                      </div>

                    </div>

                    {percentage !== null ? (

                      <div className="mt-6">

                        <div className="flex justify-between text-sm font-semibold">

                          <span>Attendance Rate</span>

                          <span className={
                            percentage >= 75
                              ? 'text-green-600'
                              : 'text-red-600'
                          }>
                            {percentage}%
                          </span>

                        </div>

                        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200">

                          <div
                            className={`h-full rounded-full ${
                              percentage >= 75
                                ? 'bg-green-500'
                                : 'bg-red-500'
                            }`}
                            style={{
                              width: `${Math.min(percentage, 100)}%`
                            }}
                          />

                        </div>

                      </div>

                    ) : (

                      <p className="mt-5 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">

                        {total === 0
                          ? 'No eligible student list is available for this session.'
                          : 'Final attendance rate will be available after the session expires.'}

                      </p>

                    )}
<button
  type="button"
  disabled={studentLoading}
  onClick={() => viewStudents(session.id)}
  className="mt-6 w-full rounded-xl border border-blue-600 px-5 py-3 font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50"
>
  {selectedSession === session.id
    ? 'Hide Students'
    : 'View Students'}
</button>

{selectedSession === session.id && (
  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5">

    <h4 className="text-lg font-bold text-slate-900">
      Student Attendance Details
    </h4>

    {studentLoading && (
      <p className="mt-4 text-slate-500">
        Loading student records...
      </p>
    )}

    {studentError && (
      <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-700">
        {studentError}
      </p>
    )}

    {!studentLoading && !studentError && studentRecords.length === 0 && (
      <p className="mt-4 text-slate-500">
        No student records found for this session.
      </p>
    )}

    {!studentLoading && !studentError && (
      <div className="mt-4 space-y-3">

        {studentRecords.map(student => (
          <div
            key={student.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
          >

            <div className="flex items-center gap-4">

              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-700">
                {student.name.charAt(0).toUpperCase()}
              </div>

              <div>
                <p className="font-bold text-slate-900">
                  {student.name}
                </p>

                <p className="text-sm text-slate-500">
                  {student.registration_no}
                </p>

                <p className="text-sm text-slate-500">
                  {student.department} | Semester {student.semester}
                </p>

                {student.marked_at && (
                  <p className="mt-1 text-xs text-slate-500">
                    Marked at: {new Date(student.marked_at).toLocaleString(
                      'en-IN',
                      { timeZone: 'Asia/Kolkata' }
                    )}
                  </p>
                )}
              </div>

            </div>

            <span className={`rounded-full px-4 py-2 text-sm font-semibold ${
              student.status === 'present'
                ? 'bg-green-100 text-green-700'
                : student.status === 'absent'
                  ? 'bg-red-100 text-red-700'
                  : student.status === 'late'
                    ? 'bg-orange-100 text-orange-700'
                    : 'bg-slate-200 text-slate-600'
            }`}>
              {student.status.toUpperCase()}
            </span>

          </div>
        ))}

      </div>
    )}

  </div>
)}
                  </div>

                )
              })}

            </div>

          </div>

        </>
      )}

    </section>
  )
}