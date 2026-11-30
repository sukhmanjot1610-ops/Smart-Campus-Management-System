import { useRef, useState } from 'react'

export default function BookingForm({
  rooms,
  auth,
  onBooked,
  recommendedRoom,
  aiSelectedRoom,
  recommendationDate,
  recommendationStart,
  recommendationEnd,
}) {
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null)
  const [step, setStep] = useState(1)
function nextStep() {
  const form = formRef.current
  if (!form || saving) return

  const fields = step === 1
    ? ['classroom_id', 'purpose']
    : ['booking_date', 'start_time', 'end_time']

  for (const name of fields) {
    const field = form.elements.namedItem(name)

    if (!field || !field.value.trim()) {
      setSuccess(false)
      setMessage('Please complete all required fields.')
      return
    }

    if (!field.reportValidity()) return
  }

  if (step === 2) {
    const start = form.elements.namedItem('start_time').value
    const end = form.elements.namedItem('end_time').value

    if (end <= start) {
      setSuccess(false)
      setMessage('End time must be after start time.')
      return
    }
  }

  setMessage('')
  setSuccess(false)
  setStep(previous => Math.min(previous + 1, 3))
}

function previousStep() {
  if (saving) return
  setMessage('')
  setSuccess(false)
  setStep(previous => Math.max(previous - 1, 1))
}


function useRecommendedRoom() {
  if (saving || !recommendedRoom || !formRef.current) return

  const form = formRef.current
  form.elements.namedItem('classroom_id').value = String(recommendedRoom.id)

  if (recommendationDate && recommendationStart && recommendationEnd) {
    form.elements.namedItem('booking_date').value = recommendationDate
    form.elements.namedItem('start_time').value = recommendationStart
    form.elements.namedItem('end_time').value = recommendationEnd
  }

  setMessage('')
  setSuccess(false)
}

  async function handleSubmit(event) {
    event.preventDefault()
  if (step !== 3) return
    if (!auth?.token) {
      setSuccess(false)
      setMessage('Please log in before booking a classroom.')
      return
    }
    if (saving) return

    const form = event.currentTarget
    const values = new FormData(form)

    const booking = {
      classroom_id: Number(values.get('classroom_id')),
      booked_by: auth.user.name,
      purpose: values.get('purpose').trim(),
      booking_date: values.get('booking_date'),
      start_time: values.get('start_time'),
      end_time: values.get('end_time'),
    }

    setMessage('')
    setSuccess(false)

    if (!booking.booked_by || !booking.purpose) {
      setMessage('Naam aur purpose bharo.')
      return
    }

    if (booking.end_time <= booking.start_time) {
      setMessage('End time, start time ke baad hona chahiye.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(
        '/api/bookings',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth?.token || ''}`,
          },
          body: JSON.stringify(booking),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Booking save nahi hui.')
      }

      setSuccess(true)
      setStep(1)
      setMessage(data.message)
      form.reset()
      onBooked?.()

    } catch (err) {
      setMessage(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const inputStyle =
    'mt-2 w-full rounded-lg border border-slate-300 p-3'

  return (
    <section className="mt-8 border-t border-slate-200 pt-6">
      <h2 className="text-2xl font-bold text-slate-900">
        Book a Classroom
      </h2>

      <p className="mt-2 text-slate-500">
        Select a room, date and time. All times are campus local time.
      </p>
<div className="my-8 grid grid-cols-3 gap-3">
  {['Classroom', 'Schedule', 'Confirmation'].map((label, index) => (
    <div key={label} className="text-center">
      <div
        className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold transition-all ${
          step >= index + 1
            ? 'bg-blue-600 text-white'
            : 'bg-slate-200 text-slate-500'
        }`}
      >
        {step > index + 1 ? '✓' : index + 1}
      </div>

      <p className="mt-3 text-sm font-semibold text-slate-700">
        {label}
      </p>

      <div
        className={`mt-3 h-1 rounded-full ${
          step >= index + 1
            ? 'bg-blue-600'
            : 'bg-slate-200'
        }`}
      />
    </div>
  ))}
</div>


      <form ref={formRef} onSubmit={handleSubmit} className="mt-5 space-y-4">
  {step === 1 && recommendedRoom && (
    <button
      type="button"
      onClick={useRecommendedRoom}
      disabled={saving}
      className="rounded-lg bg-green-700 px-4 py-2 text-white disabled:opacity-50"
    >
      Use recommended room: {recommendedRoom.name}
    </button>
  )}
        <fieldset disabled={saving} className="space-y-4">
          <div className={step === 1 ? 'space-y-4' : 'hidden'}>
          <label className="block font-medium">
            Classroom
            <select
              name="classroom_id"
              required
              defaultValue={aiSelectedRoom ? String(aiSelectedRoom.id) : ''}
              className={inputStyle}
            >
              <option value="" disabled>Select a classroom</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} — {room.building}
                </option>
              ))}
            </select>
          </label>

         <p className="text-sm text-slate-600">
            {auth
              ? `Booking as: ${auth.user.name}`
              : 'Please log in to book a classroom.'}
         </p>

          <label className="block font-medium">
            Purpose
            <input
              name="purpose"
              required
              maxLength={200}
              placeholder="Example: NLP lecture"
              className={inputStyle}
            />
          </label>
</div>

<div className={step === 2 ? 'space-y-4' : 'hidden'}>
          <label className="block font-medium">
            Booking date
            <input
              type="date"
              name="booking_date"
              required
              className={inputStyle}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block font-medium">
              Start time
              <input
                type="time"
                name="start_time"
                required
                step={60}
                className={inputStyle}
              />
            </label>

            <label className="block font-medium">
              End time
              <input
                type="time"
                name="end_time"
                required
                step={60}
                className={inputStyle}
              />
            </label>
          </div>
</div>

{step === 3 && (
  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">

    <h3 className="text-2xl font-bold text-slate-900">
      Review Your Booking
    </h3>

    <p className="mt-2 text-sm text-slate-600">
      Please verify your details before confirming.
    </p>

    <div className="mt-6 space-y-4">

      {[
        [
          'Classroom',
          rooms.find(room =>
            String(room.id) ===
            formRef.current?.elements.namedItem('classroom_id')?.value
          )?.name
        ],
        ['Booked By', auth?.user?.name],
        ['Purpose', formRef.current?.elements.namedItem('purpose')?.value],
        ['Booking Date', formRef.current?.elements.namedItem('booking_date')?.value],
        ['Start Time', formRef.current?.elements.namedItem('start_time')?.value],
        ['End Time', formRef.current?.elements.namedItem('end_time')?.value]
      ].map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4 rounded-xl bg-white p-4"
        >
          <span className="font-medium text-slate-600">
            {label}
          </span>

          <strong className="text-right text-slate-900">
            {value || '—'}
          </strong>
        </div>
      ))}

    </div>

    <p className="mt-5 text-sm font-medium text-blue-700">
      Classroom availability will be verified before confirmation.
    </p>

  </div>
)}

          <div className="mt-6 flex items-center justify-between gap-4">

  {step > 1 ? (
    <button
      type="button"
      onClick={previousStep}
      disabled={saving}
      className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-100"
    >
      ← Back
    </button>
  ) : (
    <div />
  )}

  {step < 3 ? (
    <button
      key="next-step"
      type="button"
      onClick={nextStep}
      disabled={saving || rooms.length === 0}
      className="rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
    >
      Next Step →
    </button>
  ) : (
    <button
      key="confirm-booking"
      type="submit"
      disabled={saving || rooms.length === 0}
      className="rounded-xl bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-700"
    >
      {saving ? 'Booking...' : 'Confirm Booking ✓'}
    </button>
  )}

</div>
        </fieldset>

        {message && (
          <p
            role="status"
            className={success ? 'text-green-700' : 'text-red-600'}
          >
            {message}
          </p>
        )}
      </form>
    </section>
  )
}