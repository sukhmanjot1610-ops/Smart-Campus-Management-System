import { useEffect, useState } from 'react'

const days = [
  'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday', 'Sunday'
]

const emptyForm = {
  classroom_id: '',
  department: '',
  semester: '',
  subject: '',
  faculty_name: '',
  day_of_week: 'Monday',
  start_time: '',
  end_time: ''
}

export default function TimetableManagement({ auth, rooms = [] }) {
  const [timetable, setTimetable] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [block, setBlock] = useState('')
  const [day, setDay] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${auth.token}`
  }

  async function loadTimetable() {
    setLoading(true)

    try {
      const response = await fetch('/api/timetable', {
        headers
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message)
      }

      setTimetable(data)
    } catch (err) {
      setError(err.message || 'Unable to load timetable.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTimetable()
  }, [auth.token])

  function updateField(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  async function saveLecture(e) {
    e.preventDefault()
    setMessage('')
    setError('')

    if (form.end_time <= form.start_time) {
      setError('End time must be after start time.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        editingId
          ? `/api/timetable/${editingId}`
          : '/api/timetable',
        {
          method: editingId ? 'PUT' : 'POST',
          headers,
          body: JSON.stringify({
            ...form,
            classroom_id: Number(form.classroom_id),
            semester: Number(form.semester)
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message)
      }

      setMessage(
        editingId
          ? 'Lecture updated successfully.'
          : 'Lecture added successfully.'
      )

      setForm(emptyForm)
      setEditingId(null)
      await loadTimetable()

    } catch (err) {
      setError(err.message || 'Unable to save lecture.')
    } finally {
      setSaving(false)
    }
  }

  function editLecture(item) {
    setEditingId(item.id)

    setForm({
      classroom_id: String(item.classroom_id),
      department: item.department,
      semester: String(item.semester),
      subject: item.subject,
      faculty_name: item.faculty_name,
      day_of_week: item.day_of_week,
      start_time: item.start_time.slice(0, 5),
      end_time: item.end_time.slice(0, 5)
    })

    setMessage('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteLecture(id) {
    if (!window.confirm('Delete this scheduled lecture?')) {
      return
    }

    setMessage('')
    setError('')

    try {
      const response = await fetch(`/api/timetable/${id}`, {
        method: 'DELETE',
        headers
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message)
      }

      if (editingId === id) {
        setForm(emptyForm)
        setEditingId(null)
      }

      setMessage('Lecture deleted successfully.')
      await loadTimetable()

    } catch (err) {
      setError(err.message || 'Unable to delete lecture.')
    }
  }

  const filtered = timetable.filter(item =>
    (!block || item.building === block) &&
    (!day || item.day_of_week === day)
  )

  const inputClass =
    'w-full rounded-lg border border-slate-300 p-3 bg-white'

  return (
    <section className="space-y-6">

      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-blue-700 p-6 text-white">
        <p className="text-sm tracking-widest">
          DAV UNIVERSITY · SMART CAMPUS
        </p>

        <h2 className="mt-2 text-3xl font-bold">
          Timetable Management
        </h2>

        <p className="mt-2 text-blue-100">
          Manage regular lectures and classroom schedules.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {['AD Block', 'AC Block', 'AB Block'].map(b => (
          <div key={b}
            className="rounded-2xl border bg-white p-5">
            <p className="text-slate-500">{b}</p>

            <h3 className="mt-2 text-3xl font-bold text-blue-700">
              {timetable.filter(t => t.building === b).length}
            </h3>

            <p className="text-sm text-slate-500">
              Weekly scheduled lectures
            </p>
          </div>
        ))}
      </div>

      {message && (
        <p className="rounded-lg bg-green-50 p-3 text-green-700">
          {message}
        </p>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      <div className="rounded-2xl border bg-white p-6">

        <h3 className="mb-5 text-xl font-bold">
          {editingId ? 'Edit Scheduled Lecture' : 'Add Scheduled Lecture'}
        </h3>

        <form onSubmit={saveLecture}
          className="grid grid-cols-1 gap-4 md:grid-cols-2">

          <label>
            Classroom
            <select
              name="classroom_id"
              value={form.classroom_id}
              onChange={updateField}
              className={inputClass}
              required
            >
              <option value="">Select classroom</option>

              {rooms.map(room => (
                <option key={room.id} value={room.id}>
                  {room.name} — {room.building}
                </option>
              ))}
            </select>
          </label>

          <label>
            Department
            <input name="department"
              value={form.department}
              onChange={updateField}
              placeholder="Computer Science"
              maxLength={100}
              className={inputClass}
              required />
          </label>

          <label>
            Semester
            <input type="number"
              name="semester"
              min="1"
              max="12"
              value={form.semester}
              onChange={updateField}
              className={inputClass}
              required />
          </label>

          <label>
            Subject
            <input name="subject"
              value={form.subject}
              onChange={updateField}
              placeholder="Subject name"
              maxLength={150}
              className={inputClass}
              required />
          </label>

          <label>
            Faculty Name
            <input name="faculty_name"
              value={form.faculty_name}
              onChange={updateField}
              maxLength={100}
              className={inputClass}
              required />
          </label>

          <label>
            Day
            <select name="day_of_week"
              value={form.day_of_week}
              onChange={updateField}
              className={inputClass}
              required>

              {days.map(d => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>

          <label>
            Start Time
            <input type="time"
              name="start_time"
              value={form.start_time}
              onChange={updateField}
              className={inputClass}
              required />
          </label>

          <label>
            End Time
            <input type="time"
              name="end_time"
              value={form.end_time}
              onChange={updateField}
              className={inputClass}
              required />
          </label>

          <button type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-600 p-3 font-semibold text-white disabled:opacity-50">

            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Lecture'
                : 'Add Lecture'}
          </button>

          {editingId && (
            <button type="button"
              className="rounded-xl bg-slate-200 p-3"
              onClick={() => {
                setEditingId(null)
                setForm(emptyForm)
              }}>
              Cancel Editing
            </button>
          )}

        </form>
      </div>

      <div className="rounded-2xl border bg-white p-6">

        <h3 className="text-xl font-bold">
          Weekly Classroom Timetable
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Demonstration schedule — not an official university timetable.
        </p>

        <div className="my-5 grid grid-cols-1 gap-4 md:grid-cols-2">

          <select value={block}
            onChange={e => setBlock(e.target.value)}
            className={inputClass}>

            <option value="">All Blocks</option>
            <option>AD Block</option>
            <option>AC Block</option>
            <option>AB Block</option>
          </select>

          <select value={day}
            onChange={e => setDay(e.target.value)}
            className={inputClass}>

            <option value="">All Days</option>

            {days.map(d => (
              <option key={d}>{d}</option>
            ))}
          </select>

        </div>

        {loading ? (
          <p>Loading timetable...</p>
        ) : filtered.length === 0 ? (
          <p>No scheduled lectures found.</p>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-100">
                <tr>
                  {['Day', 'Classroom', 'Subject', 'Department',
                    'Semester', 'Faculty', 'Time', 'Actions']
                    .map(h => (
                      <th key={h} className="p-3">{h}</th>
                    ))}
                </tr>
              </thead>

              <tbody>
                {filtered.map(item => (
                  <tr key={item.id} className="border-b">

                    <td className="p-3">{item.day_of_week}</td>

                    <td className="p-3 font-bold text-blue-700">
                      {item.classroom_name}
                    </td>

                    <td className="p-3">{item.subject}</td>
                    <td className="p-3">{item.department}</td>
                    <td className="p-3">{item.semester}</td>
                    <td className="p-3">{item.faculty_name}</td>

                    <td className="whitespace-nowrap p-3">
                      {item.start_time.slice(0, 5)} –
                      {item.end_time.slice(0, 5)}
                    </td>

                    <td className="p-3">
                      <div className="flex gap-2">

                        <button
                          onClick={() => editLecture(item)}
                          className="rounded-lg bg-blue-600 px-3 py-2 text-white">
                          Edit
                        </button>

                        <button
                          onClick={() => deleteLecture(item.id)}
                          className="rounded-lg bg-red-600 px-3 py-2 text-white">
                          Delete
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>

          </div>
        )}
      </div>

    </section>
  )
}