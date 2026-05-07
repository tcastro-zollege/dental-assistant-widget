import { useState } from 'react'

interface FormValues {
  firstName: string
  lastName: string
  email: string
  zipcode: string
}

interface Props {
  onSubmit: (values: FormValues) => Promise<void>
}

export function LeadForm({ onSubmit }: Props) {
  const [values, setValues] = useState<FormValues>({
    firstName: '',
    lastName: '',
    email: '',
    zipcode: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setValues(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d{5}$/.test(values.zipcode)) {
      setError('Please enter a valid 5-digit ZIP code.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await onSubmit(values)
    } catch {
      setError('Could not find data for that ZIP code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-gray-900 leading-tight">
          Is Dental Assisting the Right Career for You?
        </h1>
        <p className="text-gray-500 mt-2 text-sm">
          See salary data and job demand in your area — in seconds.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">First Name</label>
            <input
              name="firstName"
              value={values.firstName}
              onChange={handleChange}
              required
              placeholder="Jane"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">Last Name</label>
            <input
              name="lastName"
              value={values.lastName}
              onChange={handleChange}
              required
              placeholder="Doe"
              className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email Address</label>
          <input
            name="email"
            type="email"
            value={values.email}
            onChange={handleChange}
            required
            placeholder="jane@example.com"
            className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">ZIP Code</label>
          <input
            name="zipcode"
            value={values.zipcode}
            onChange={handleChange}
            required
            placeholder="90210"
            maxLength={5}
            pattern="\d{5}"
            className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {error && (
          <p className="text-red-500 text-xs">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-lg text-sm transition-colors duration-200"
        >
          {loading ? 'Looking up your area…' : 'See My Career Outlook →'}
        </button>

        <p className="text-center text-xs text-gray-400">
          No spam. We respect your privacy.
        </p>
      </form>
    </div>
  )
}
