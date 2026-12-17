import { useState } from 'react'
import { complaintStatuses } from './complaints'
import { matchesOrder, phoneLink } from './orderManagement'
import { faqs } from './storeData'

const empty = { name: '', phone: '', city: '', address: '', productName: '', message: '' }

function FormIcon({ type }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{type === 'person' ? <><circle cx="12" cy="7" r="3" /><path d="M5 21v-3a7 7 0 0 1 14 0v3" /></> : type === 'pin' ? <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2" /></> : type === 'box' ? <><path d="m12 3 9 5v9l-9 5-9-5V8Zm0 10 9-5M12 13 3 8m9 5v9M7 5.8l10 5.6" /></> : <path d="M21 4H3v14h5l4 4v-4h9Z" />}</svg>
}

export function ComplaintPage({ products, onSubmit }) {
  const [form, setForm] = useState(empty)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState('')
  const field = (name, label, placeholder, maxLength, extra = {}) => <label className="complaintField">{label} <span aria-hidden="true">*</span><input required name={name} maxLength={maxLength} placeholder={placeholder} value={form[name]} onChange={event => setForm(current => ({ ...current, [name]: event.target.value }))} {...extra} /></label>
  return <main className="section complaintPage">
    <header className="complaintPageIntro"><p className="eyebrow">À votre écoute</p><h1>Un souci ?<br /><em>Parlons-en.</em></h1><p>Un problème avec votre produit ou votre commande ? Décrivez votre demande, notre équipe prendra contact avec vous.</p></header>
    <form className="complaintForm" onSubmit={async event => {
      event.preventDefault(); setSending(true); setError(''); setReceipt('')
      try { const result = await onSubmit(form); setReceipt(result.id); setForm(empty) }
      catch (failure) { setError(failure.message || 'Envoi impossible. Vos informations sont conservées, veuillez réessayer.') }
      finally { setSending(false) }
    }}>
      <div className="complaintFormHeading"><h2>Envoyer une réclamation</h2><p>Les champs marqués d’un * sont obligatoires.</p></div>
      <aside className="complaintReturnNote" aria-labelledby="complaint-return-title"><h3 id="complaint-return-title">Vous souhaitez retourner un produit ?</h3><p>{faqs.find(item => item.question === 'Puis-je retourner un produit ?')?.answer}</p><a href="/conditions">Consulter les conditions de retour <span aria-hidden="true">↗</span></a></aside>
      <fieldset disabled={sending}><legend><FormIcon type="person" />Informations personnelles</legend><div className="complaintFieldGrid">{field('name', 'Nom complet', 'Votre nom complet', 120, { autoComplete: 'name' })}{field('phone', 'Téléphone', '06XXXXXXXX', 30, { type: 'tel', autoComplete: 'tel', minLength: 9, title: 'Votre numéro de téléphone, par exemple 0612345678' })}</div></fieldset>
      <fieldset disabled={sending}><legend><FormIcon type="pin" />Localisation</legend><div className="complaintFieldGrid complaintAddressGrid">{field('city', 'Ville', 'Ex. : Casablanca', 120, { autoComplete: 'address-level2' })}{field('address', 'Adresse exacte', 'Quartier, rue, numéro…', 400, { autoComplete: 'street-address' })}</div></fieldset>
      <fieldset disabled={sending}><legend><FormIcon type="box" />Détails du produit</legend>{field('productName', 'Nom du produit', 'Ex. : Vynoora Collagen Marin', 200, { list: 'complaint-products' })}<datalist id="complaint-products">{products.map(product => <option key={product.id} value={product.name} />)}</datalist></fieldset>
      <fieldset disabled={sending}><legend><FormIcon type="message" />Votre message</legend><label className="complaintField">Description du problème <span aria-hidden="true">*</span><textarea required name="message" maxLength={4000} rows={5} placeholder="Décrivez le problème rencontré avec votre produit ou votre commande…" value={form.message} onChange={event => setForm({ ...form, message: event.target.value })} /></label></fieldset>
      <p className="complaintPrivacy">Vos coordonnées sont utilisées pour traiter votre réclamation et vous recontacter.</p>
      {error && <p className="formError" role="alert">{error}</p>}
      {receipt && <div className="complaintReceipt" role="status"><strong>Votre réclamation a bien été reçue.</strong><p>Notre équipe vous contactera au numéro indiqué.</p><span>Référence : {receipt.slice(0, 8).toUpperCase()}</span></div>}
      <button className="primaryBtn complaintSubmit" type="submit" disabled={sending}>{sending ? 'Envoi en cours…' : 'Envoyer la demande'}<span aria-hidden="true">↗</span></button>
    </form>
  </main>
}

export function AdminComplaints({ complaints, loadError, onStatusChange }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const visible = complaints.filter(item => (filter === 'all' || filter === item.status) && matchesOrder(item, query)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  return <section className="adminPanel ordersPanel complaintsPanel" aria-labelledby="complaints-title"><div className="ordersHeading"><div><p className="eyebrow">Service client</p><h2 id="complaints-title">Réclamations <span>{complaints.length}</span></h2><p>Les nouvelles demandes apparaissent en premier.</p></div><span className="ordersPayment">{complaints.filter(item => item.status === 'new').length} nouvelle(s)</span></div>
    <div className="ordersToolbar"><label>Rechercher un client<input type="search" value={query} placeholder="Nom ou numéro de téléphone…" onChange={event => setQuery(event.target.value)} /></label><label>État de la réclamation<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">Tous les états</option>{Object.entries(complaintStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    {(loadError || error) && <p className="formError" role="alert">{error || loadError}</p>}{notice && <p className="formSuccess" role="status">{notice}</p>}
    <p className="ordersResultCount">{visible.length} réclamation(s) affichée(s)</p>
    {!visible.length && !loadError && <div className="ordersEmpty">{complaints.length ? 'Aucune réclamation ne correspond à votre recherche.' : 'Aucune réclamation pour le moment.'}</div>}
    <div className="orderCards">{visible.map(item => <article className="orderCard" key={item.id} aria-label={`Réclamation de ${item.name}`}><header className="orderCardHeader"><div><span className="orderReference">Réclamation #{item.id.slice(0, 8).toUpperCase()}</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('fr-MA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca' })}</time></div><span className={`orderBadge status-${item.status === 'resolved' ? 'delivered' : item.status === 'in_progress' ? 'confirmed' : 'new'}`}>{complaintStatuses[item.status] || item.status}</span></header>
      <div className="orderCardBody"><section className="orderClient"><h3>Coordonnées du client</h3><strong className="orderCustomerName">{item.name}</strong><a className="orderPhone" href={`tel:${phoneLink(item.phone)}`}>{item.phone}</a><dl><div><dt>Ville</dt><dd>{item.city}</dd></div><div><dt>Adresse</dt><dd>{item.address}</dd></div></dl><a className="orderCall" href={`tel:${phoneLink(item.phone)}`}>↗ Appeler le client</a></section><section className="orderProduct"><h3>Produit concerné</h3><strong>{item.productName}</strong><h3 className="complaintMessageLabel">Description du problème</h3><p className="complaintMessage">{item.message}</p></section></div>
      <footer className="orderCardFooter"><label>Suivi de la réclamation<select disabled={Boolean(busy)} value={item.status} aria-label={`État de la réclamation de ${item.name}`} onChange={async event => { const status = event.target.value; setBusy(item.id); setError(''); setNotice(''); try { await onStatusChange(item, status); setNotice('État de la réclamation enregistré.') } catch (failure) { setError(failure.message || 'Mise à jour impossible.') } finally { setBusy('') } }}>{Object.entries(complaintStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{busy === item.id && <span role="status">Enregistrement…</span>}</footer></article>)}</div>
  </section>
}
