interface Env {
  BLS_API_KEY: string
  CENSUS_API_KEY: string
}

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
// OEWS is released each May for the prior survey year.
// Try currentYear-1 first, fall back to currentYear-2.
// Series IDs: OEUN = national, OEUS{fips} = state
// 000000000000 = all industries, 031909101 = employment, 031909104 = mean annual wage
async function fetchBLS(stateFips: string, apiKey: string) {
  const natWageId    = 'OEUN000000000000031909104'  // national mean annual wage
  const natEmpId     = 'OEUN000000000000031909101'  // national total employment
  const stateWageId  = `OEUS${stateFips}0000000000031909104`
  const stateEmpId   = `OEUS${stateFips}0000000000031909101`
  const currentYear  = new Date().getFullYear()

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

    const hasSomeData = json.Results?.series.some(s => s.data.length > 0)
    if (json.status === 'REQUEST_SUCCEEDED' && hasSomeData) {
      const vals: Record<string, number | null> = {}
      for (const s of json.Results!.series) {
        const d = s.data[0]
        vals[s.seriesID] = d ? parseFloat(d.value.replace(/,/g, '')) : null
      }
      return {
        nationalMeanWage: vals[natWageId]   ?? null,
        nationalEmployment: vals[natEmpId]  ?? null,
        meanAnnualWage:   vals[stateWageId] ?? null,
        employment:       vals[stateEmpId]  ?? null,
        surveyYear: year,
      }
    }
  }
  return { nationalMeanWage: null, nationalEmployment: null, meanAnnualWage: null, employment: null, surveyYear: new Date().getFullYear() - 1 }
}

// ── FCC Block API: lat/lng → county FIPS + name (no key required) ────────────
async function fetchCounty(lat: string, lng: string): Promise<{ stateFips: string; countyFips: string; countyName: string } | null> {
  try {
    const url  = `https://geo.fcc.gov/api/census/block/find?latitude=${lat}&longitude=${lng}&format=json`
    const json = await (await fetch(url)).json() as {
      status: string
      County?: { FIPS: string; name: string }
    }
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
    const url = `https://api.census.gov/data/2022/cbp?get=ESTAB&for=county:${countyFips}&in=state:${stateFips}&NAICS2017=6212&key=${apiKey}`
    const res  = await fetch(url)
    const json = await res.json() as string[][]
    // Response: [["ESTAB","county","state"], ["847","201","48"]]
    const row  = json[1]
    return row ? parseInt(row[0], 10) : null
  } catch { return null }
}

// ── Census ACS: population + 65+ breakdown ───────────────────────────────────
// B01001: Sex by Age (5-year ACS)
// Variables: total pop + male 65+ (020–025) + female 65+ (044–049)
async function fetchACS(stateFips: string, countyFips: string, apiKey: string) {
  try {
    const vars = [
      'B01001_001E',                                              // total population
      'B01001_020E','B01001_021E','B01001_022E',                  // male 65–74
      'B01001_023E','B01001_024E','B01001_025E',                  // male 75+
      'B01001_044E','B01001_045E','B01001_046E',                  // female 65–74
      'B01001_047E','B01001_048E','B01001_049E',                  // female 75+
    ].join(',')

    const url  = `https://api.census.gov/data/2023/acs/acs5?get=${vars}&for=county:${countyFips}&in=state:${stateFips}&key=${apiKey}`
    const res  = await fetch(url)
    const json = await res.json() as string[][]

    const headers = json[0]
    const row     = json[1]
    if (!row) return { population: null, pct65Plus: null }

    const get = (name: string) => parseInt(row[headers.indexOf(name)] ?? '0', 10)

    const total = get('B01001_001E')
    const over65 =
      get('B01001_020E') + get('B01001_021E') + get('B01001_022E') +
      get('B01001_023E') + get('B01001_024E') + get('B01001_025E') +
      get('B01001_044E') + get('B01001_045E') + get('B01001_046E') +
      get('B01001_047E') + get('B01001_048E') + get('B01001_049E')

    return {
      population: total || null,
      pct65Plus:  total > 0 ? parseFloat(((over65 / total) * 100).toFixed(1)) : null,
    }
  } catch { return { population: null, pct65Plus: null } }
}

// ── Handler ──────────────────────────────────────────────────────────────────
export async function onRequest(context: { request: Request; env: Env }) {
  const url   = new URL(context.request.url)
  const state = url.searchParams.get('state')?.toUpperCase()
  const lat   = url.searchParams.get('lat') ?? ''
  const lng   = url.searchParams.get('lng') ?? ''

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET',
    'Content-Type': 'application/json',
  }

  if (!state || !STATE_FIPS[state]) {
    return new Response(JSON.stringify({ error: 'Invalid state' }), { status: 400, headers: corsHeaders })
  }

  const stateFips   = STATE_FIPS[state]
  const blsKey      = context.env.BLS_API_KEY    ?? ''
  const censusKey   = context.env.CENSUS_API_KEY ?? ''

  // Step 1 — BLS + county lookup in parallel
  const [blsData, countyInfo] = await Promise.all([
    fetchBLS(stateFips, blsKey),
    lat && lng ? fetchCounty(lat, lng) : Promise.resolve(null),
  ])

  // Step 2 — Census (CBP + ACS) in parallel, only if we have county FIPS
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
    nationalOpenings:        47700,   // BLS Employment Projections 2024–2034
    countyName,
    ...censusData,
  }

  return new Response(JSON.stringify(response), {
    headers: { ...corsHeaders, 'Cache-Control': 'public, max-age=86400' },
  })
}
