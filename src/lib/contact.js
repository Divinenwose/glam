export const DEFAULT_EMAIL = 'hairliumglam@gmail.com'

/** Digits only, in international form, for a wa.me link. 0803 123 4567 becomes 2348031234567. */
export function whatsappDigits(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0') && d.length === 11) d = `234${d.slice(1)}`
  return d.length >= 10 ? d : ''
}

/** A link that opens WhatsApp with a ready-written message. Empty if there is no valid number. */
export function whatsappUrl(raw, text = '') {
  const d = whatsappDigits(raw)
  if (!d) return ''
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
