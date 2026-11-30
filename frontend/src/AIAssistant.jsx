import { useState } from 'react'

export default function AIAssistant({ rooms = [], onBookRoom }) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function analyzeQuery(e) {
    e.preventDefault()
    setError('')
    setResult(null)

    const text = query.toLowerCase().trim()

    if (!text) {
      setError('Please enter your classroom requirements.')
      return
    }

    // Natural language requirement extraction
    const studentMatch = text.match(
      /(\d+)\s*(students?|people|seats?|persons?)/
    )

    if (!studentMatch || Number(studentMatch[1]) <= 0) {
      setError('Please specify the number of students.')
      return
    }

    const students = Number(studentMatch[1])

    const projector = /\bprojector\b/.test(text) &&
      !/\b(no projector|without (a )?projector|projector not required)\b/.test(text)

    const buildingMatch = text.match(/block\s+([a-z0-9]+)\b/)

    const building = buildingMatch
      ? `Block ${buildingMatch[1].toUpperCase()}`
      : ''

    // Filter classrooms according to requirements
    const matches = rooms
      .filter(room => {
        return (
          room.capacity >= students &&
          (!projector || room.projector) &&
          (!building ||
            room.building.toLowerCase() === building.toLowerCase())
        )
      })
      .map(room => ({
        ...room,
        extraSeats: room.capacity - students,
        score: Math.round((students / room.capacity) * 100),

reasons: [
  `Suitable for ${students} students`,
  `Classroom capacity: ${room.capacity} students`,
  projector
    ? 'Required projector is available'
    : 'Projector is not mandatory',
  building
    ? `Matches preferred building: ${building}`
    : `Located in ${room.building}`,
  `Only ${room.capacity - students} extra seats`
]
      }))
      .sort((a, b) => b.score - a.score)

    setResult({
      students,
      projector,
      building,
      matches
    })
  }

  return (
    <section className="mt-8 rounded-2xl border border-indigo-200 bg-indigo-50 p-6 shadow-sm">

      <div className="mb-5">
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-semibold text-indigo-700">
          INTELLIGENT SEARCH
        </span>

        <h2 className="mt-3 text-2xl font-bold text-slate-900">
          ✨ AI Campus Assistant
        </h2>

        <p className="mt-2 text-slate-600">
          Describe your classroom requirements in natural language.
        </p>
      </div>

      <form onSubmit={analyzeQuery}>

        <textarea
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Find a classroom for 50 students with a projector in Block C."
          rows={3}
          className="w-full rounded-xl border border-indigo-200 bg-white p-4"
          required
        />

        <button
          type="submit"
          className="mt-4 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
        >
          ✨ Analyze Requirements
        </button>

      </form>

      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold text-slate-600">
          Try an example:
        </p>

        {[
          'Find a classroom for 50 students with a projector',
          'Find a room for 30 students in Block A',
          'Find a classroom for 55 students in Block C'
        ].map(example => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setQuery(example)
              setResult(null)
              setError('')
            }}
            className="mb-2 mr-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-left text-sm text-indigo-700 hover:bg-indigo-100"
          >
            {example}
          </button>
        ))}
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-600">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-6">

          <h3 className="text-lg font-bold text-slate-900">
            Extracted Requirements
          </h3>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">

            <div className="rounded-xl bg-white p-4">
              <p className="text-sm text-slate-500">Students</p>
              <p className="text-xl font-bold">{result.students}</p>
            </div>

            <div className="rounded-xl bg-white p-4">
              <p className="text-sm text-slate-500">Projector Required</p>
              <p className="text-xl font-bold">
                {result.projector ? 'Yes' : 'No'}
              </p>
            </div>

            <div className="rounded-xl bg-white p-4">
              <p className="text-sm text-slate-500">Building</p>
              <p className="text-xl font-bold">
                {result.building || 'Any'}
              </p>
            </div>

          </div>

          {result.matches.length === 0 ? (
            <p className="mt-4 rounded-xl bg-white p-4 text-red-600">
              No classrooms match your requirements.
            </p>
          ) : (
            <div className="mt-5 space-y-4">

              {result.matches.map((room, index) => (
                <div
                  key={room.id}
                  className="rounded-xl border border-indigo-200 bg-white p-5"
                >

                  {index === 0 && (
                    <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">
                      Best Match
                    </span>
                  )}

                  <h3 className="mt-2 text-xl font-bold text-indigo-800">
                    Room {room.name}
                  </h3>

                  <p>Building: {room.building}</p>
                  <p>Capacity: {room.capacity} students</p>
                  <p>Projector: {room.projector ? 'Yes' : 'No'}</p>
                  <p>Extra seats: {room.extraSeats}</p>

                  <div className="mt-4 flex justify-between">
                    <span>Capacity Match Score</span>
                    <strong className="text-indigo-700">
                      {room.score}%
                    </strong>
                  </div>

                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                      style={{ width: `${room.score}%` }}
                    />
                  </div>
                  <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 p-4">

  <h4 className="font-bold text-emerald-900">
    ✨ Why this classroom is recommended
  </h4>

  <div className="mt-3 space-y-2">

    {room.reasons?.map((reason, index) => (
      <div
        key={index}
        className="flex items-center gap-3 text-sm text-emerald-800"
      >
        <span className="font-bold text-emerald-600">
          ✓
        </span>

        <span>{reason}</span>
      </div>
    ))}

  </div>

</div>

                  <p className="mt-3 text-sm text-slate-500">
                    Check date and time availability before booking.
                  </p>
                  <button
  type="button"
  onClick={() => onBookRoom(room)}
  className="mt-5 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-md transition-all hover:bg-blue-700"
>
  📅 Proceed to Booking →
</button>

                </div>
              ))}

            </div>
          )}

        </div>
      )}

    </section>
  )
}