interface LeadData {
  firstName: string
  lastName: string
  email: string
  zipcode: string
  city: string
  state: string
}

const HUBSPOT_PORTAL_ID = import.meta.env.VITE_HUBSPOT_PORTAL_ID
const HUBSPOT_FORM_ID = import.meta.env.VITE_HUBSPOT_FORM_ID

export async function submitLead(lead: LeadData): Promise<void> {
  if (!HUBSPOT_PORTAL_ID || !HUBSPOT_FORM_ID) {
    console.warn('HubSpot credentials not configured')
    return
  }

  const fields = [
    { name: 'firstname', value: lead.firstName },
    { name: 'lastname', value: lead.lastName },
    { name: 'email', value: lead.email },
    { name: 'zip', value: lead.zipcode },
    { name: 'city', value: lead.city },
    { name: 'state', value: lead.state },
  ]

  await fetch(
    `https://api.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${HUBSPOT_FORM_ID}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields,
        context: { pageUri: window.location.href, pageName: document.title },
      }),
    }
  )
}
