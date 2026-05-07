export interface BLSData {
  // BLS OEWS — national level
  nationalMeanWage: number | null
  nationalEmployment: number | null
  nationalProjectedGrowth: string
  projectionPeriod: string
  nationalOpenings: number
  // BLS OEWS — state level
  meanAnnualWage: number | null
  employment: number | null
  surveyYear: number
  // Census — county level (null when geocoder can't resolve the ZIP)
  countyName: string | null
  medicalEstablishments: number | null   // CBP NAICS 6212
  population: number | null              // ACS total pop
  pct65Plus: number | null               // ACS % aged 65+
}

export async function getDentalAssistantData(
  stateAbbr: string,
  lat: string,
  lng: string,
): Promise<BLSData> {
  const res = await fetch(`/api/bls-data?state=${stateAbbr}&lat=${lat}&lng=${lng}`)
  if (!res.ok) throw new Error('BLS API error')
  return res.json()
}
