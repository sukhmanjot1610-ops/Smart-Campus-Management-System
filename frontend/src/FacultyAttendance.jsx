import { useEffect, useState } from 'react'

export default function FacultyAttendance({ auth }) {
  const [rooms, setRooms] = useState([])
  const [classroomId, setClassroomId] = useState('')
  const [subject, setSubject] = useState('')
  const [department, setDepartment] = useState('')
  const [semester, setSemester] = useState('')
  const [session, setSession] = useState(null)
  const [remaining, setRemaining] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [roomsError, setRoomsError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadRooms() {
      try {
        const response = await fetch('/api/rooms', {
          headers: {
            Authorization: `Bearer ${auth?.token}`
          },
          signal: controller.signal
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load classrooms.')
        }

        setRooms(Array.isArray(data) ? data : data.rooms || [])

      } catch (err) {
        if (err.name !== 'AbortError') {
          setRoomsError(err.message)
        }
      }
    }

    if (auth?.token && auth?.user?.role === 'faculty') {
      loadRooms()
    }

    return () => controller.abort()

  }, [auth?.token, auth?.user?.role])

  useEffect(() => {
    if (!session?.expires_at) return

    function updateTimer() {
      const seconds = Math.max(
        0,
        Math.ceil(
          (new Date(session.expires_at).getTime() - Date.now()) / 1000
        )
      )

      setRemaining(seconds)
    }

    updateTimer()

    const timer = setInterval(updateTimer, 1000)

    return () => clearInterval(timer)

  }, [session])

  async function generateCode(event) {
    event.preventDefault()

    if (saving || remaining > 0) return

    setSaving(true)
    setMessage('')
    setSuccess(false)

    try {
      const response = await fetch('/api/attendance/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth?.token}`
        },
        body: JSON.stringify({
          classroom_id: Number(classroomId),
          subject,
          department,
          semester: Number(semester)
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to create attendance session.'
        )
      }

      setSession(data.session)
      setSuccess(true)
      setMessage(data.message)

    } catch (err) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (auth?.user?.role !== 'faculty') {
    return null
  }

  const minutes = String(Math.floor(remaining / 60)).padStart(2, '0')
  const seconds = String(remaining % 60).padStart(2, '0')

  const inputStyle =
    'w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-blue-600'

  return (
    <section className="mt-8 space-y-6">

      <div className="rounded-2xl border border-slate-200 bg-white p-6">

        <h2 className="text-2xl font-bold text-slate-900">
          Smart Attendance Management
        </h2>

        <p className="mt-2 text-slate-500">
          Create classroom attendance sessions using a secure 4-digit code.
        </p>

        <form
          onSubmit={generateCode}
          className="mt-6 space-y-5"
        >

          <div>
            <label className="mb-2 block font-semibold">
              Subject Name
            </label>

            <input
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className={inputStyle}
              placeholder="Example: Computer Networks"
              maxLength={150}
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Select Classroom
            </label>

            <select
              value={classroomId}
              onChange={e => setClassroomId(e.target.value)}
              className={inputStyle}
              required
            >
              <option value="">Select a classroom</option>

              {rooms.map(room => (
                <option key={room.id} value={room.id}>
                  {room.name} - {room.building}
                </option>
              ))}

            </select>

            {roomsError && (
              <p className="mt-2 text-sm text-red-600">
                {roomsError}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Department
            </label>

            <input
              value={department}
              onChange={e => setDepartment(e.target.value)}
              className={inputStyle}
              placeholder="Example: Computer Science"
              maxLength={100}
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-semibold">
              Semester
            </label>

            <input
              type="number"
              min="1"
              value={semester}
              onChange={e => setSemester(e.target.value)}
              className={inputStyle}
              placeholder="Enter semester"
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving || remaining > 0}
            className="rounded-xl bg-blue-600 px-6 py-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? 'Generating Code...'
              : remaining > 0
                ? 'Attendance Session Active'
                : 'Generate Attendance Code'}
          </button>

          {message && (
            <p
              className={`rounded-xl p-4 ${
                success
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {message}
            </p>
          )}

        </form>

      </div>

      {session && (
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-8 text-center">

          <h3 className="text-xl font-bold text-blue-900">
            Live Attendance Session
          </h3>

          <p className="mt-2 text-slate-600">
            {session.subject} | {session.department} |
            Semester {session.semester}
          </p>

          <p className="mt-6 text-sm font-semibold text-slate-500">
            ATTENDANCE CODE
          </p>

          <div className="mt-4 flex justify-center gap-3">

            {(remaining > 0
              ? session.attendance_code
              : '----'
            ).split('').map((digit, index) => (
              <div
                key={index}
                className="flex h-16 w-14 items-center justify-center rounded-xl border border-blue-200 bg-white text-3xl font-bold text-blue-700"
              >
                {digit}
              </div>
            ))}

          </div>

          <div className={`mt-6 text-3xl font-bold ${
            remaining > 0
              ? 'text-green-600'
              : 'text-red-600'
          }`}>
            {remaining > 0
              ? `${minutes}:${seconds}`
              : 'Code Expired'}
          </div>

          <p className="mt-3 text-sm text-slate-500">
            {remaining > 0
              ? 'Share this code with eligible students in your classroom.'
              : 'Generate a new attendance code when required.'}
          </p>

        </div>
      )}

    </section>
  )
}