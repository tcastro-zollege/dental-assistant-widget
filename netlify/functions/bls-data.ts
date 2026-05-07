import type { Handler } from '@netlify/functions'

// ── State FIPS ──────────────────────────────────────────────────────────────
const STATE_FIPS: Record<string, string> = {
  AL: '01', AK: '02', AZ: '04', AR: '05', CA: '06', CO: '08', CT: '09',
  DE: '10', FL: '12', GA: '13', HI: '15', ID: '16', IL: '17', IN: '18',
  IA: '19', KS: '20', KY: '21', LA: '22', ME: '23', MD: '24', MA: '25',
  MI: '26', MN: '27', MS: '28', MO: '29', MT: '30', NE: '31', NV: '32',
  NH: '33', NJ: '34', NM: '35', NY: '36', NC: '37', ND: '38', OH: '39',
  OK: '40', OR: '41', PA: '42', RI: '44', SC: '45', SD: '46', TN: '47',
  TX: '48', UT: '49', VT: '50', VA: '51', WA: '53', WV: '54', WI: '55',
  WY: '56', DC: '11',
}

// ── BLS OEWS ────────────────────────────────────────────────────────────────
async function fetchBLS(stateFips: string, apiKey: string) {
  const natWageId   = 'OEUN000000000000031909104'
  const natEmpId    = 'OEUN000000000000031909101'
  const stateWageId = `OEUS${stateFips}0000000000031909104`
  const stateEmpId  = `OEUS${stateFips}0000000000031909101`
  const currentYear = new Date().getFullYear()

  for (const year of [currentYear - 1, currentYear - 2]) {
    const body: Record<string, unknown> = {
      seriesid:  [natWageId, natEmpId, stateWageId, stateEmpId],
      startyear: String(year),
      endyear:   String(year),
    }
    if (apiKey) body.registrationkey = apiKey

    const res  = await fetch('https://api.bls.gov/publicAPI/v2/timeseries/data/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    const json = await res.json() as {
      status: string
      Results?: { series: Array<{ seriesID: string; data: Array<{ value: string }> }> }
    }

    if (json.status === 'REQUEST_SUCCEEDED' && json.Results?.series.some(s => s.data.length > 0)) {
      const vals: Record<string, number | null> = {}
      for (const s of json.Results!.series) {
        const d = s.data[0]
        vals[s.seriesID] = d ? parseFloat(d.value.replace(/,/g, '')) : null
      }
      return {
        nationalMeanWage:   vals[natWageId]   ?? null,
        nationalEmployment: vals[natEmpId]    ?? null,
        meanAnnualWage:     vals[stateWageId] ?? null,
        employment:         vals[stateEmpId]  ?? null,
        surveyYear: year,
      }
    }
  }
  return { nationalMeanWage: null, nationalEmployment: null, meanAnnualWage: null, employment: null, surveyYear: new Date().getFullYear() - 1 }
}

// ── FCC Block API: lat/lng → county FIPS + name ──────────────────────────────
async function fetchCounty(lat: string, lng: string) {
  try {
    const url  = `https://geo.fcc.gov/api/census/block/find?latitude=${lat}&longitude=${lng}&format=json`
    const json = await (await fetch(url)).json() as { status: string; County?: { FIPS: string; name: string } }
    if (json.status !== 'OK' || !json.County) return null
    return {
      stateFips:  json.County.FIPS.slice(0, 2),
      countyFips: json.County.FIPS.slice(2),
      countyName: json.County.name,
    }
  } catch { return null }
}

// ── Census CBP: dental establishments in county ─────────────────────────────
// NAICS 6212 = Offices of Dentists
async function fetchCBP(stateFips: string, countyFips: string, apiKey: string): Promise<number | null> {
  try {
    const url  = `https://api.census.gov/data/2022/cbp?get=ESTAB&for=county:${countyFips}&in=state:${stateFips}&NAICS2017=6212&key=${apiKey}`
    const json = await (await fetch(url)).json() as string[][]
    return json[1] ? parseInt(json[1][0], 10) : null
  } catch { return null }
}

// ── Census ACS: population + 65+ breakdown ───────────────────────────────────
async function fetchACS(stateFips: string, countyFips: string, apiKey: string) {
  try {
    const vars = [
      'B01001_001E',
      'B01001_020E','B01001_021E','B01001_022E','B01001_023E','B01001_024E','B01001_025E',
      'B01001_044E','B01001_045E','B01001_046E','B01001_047E','B01001_048E','B01001_049E',
    ].join(',')
    const url  = `https://api.census.gov/data/2023/acs/acs5?get=${vars}&for=county:${countyFips}&in=state:${stateFips}&key=${apiKey}`
    const json = await (await fetch(url)).json() as string[][]
    const hdrs = json[0]; const row = json[1]
    if (!row) return { population: null, pct65Plus: null }
    const get   = (n: string) => parseInt(row[hdrs.indexOf(n)] ?? '0', 10)
    const total = get('B01001_001E')
    const over65 =
      get('B01001_020E') + get('B01001_021E') + get('B01001_022E') +
      get('B01001_023E') + get('B01001_024E') + get('B01001_025E') +
      get('B01001_044E') + get('B01001_045E') + get('B01001_046E') +
      get('B01001_047E') + get('B01001_048E') + get('B01001_049E')
    return { population: total || null, pct65Plus: total > 0 ? parseFloat(((over65 / total) * 100).toFixed(1)) : null }
  } catch { return { population: null, pct65Plus: null } }
}

// ── Netlify Handler ───────────────────────────────────────────────────────────
const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type':                 'application/json',
}

export const handler: Handler = async (event) => {
  // CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders, body: '' }
  }

  const state = event.queryStringParameters?.state?.toUpperCase() ?? ''
  const lat   = event.queryStringParameters?.lat ?? ''
  const lng   = event.queryStringParameters?.lng ?? ''

  if (!state || !STATE_FIPS[state]) {
    return { statusCode: 400, headers: corsHeaders, body: JSON.stringify({ error: 'Invalid state' }) }
  }

  const stateFips  = STATE_FIPS[state]
  const blsKey     = process.env.BLS_API_KEY    ?? ''
  const censusKey  = process.env.CENSUS_API_KEY ?? ''

  // Step 1 — BLS + county lookup in parallel
  const [blsData, countyInfo] = await Promise.all([
    fetchBLS(stateFips, blsKey),
    lat && lng ? fetchCounty(lat, lng) : Promise.resolve(null),
  ])

  // Step 2 — Census (CBP + ACS) in parallel
  let censusData = { medicalEstablishments: null as number | null, population: null as number | null, pct65Plus: null as number | null }
  let countyName: string | null = null

  if (countyInfo) {
    countyName = countyInfo.countyName
    const [estab, acs] = await Promise.all([
      fetchCBP(countyInfo.stateFips, countyInfo.countyFips, censusKey),
      fetchACS(countyInfo.stateFips, countyInfo.countyFips, censusKey),
    ])
    censusData = { medicalEstablishments: estab, ...acs }
  }

  const response = {
    ...blsData,
    nationalProjectedGrowth: '7%',
    projectionPeriod:        '2024–2034',
    nationalOpenings:        47700,
    countyName,
    ...censusData,
  }

  return {
    statusCode: 200,
    headers: { ...corsHeaders, 'Cache-Control': 'public, max-age=86400' },
    body: JSON.stringify(response),
  }
}
