import type { BLSData } from '../services/bls'

interface Props {
  name: string
  city: string
  state: string
  blsData: BLSData
  applyUrl: string
  onReset: () => void
}

function fmt$(value: number | null): string {
  if (value === null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

function fmtN(value: number | null): string {
  if (value === null) return '—'
  return new Intl.NumberFormat('en-US').format(value)
}

// ── Section label ─────────────────────────────────────────────────────────
function SectionLabel({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-base leading-none">{icon}</span>
      <div>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest leading-none">{title}</p>
        <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
      </div>
    </div>
  )
}

// ── Cards ─────────────────────────────────────────────────────────────────
function HeroCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl px-5 py-4" style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b5bdb 100%)' }}>
      <p className="text-blue-200 text-xs font-semibold uppercase tracking-widest mb-1">{label}</p>
      <p className="text-4xl font-bold text-white">{value}</p>
      <p className="text-blue-300 text-xs mt-1">{sub}</p>
    </div>
  )
}

function MiniCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3.5 flex-1 min-w-0">
      <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest mb-1 leading-tight">{label}</p>
      <p className="text-xl font-bold text-gray-900 truncate">{value}</p>
      <p className="text-gray-400 text-xs mt-0.5 leading-snug">{sub}</p>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────
export function ResultsView({ name, city, state, blsData, applyUrl, onReset }: Props) {
  const hasCensus = blsData.countyName !== null

  return (
    <div className="bg-white rounded-3xl shadow-xl overflow-hidden">

      {/* ── Header ── */}
      <div className="px-8 pt-8 pb-7 sm:px-10" style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b5bdb 100%)' }}>
        <div className="inline-flex items-center gap-1.5 bg-emerald-400/20 text-emerald-300 text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
          <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
          {city}, {state}
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-white leading-snug">
          {name}, your Dental<br />Assistant outlook is strong
        </h2>
        <p className="text-blue-200 text-sm mt-2">
          Real data from BLS &amp; Census · {blsData.surveyYear} survey year
        </p>
      </div>

      {/* ── Body: single column mobile, two-column desktop ── */}
      <div className="px-7 pt-6 pb-2 sm:px-8 sm:grid sm:grid-cols-2 sm:gap-x-8 space-y-6 sm:space-y-0">

        {/* ── LEFT COLUMN on desktop ── */}
        <div className="space-y-6">

          {/* Tier 1: National */}
          <div>
            <SectionLabel icon="🇺🇸" title="National Picture" subtitle="United States · BLS OEWS" />
            <div className="grid grid-cols-2 gap-3">
              <MiniCard
                label="Avg. Salary"
                value={fmt$(blsData.nationalMeanWage)}
                sub="National mean annual wage"
              />
              <MiniCard
                label="Employed Nationwide"
                value={fmtN(blsData.nationalEmployment)}
                sub={`Total DAs in U.S. (${blsData.surveyYear})`}
              />
              <MiniCard
                label="Projected Growth"
                value={blsData.nationalProjectedGrowth}
                sub={`${blsData.projectionPeriod}`}
              />
              <MiniCard
                label="Annual Openings"
                value={fmtN(blsData.nationalOpenings)}
                sub="Avg. openings per year"
              />
            </div>
          </div>

          {/* Divider — only on mobile (desktop uses column gap) */}
          <div className="border-t border-gray-100 sm:hidden" />

        </div>

        {/* ── RIGHT COLUMN on desktop ── */}
        <div className="space-y-6">

          {/* Tier 2: State */}
          <div>
            <SectionLabel icon="📍" title={`In ${state}`} subtitle={`${state} · BLS OEWS ${blsData.surveyYear}`} />
            <div className="space-y-3">
              <HeroCard
                label={`Avg. Annual Salary · ${state}`}
                value={fmt$(blsData.meanAnnualWage)}
                sub="State mean annual wage (BLS OEWS)"
              />
              <MiniCard
                label={`DAs Employed in ${state}`}
                value={fmtN(blsData.employment)}
                sub={`${state} workforce (${blsData.surveyYear})`}
              />
            </div>
          </div>

          {/* Tier 3: Local */}
          {hasCensus && (
            <>
              <div className="border-t border-gray-100" />
              <div>
                <SectionLabel icon="🏥" title="Near You" subtitle={`${blsData.countyName} · Census Bureau`} />
                <div className="grid grid-cols-2 gap-3">
                  <MiniCard
                    label="Dental Offices"
                    value={fmtN(blsData.medicalEstablishments)}
                    sub="Dental offices nearby"
                  />
                  <MiniCard
                    label="Local Population"
                    value={fmtN(blsData.population)}
                    sub={blsData.pct65Plus !== null ? `${blsData.pct65Plus}% aged 65+` : 'Census ACS 2023'}
                  />
                </div>
              </div>
            </>
          )}

          {/* Mobile-only divider before CTA */}
          <div className="border-t border-gray-100 sm:hidden" />

        </div>
      </div>

      {/* ── CTA ── */}
      <div className="px-7 pb-7 pt-4 sm:px-8 sm:pb-8">
        <div className="bg-blue-50 border border-blue-100 rounded-2xl px-6 py-5 mb-5">
          <p className="text-sm font-semibold text-blue-900 mb-1.5">
            Fast-track your career in under a year
          </p>
          <p className="text-xs text-blue-700 leading-relaxed">
            Zollege's Dental Assistant program gets you job-ready quickly — with hands-on training and career placement support.
          </p>
        </div>

        <a
          href={applyUrl}
          target="_parent"
          className="flex items-center justify-center gap-2 w-full text-white font-bold py-4 rounded-2xl text-sm transition-all duration-200 hover:opacity-90 active:scale-[0.99]"
          style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b5bdb 100%)' }}
        >
          Apply to Zollege's DA Program
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </a>

        <button onClick={onReset} className="block w-full text-center text-gray-400 hover:text-gray-600 text-xs mt-4 transition-colors py-1">
          ← Search a different ZIP code
        </button>

        <p className="text-center text-gray-300 text-xs mt-3">
          BLS OEWS {blsData.surveyYear} · Census ACS 2023 · Census CBP 2022
        </p>
      </div>

    </div>
  )
}
