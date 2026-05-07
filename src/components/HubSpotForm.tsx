import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    hbspt?: {
      forms: {
        create: (config: object) => void
      }
    }
  }
}

interface SubmittedData {
  firstName: string
  lastName: string
  email: string
  zipcode: string
}

interface Props {
  portalId: string
  formId: string
  onSubmitting: (data: SubmittedData) => void
  onSubmitted: () => void
}

function loadHubSpotScript(): Promise<void> {
  return new Promise((resolve) => {
    if (window.hbspt) { resolve(); return }
    const script = document.createElement('script')
    script.src = '//js.hsforms.net/forms/embed/v2.js'
    script.async = true
    script.onload = () => resolve()
    document.head.appendChild(script)
  })
}

// HubSpot renders fieldsets for hidden inputs that still consume flex gap space.
// This removes them from layout while keeping the inputs accessible for form submission.
function hideEmptyFieldsets(form: HTMLFormElement) {
  form.querySelectorAll<HTMLFieldSetElement>('fieldset').forEach((fs) => {
    const visibleInputs = fs.querySelectorAll('input:not([type="hidden"]), select, textarea')
    if (visibleInputs.length === 0) {
      fs.style.cssText = 'display:none!important'
    }
  })
}

export function HubSpotForm({ portalId, formId, onSubmitting, onSubmitted }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    if (mountedRef.current) return
    mountedRef.current = true

    loadHubSpotScript().then(() => {
      if (!containerRef.current || !window.hbspt) return

      window.hbspt.forms.create({
        region: 'na1',
        portalId,
        formId,
        target: '#hs-form-container',
        cssRequired: '',
        css: '',
        onFormReady() {
          // onFormReady fires before the DOM fully settles — use a small delay
          setTimeout(() => {
            const form = document.querySelector<HTMLFormElement>('#hs-form-container form')
            if (form) hideEmptyFieldsets(form)
          }, 50)
        },
        onFormSubmit() {
          // Read directly from the DOM — more reliable than the jQuery $form arg
          const form = document.querySelector<HTMLFormElement>('#hs-form-container form')
          const get = (name: string) =>
            form?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? ''

          const data = {
            firstName: get('firstname'),
            lastName: get('lastname'),
            email: get('email'),
            zipcode: get('zipcode'),
          }
          console.log('[widget] onFormSubmit captured:', data)
          onSubmitting(data)
        },
        onFormSubmitted() {
          onSubmitted()
        },
      })
    })
  }, [portalId, formId, onSubmitting, onSubmitted])

  return (
    <div
      id="hs-form-container"
      ref={containerRef}
      className="hs-form-wrapper"
    />
  )
}
