import { useState } from 'react'
import ProductImage from './ProductImage'
import { whatsappLink } from './siteSettings'

export default function SiteSettingsEditor({ settings, loadError, onSave }) {
  const [draft, setDraft] = useState(() => structuredClone(settings))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const update = patch => { setDraft(current => ({ ...current, ...patch })); setSaved(false) }
  const updateSlide = (index, key, value) => { setDraft(current => ({ ...current, slides: current.slides.map((slide, position) => position === index ? { ...slide, [key]: value } : slide) })); setSaved(false) }
  return <section className="adminPanel siteSettingsPanel" id="admin-site-settings" aria-labelledby="site-settings-title" tabIndex={-1}>
    <header className="ordersHeading"><div><p className="eyebrow">Votre site, à votre image</p><h2 id="site-settings-title">Accueil & contacts</h2><p>Modifiez les trois visuels, leurs textes et vos coordonnées. Les changements s’appliquent après enregistrement, sans recharger la page.</p></div></header>
    {loadError && <p className="formError" role="alert">{loadError}</p>}
    <form className="siteSettingsForm" onSubmit={async event => {
      event.preventDefault(); setSaving(true); setError(''); setSaved(false)
      try { await onSave(draft); setSaved(true) } catch (failure) { setError(failure.message || 'Enregistrement impossible. Réessayez.') }
      finally { setSaving(false) }
    }}>
      <fieldset disabled={saving || Boolean(loadError)} className="siteSettingsFields"><legend>Nous contacter</legend><div className="settingsContactGrid"><label className="editorField">Numéro WhatsApp<input required type="tel" maxLength={30} value={draft.whatsapp} onChange={event => update({ whatsapp: event.target.value })} placeholder="0684304257" /></label><label className="editorField">Email<input required type="email" maxLength={160} value={draft.email} onChange={event => update({ email: event.target.value })} /></label><label className="editorField">Lien Instagram<input required type="url" value={draft.instagram} onChange={event => update({ instagram: event.target.value })} /></label></div><a className="settingsContactPreview" href={whatsappLink(draft.whatsapp) || undefined} target="_blank" rel="noopener noreferrer">Vérifier le lien WhatsApp ↗</a></fieldset>
      <fieldset disabled={saving || Boolean(loadError)} className="siteSettingsFields"><legend>Bandeau en haut du site</legend><div className="settingsAnnouncementGrid">{draft.announcements.map((text, index) => <label key={index} className="editorField">Message {index + 1}<input required maxLength={90} value={text} onChange={event => update({ announcements: draft.announcements.map((item, position) => position === index ? event.target.value : item) })} /></label>)}</div></fieldset>
      <div className="settingsSlideGrid">{draft.slides.map((slide, index) => <fieldset disabled={saving || Boolean(loadError)} className="settingsSlide" key={index}><legend>Image {index + 1} du carrousel</legend><div className="settingsImagePreview"><ProductImage key={slide.src} images={[slide.src]} alt={slide.alt} /></div><label className="editorField">Lien direct de l’image<input required value={slide.src} onChange={event => updateSlide(index, 'src', event.target.value)} placeholder="https://res.cloudinary.com/…" /></label><p className="settingsFieldHint">Utilisez un lien public direct et des images au format 4:5 (1200 × 1500 px conseillé). Les images sont affichées sans recadrage.</p>{Object.entries({ alt: ['Description de l’image', 160], tag: ['Petite phrase au-dessus du titre', 40], title: ['Titre — première ligne', 40], accent: ['Titre — deuxième ligne', 40], text: ['Paragraphe', 200], cta: ['Texte du bouton', 30] }).map(([key, [label, max]]) => <label className="editorField" key={key}>{label}{key === 'text' ? <textarea required maxLength={max} rows={3} value={slide[key]} onChange={event => updateSlide(index, key, event.target.value)} /> : <input required maxLength={max} value={slide[key]} onChange={event => updateSlide(index, key, event.target.value)} />}<small className="settingsCharacterCount">{slide[key].length}/{max}</small></label>)}<label className="editorField">Destination du bouton<select value={slide.href} onChange={event => updateSlide(index, 'href', event.target.value)}><option value="#produits">Produits</option><option value="#collections">Collections</option><option value="/packs">Packs</option><option value="/a-propos">À propos</option><option value="/reclamation">Réclamation</option></select></label></fieldset>)}</div>
      {error && <p className="formError" role="alert">{error}</p>}{saved && <p className="formSuccess" role="status">Modifications enregistrées et appliquées au site.</p>}
      <button className="primaryBtn settingsSave" type="submit" disabled={saving || Boolean(loadError)}>{saving ? 'Enregistrement…' : 'Enregistrer l’accueil et les contacts'}</button>
    </form>
  </section>
}
