export interface ZipcodeInfo {
  city: string
  state: string
  stateAbbr: string
  lat: string
  lng: string
}

export async function lookupZipcode(zipcode: string): Promise<ZipcodeInfo> {
  const res = await fetch(`https://api.zippopotam.us/us/${zipcode}`)
  if (!res.ok) throw new Error('Invalid ZIP code')

  const data = await res.json()
  const place = data.places[0]
  return {
    city:      place['place name'],
    state:     place.state,
    stateAbbr: place['state abbreviation'],
    lat:       place.latitude,
    lng:       place.longitude,
  }
}
