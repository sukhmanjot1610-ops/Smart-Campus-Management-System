import { useState } from 'react'

export default function AuthForm({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false)
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (saving) return

    const form = event.currentTarget
    const values = new FormData(form)
    const email = values.get('email').trim().toLowerCase()
    const password = values.get('password')

    const body = { email, password }

    if (isRegister) {
      body.name = values.get('name').trim()

      if (!body.name) {
        setSuccess(false)
        setMessage('Please enter your name.')
        return
      }

      if (
        password.length < 8 ||
        new TextEncoder().encode(password).length > 72
      ) {
        setSuccess(false)
        setMessage('Password must be at least 8 characters and no more than 72 bytes.')
        return
      }
    }

    setSaving(true)
    setMessage('')
    setSuccess(false)

    try {
      const endpoint = isRegister ? 'register' : 'login'
      const response = await fetch(
        `/api/auth/${endpoint}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to complete your request. Please try again..')
      }

      if (isRegister) {
        form.reset()
        setIsRegister(false)
        setSuccess(true)
        setMessage(data.message)
      } else {
        if (!data.token || !data.user) {
          throw new Error('Invalid login response. Please try again.')
        }

        form.reset()
        onLogin({ token: data.token, user: data.user })
      }
    } catch (err) {
      setSuccess(false)
      setMessage(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const inputStyle =
    'mt-2 w-full rounded-lg border border-slate-300 p-3'

  return (
    <section className="mt-8 rounded-xl border border-slate-200 p-6">
      <h2 className="text-2xl font-bold text-slate-900">
        {isRegister ? 'Create Faculty Account' : 'Campus Login'}
      </h2>

      <form
        key={isRegister ? 'register' : 'login'}
        onSubmit={handleSubmit}
        className="mt-5 space-y-4"
      >
        <fieldset disabled={saving} className="space-y-4">
          {isRegister && (
            <label className="block font-medium">
              Your name
              <input
                name="name"
                type="text"
                required
                maxLength={100}
                autoComplete="name"
                className={inputStyle}
              />
            </label>
          )}

          <label className="block font-medium">
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="username"
              className={inputStyle}
            />
          </label>

          <label className="block font-medium">
            Password
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              className={inputStyle}
            />
          </label>
          <button
  type="button"
  onClick={() => setShowPassword(previous => !previous)}
  aria-pressed={showPassword}
  className="block ml-auto mt-2 text-sm font-semibold text-blue-600 hover:text-blue-800"
>
  {showPassword ? 'Hide Password' : 'Show Password'}
</button>

          <button
            type="submit"
            disabled={saving}
            className="mt-4 w-full rounded-xl bg-blue-600 px-5 py-4 font-semibold text-white shadow-md transition-all hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? 'Please wait...'
              : isRegister
                ? 'Create account'
                : 'Sign In'}
          </button>
        </fieldset>
      </form>

      {message && (
        <p
          role="status"
          className={`mt-4 ${success ? 'text-green-700' : 'text-red-600'}`}
        >
          {message}
        </p>
      )}

    <p className="mt-5 text-center text-sm text-slate-500">
  Contact the campus administrator to create an account.
</p>
    </section>
  )
}