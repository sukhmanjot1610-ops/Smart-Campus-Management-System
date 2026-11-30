import { useState, useEffect } from 'react'

export default function ClassroomManagement({ auth, onRoomAdded }) {
  const [rooms, setRooms] = useState([])
  const [name, setName] = useState('')
  const [building, setBuilding] = useState('')
  const [capacity, setCapacity] = useState('')
  const [projector, setProjector] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const API = '/api'

  async function loadRooms() {
    try {
      const response = await fetch(`${API}/rooms`, {
  headers: {
    Authorization: `Bearer ${auth?.token}`,
  },
})
      const data = await response.json()

      if (!response.ok) {
        throw new Error('Unable to load classrooms.')
      }

      setRooms(data)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    loadRooms()
  }, [])

  function resetForm() {
    setName('')
    setBuilding('')
    setCapacity('')
    setProjector(false)
    setEditingId(null)
  }

  function editRoom(room) {
    setEditingId(room.id)
    setName(room.name)
    setBuilding(room.building)
    setCapacity(room.capacity)
    setProjector(room.projector)
    setMessage('')
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const url = editingId !== null
        ? `${API}/admin/rooms/${editingId}`
        : `${API}/admin/rooms`

      const response = await fetch(url, {
        method: editingId !== null ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          name,
          building,
          capacity: Number(capacity),
          projector
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Operation failed.')
      }

      setMessage(data.message)
      resetForm()
      await loadRooms()
      onRoomAdded?.()

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function deleteRoom(room) {
    if (!window.confirm(`Delete classroom ${room.name}?`)) {
      return
    }

    setMessage('')
    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        `${API}/admin/rooms/${room.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${auth.token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to delete classroom.')
      }

      setMessage(data.message)

      if (editingId === room.id) {
        resetForm()
      }

      await loadRooms()
      onRoomAdded?.()

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (auth?.user?.role !== 'admin') {
    return null
  }

  return (
    <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">

      <h2 className="text-2xl font-bold text-slate-900">
        Classroom Management
      </h2>

      <p className="mb-6 text-slate-500">
        Add, edit and manage campus classrooms.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">

        <h3 className="text-lg font-semibold text-blue-700">
          {editingId !== null ? 'Edit Classroom' : 'Add New Classroom'}
        </h3>

        <div className="grid gap-4 md:grid-cols-2">

          <div>
            <label className="mb-2 block font-medium">
              Classroom Name
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Example: C-301"
              className="w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-medium">
              Building
            </label>
            <input
              value={building}
              onChange={e => setBuilding(e.target.value)}
              placeholder="Example: Block C"
              className="w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label className="mb-2 block font-medium">
              Seating Capacity
            </label>
            <input
              type="number"
              min="1"
              value={capacity}
              onChange={e => setCapacity(e.target.value)}
              className="w-full rounded-lg border p-3"
              required
            />
          </div>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={projector}
              onChange={e => setProjector(e.target.checked)}
            />
            Projector Available
          </label>

        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-5 py-3 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : editingId !== null
              ? 'Update Classroom'
              : 'Add Classroom'}
          </button>

          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              disabled={loading}
              className="rounded-lg bg-slate-200 px-5 py-3"
            >
              Cancel Edit
            </button>
          )}
        </div>

      </form>

      {message && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-green-700">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      <h3 className="mb-4 mt-8 text-xl font-bold">
        Existing Classrooms
      </h3>

      <div className="grid gap-4 md:grid-cols-2">

        {rooms.map(room => (
          <div
            key={room.id}
            className="rounded-xl border border-slate-200 bg-slate-50 p-5"
          >
            <h4 className="text-xl font-bold text-blue-800">
              Room {room.name}
            </h4>

            <p className="mt-2 text-slate-600">
              Building: {room.building}
            </p>

            <p className="text-slate-600">
              Capacity: {room.capacity} students
            </p>

            <p className="text-slate-600">
              Projector: {room.projector ? 'Yes' : 'No'}
            </p>

            <div className="mt-4 flex gap-3">

              <button
                onClick={() => editRoom(room)}
                disabled={loading}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
              >
                Edit
              </button>

              <button
                onClick={() => deleteRoom(room)}
                disabled={loading}
                className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
              >
                Delete
              </button>

            </div>
          </div>
        ))}

      </div>

    </section>
  )
}