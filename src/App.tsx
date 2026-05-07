import { useState, useCallback, useRef } from 'react'
import { HubSpotForm } from './components/HubSpotForm'
import { ResultsView } from './components/ResultsView'
import { lookupZipcode } from './services/zipcode'
import { getDentalAssistantData, type BLSData } from './services/bls'

const PORTAL_ID = import.meta.env.VITE_HUBSPOT_PORTAL_ID ?? ''
const FORM_ID   = import.meta.env.VITE_HUBSPOT_FORM_ID   ?? ''

// ── Dynamic apply URL ────────────────────────────────────────────────────────
// Priority:
//   1. ?apply=<full_url>  — explicit override in iframe src (testing / edge cases)
//   2. document.referrer  — auto-detects the parent site's domain + fixed path
//   3. VITE_APPLY_URL     — fallback default
const _params     = new URLSearchParams(window.location.search)
const APPLY_PATH  = import.meta.env.VITE_APPLY_PATH || '/how-to-apply-1/'

function resolveApplyUrl(): string {
  // 1. Explicit override via query param
  const explicit = _params.get('apply')
  if (explicit) return explicit

  // 2. Auto-detect parent domain from iframe referrer
  if (document.referrer) {
    try {
      const parentOrigin = new URL(document.referrer).origin
      return `${parentOrigin}${APPLY_PATH}`
    } catch { /* malformed referrer — fall through */ }
  }

  // 3. Env-var fallback (dev / standalone)
  return import.meta.env.VITE_APPLY_URL || 'https://zollege.com/apply'
}

const APPLY_URL    = resolveApplyUrl()
const IS_DEV_PREVIEW = _params.has('preview')

interface ResultState {
  name: string
  city: string
  state: string
  blsData: BLSData
}

export default function App() {
  const [showResults, setShowResults] = useState(IS_DEV_PREVIEW)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<ResultState | null>(
    IS_DEV_PREVIEW
      ? { name: 'Jane', city: 'Beverly Hills', state: 'CA', blsData: { nationalMeanWage: 44720, nationalEmployment: 793460, meanAnnualWage: 52770, employment: 110350, surveyYear: 2024, nationalProjectedGrowth: '7%', projectionPeriod: '2024–2034', nationalOpenings: 47700, countyName: 'Los Angeles County', medicalEstablishments: 8420, population: 10014009, pct65Plus: 14.8 } }
      : null
  )

  const resultRef = useRef<ResultState | null>(null)
  const hsSubmittedRef = useRef(false)

  const handleSubmitting = useCallback((data: {
    firstName: string; lastName: string; email: string; zipcode: string
  }) => {
    if (!data.zipcode) return
    setIsLoading(true)
    hsSubmittedRef.current = false
    resultRef.current = null

    ;(async () => {
      try {
        const zipcodeInfo = await lookupZipcode(data.zipcode)
        const blsData = await getDentalAssistantData(zipcodeInfo.stateAbbr, zipcodeInfo.lat, zipcodeInfo.lng)
        const r: ResultState = {
          name: data.firstName || 'there',
          city: zipcodeInfo.city,
          state: zipcodeInfo.stateAbbr,
          blsData,
        }
        resultRef.current = r
        setResult(r)
        if (hsSubmittedRef.current) setShowResults(true)
      } catch {
        setIsLoading(false)
      }
    })()
  }, [])

  const handleSubmitted = useCallback(() => {
    hsSubmittedRef.current = true
    if (resultRef.current) setShowResults(true)
  }, [])

  const handleReset = useCallback(() => {
    setShowResults(false)
    setIsLoading(false)
    setResult(null)
    resultRef.current = null
    hsSubmittedRef.current = false
  }, [])

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 sm:p-6"
      style={{ background: 'linear-gradient(135deg, #f0f4ff 0%, #e8f0fe 50%, #ede9fe 100%)' }}
    >
      {/* Results — full-width up to a comfortable max */}
      {showResults && result && (
        <div className="w-full max-w-[520px] sm:max-w-[680px]">
          <ResultsView
            name={result.name}
            city={result.city}
            state={result.state}
            blsData={result.blsData}
            applyUrl={APPLY_URL}
            onReset={handleReset}
          />
        </div>
      )}

      {/* Form — single column mobile, two-column desktop */}
      <div className={`w-full max-w-[480px] sm:max-w-[820px] ${showResults ? 'hidden' : ''}`}>
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden sm:flex sm:min-h-[460px]">

          {/* ── Left / Top: Header pitch ── */}
          <div
            className="px-8 pt-9 pb-8 sm:w-[380px] sm:flex-none sm:flex sm:flex-col sm:justify-center sm:px-10 sm:py-12"
            style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b5bdb 100%)' }}
          >
            <div className="inline-flex items-center gap-2 bg-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-full mb-5 backdrop-blur-sm w-fit">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              Free Career Outlook Report
            </div>
            <h1 className="text-2xl sm:text-[1.65rem] font-bold text-white leading-tight mb-3">
              Is Dental Assisting<br />Right for You?
            </h1>
            <p className="text-blue-200 text-sm leading-relaxed">
              Enter your ZIP code and see real salary data and job demand in your region.
            </p>

            {/* Desktop-only trust bullets */}
            <ul className="hidden sm:flex flex-col gap-3 mt-8">
              {[
                'Real BLS & Census Bureau data',
                'National, state & local outlook',
                'Results in seconds · No spam',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-blue-200 text-xs">
                  <svg className="w-4 h-4 text-emerald-400 flex-none" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* ── Right / Bottom: Form ── */}
          <div className="flex-1 flex flex-col justify-center">

            {/* Loading spinner */}
            {isLoading && (
              <div className="px-8 py-14 text-center">
                <div
                  className="w-14 h-14 mx-auto mb-5 rounded-2xl flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, #1e3a8a, #3b5bdb)' }}
                >
                  <svg className="w-7 h-7 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
                <p className="text-gray-800 font-semibold text-lg">Pulling data for your area…</p>
                <p className="text-gray-400 text-sm mt-1">Checking BLS workforce statistics</p>
              </div>
            )}

            {/* Form body — always in DOM so HubSpot can fire onFormSubmitted */}
            <div className={isLoading ? 'hidden' : 'px-8 py-8 sm:px-10 sm:py-10'}>
              {PORTAL_ID && FORM_ID ? (
                <HubSpotForm
                  portalId={PORTAL_ID}
                  formId={FORM_ID}
                  onSubmitting={handleSubmitting}
                  onSubmitted={handleSubmitted}
                />
              ) : (
                <div className="text-center py-6 text-gray-400 text-sm bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                  <p className="font-medium text-gray-700 mb-2">Configure your HubSpot form</p>
                  <p className="text-xs leading-relaxed">
                    Set <code className="bg-gray-100 px-1.5 py-0.5 rounded">VITE_HUBSPOT_PORTAL_ID</code><br />
                    and <code className="bg-gray-100 px-1.5 py-0.5 rounded">VITE_HUBSPOT_FORM_ID</code> in .env
                  </p>
                </div>
              )}
              <p className="text-center text-xs text-gray-400 mt-5">
                🔒 No spam, ever. We respect your privacy.
              </p>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
