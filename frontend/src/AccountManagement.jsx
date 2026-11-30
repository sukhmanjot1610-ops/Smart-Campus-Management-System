import { useState } from 'react'

export default function AccountManagement({ auth }) {
  const [role, setRole] = useState('faculty')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [registrationNo, setRegistrationNo] = useState('')
  const [department, setDepartment] = useState('')
  const [semester, setSemester] = useState('')
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    setSaving(true)
    setMessage('')
    setSuccess(false)

    try {
      const endpoint =
        role === 'faculty'
          ? '/api/auth/register'
          : '/api/admin/students'

      const body = {
        name,
        email,
        password,
        ...(role === 'student' && {
          registration_no: registrationNo,
          department,
          semester: Number(semester),
        }),
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth?.token}`,
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to create account.')
      }

      setSuccess(true)
      setMessage(data.message || 'Account successfully created!')

      setName('')
      setEmail('')
      setPassword('')
      setRegistrationNo('')
      setDepartment('')
      setSemester('')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (auth?.user?.role !== 'admin') {
    return null
  }

  const inputStyle =
    'w-full rounded-xl border border-slate-300 p-3 outline-none focus:border-blue-600'

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-2xl font-bold text-slate-900">
        Account Management
      </h2>

      <p className="mt-2 text-slate-500">
        Create and manage authorized campus accounts.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">

        <div>
          <label className="mb-2 block font-semibold">
            Account Type
          </label>

          <select
            value={role}
            onChange={e => setRole(e.target.value)}
            className={inputStyle}
          >
            <option value="faculty">Faculty</option>
            <option value="student">Student</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block font-semibold">
            Full Name
          </label>

          <input
            value={name}
            onChange={e => setName(e.target.value)}
            className={inputStyle}
            placeholder="Enter full name"
            maxLength={100}
            required
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">
            Email Address
          </label>

          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={inputStyle}
            placeholder="Enter email address"
            maxLength={254}
            required
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">
            Password
          </label>

          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className={inputStyle}
            placeholder="Minimum 8 characters"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
          />
        </div>

        {role === 'student' && (
          <>
            <div>
              <label className="mb-2 block font-semibold">
                University Registration Number
              </label>

              <input
                value={registrationNo}
                onChange={e => setRegistrationNo(e.target.value)}
                className={inputStyle}
                placeholder="Enter registration number"
                maxLength={50}
                required
              />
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
          </>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving
            ? 'Creating Account...'
            : role === 'faculty'
              ? 'Create Faculty Account'
              : 'Create Student Account'}
        </button>

        {message && (
          <p
            className={`rounded-xl p-3 ${
              success
                ? 'bg-green-50 text-green-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {message}
          </p>
        )}

      </form>
    </section>
  )
}