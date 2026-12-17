import { heroSlides } from './heroSlides.js'

export const defaultSiteSettings = {
  whatsapp: '0684304257',
  email: 'vynoora@gmail.com',
  instagram: 'https://www.instagram.com/vynoora_official?vrfl=MTRzNTQxbmFucmRzYg==',
  announcements: ['✦ Découvrez notre sélection unique', 'Livraison gratuite partout au Maroc', '✦ Paiement à la livraison', 'Commandez dès maintenant'],
  slides: heroSlides.map(slide => ({ ...slide })),
}

export function whatsappLink(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 10 && digits.startsWith('0')) digits = `212${digits.slice(1)}`
  return /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}` : ''
}

export function validateSiteSettings(input) {
  const whatsapp = String(input.whatsapp || '').trim()
  if (whatsapp.length > 30 || !/^[+\d\s().-]+$/.test(whatsapp) || !whatsappLink(whatsapp)) throw new Error('Renseignez un numéro WhatsApp valide, par exemple 0684304257.')
  const email = String(input.email || '').trim()
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Renseignez une adresse email valide.')
  let instagram
  try { instagram = new URL(input.instagram) } catch { throw new Error('Renseignez un lien Instagram valide.') }
  if (instagram.href.length > 2048 || instagram.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(instagram.hostname) || instagram.username || instagram.password) throw new Error('Utilisez un lien HTTPS vers instagram.com.')
  if (!Array.isArray(input.slides) || input.slides.length !== 3) throw new Error('Le carrousel doit contenir trois images.')
  const limits = { tag: 40, title: 40, accent: 40, text: 200, cta: 30, alt: 160 }
  const slides = input.slides.map((slide, index) => {
    const result = { layout: 'split' }
    for (const [key, limit] of Object.entries(limits)) {
      result[key] = typeof slide[key] === 'string' ? slide[key].trim() : ''
      if (!result[key] || result[key].length > limit) throw new Error(`Image ${index + 1} : vérifiez les textes et leur longueur maximale.`)
    }
    result.src = String(slide.src || '').trim()
    if (result.src.length > 2048) throw new Error(`Image ${index + 1} : le lien est trop long.`)
    if (!/^\/(?!\/)[^\s]+$/.test(result.src)) {
      let url
      try { url = new URL(result.src) } catch { throw new Error(`Image ${index + 1} : lien d’image invalide.`) }
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error(`Image ${index + 1} : utilisez un lien direct HTTP ou HTTPS.`)
    }
    result.href = slide.href
    if (!['#produits', '#collections', '/packs', '/a-propos', '/reclamation'].includes(result.href)) throw new Error('Destination du bouton non autorisée.')
    return result
  })
  if (!Array.isArray(input.announcements) || input.announcements.length !== 4) throw new Error('Renseignez les quatre messages du bandeau.')
  const announcements = input.announcements.map(text => String(text).trim())
  if (announcements.some(text => !text || text.length > 90)) throw new Error('Chaque message du bandeau doit contenir entre 1 et 90 caractères.')
  return { whatsapp, email, instagram: instagram.href, announcements, slides }
}
