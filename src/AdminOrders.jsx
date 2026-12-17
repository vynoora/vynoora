import { useState } from 'react'
import { matchesOrder, orderStatuses, phoneLink } from './orderManagement'
import { orderAmounts } from './purchase'

const money = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 2 })
const date = value => {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? 'Date non renseignée' : parsed.toLocaleString('fr-MA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca' })
}

export default function AdminOrders({ orders, onStatusChange, onDelete }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(null)
  const visible = orders.filter(order => (filter === 'all' || order.status === filter) && matchesOrder(order, query))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  const perform = async (order, action) => {
    setBusy(order.id); setError(''); setNotice('')
    try {
      if (action === 'delete') { await onDelete(order); setDeleting(null); setNotice('Commande supprimée.') }
      else { await onStatusChange(order, action); setNotice(`Commande ${orderStatuses[action].toLowerCase()}.`) }
    } catch (failure) { setError(failure.message || 'Modification impossible. Réessayez.') }
    finally { setBusy(false) }
  }

  return <section className="adminPanel ordersPanel" aria-labelledby="orders-title">
    <div className="ordersHeading"><div><p className="eyebrow">Suivi des ventes</p><h2 id="orders-title">Commandes <span>{orders.length}</span></h2><p>Clients, produits et livraison, au même endroit.</p></div><span className="ordersPayment">Paiement à la livraison</span></div>
    <div className="orderStats" aria-label="Résumé des commandes">{Object.entries(orderStatuses).map(([status, label]) => <button type="button" key={status} className={`orderStat status-${status}`} aria-pressed={filter === status} onClick={() => setFilter(current => current === status ? 'all' : status)}><span>{label}s</span><strong>{orders.filter(order => order.status === status).length}</strong></button>)}</div>
    <div className="ordersToolbar"><label>Rechercher une commande<input type="search" placeholder="Nom du client ou numéro de téléphone…" value={query} onChange={event => setQuery(event.target.value)} /></label><label>État de la commande<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">Tous les états</option>{Object.entries(orderStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    <div className="ordersFeedback" aria-live="polite">{error ? <p className="formError" role="alert">{error}</p> : notice && <p className="formSuccess">{notice}</p>}</div>
    <p className="ordersResultCount">{visible.length} commande{visible.length !== 1 ? 's' : ''} affichée{visible.length !== 1 ? 's' : ''}</p>
    {!visible.length && <div className="ordersEmpty"><strong>{orders.length ? 'Aucune commande ne correspond à votre recherche.' : 'Vos prochaines commandes apparaîtront ici.'}</strong>{(query || filter !== 'all') && <button type="button" onClick={() => { setQuery(''); setFilter('all') }}>Effacer les filtres</button>}</div>}
    <div className="orderCards">{visible.map(order => {
      const phone = phoneLink(order.phone)
      const amounts = orderAmounts(order)
      const total = amounts?.total ?? order.total
      const unitLabel = order.orderType === 'pack' || order.packItems?.length ? 'pack' : 'flacon'
      return <article className="orderCard" key={order.id} aria-label={`Commande de ${order.name}`} aria-busy={busy === order.id}>
        <header className="orderCardHeader"><div><span className="orderReference" title={order.id}>Commande #{String(order.id).slice(0, 8).toUpperCase()}</span><time dateTime={order.createdAt}>{date(order.createdAt)}</time></div><span className={`orderBadge status-${order.status}`}>{orderStatuses[order.status] || order.status}</span></header>
        <div className="orderCardBody">
          <section className="orderClient"><h3>Client & livraison</h3><strong className="orderCustomerName">{order.name || 'Nom non renseigné'}</strong>{phone ? <a className="orderPhone" href={`tel:${phone}`}>{order.phone}</a> : <span>Téléphone non renseigné</span>}<dl><div><dt>Ville</dt><dd>{order.city || 'Non renseignée'}</dd></div><div><dt>Adresse de livraison</dt><dd>{order.address || 'Non renseignée'}</dd></div></dl>{phone && <a className="orderCall" href={`tel:${phone}`} aria-label={`Appeler ${order.name} au ${order.phone}`}><span aria-hidden="true">↗</span> Appeler le client</a>}</section>
          <section className="orderProduct"><h3>Produits commandés</h3><strong>{order.productName}</strong><dl className="orderProductNumbers"><div><dt>Quantité totale</dt><dd>× {order.quantity} {unitLabel}{Number(order.quantity) > 1 ? 's' : ''}</dd></div><div><dt>Prix par {unitLabel}</dt><dd>{money.format(Number(order.unitPrice || 0))}</dd></div></dl>{Number(order.cureMonths) > 1 && <p className="orderCure">{order.bundleQuantity ?? Number(order.quantity) / Number(order.cureMonths)} cure(s) de {order.cureMonths} mois · {order.quantity} flacons</p>}{order.packItems?.length > 0 && <div className="orderPackContents"><span>Dans chaque pack</span><ul>{order.packItems.map((item, index) => <li key={item.productId || index}><b>× {item.quantity}</b> {item.name}</li>)}</ul></div>}<p className="orderCalculation">{order.quantity} {unitLabel}{Number(order.quantity) > 1 ? 's' : ''} × {money.format(Number(order.unitPrice || 0))}</p><div className="orderTotal"><span>Total de la commande</span><strong>{total != null ? money.format(Number(total)) : 'Montant à vérifier'}</strong></div>{amounts?.inconsistent && <p className="formError">Le total enregistré ({money.format(Number(order.total))}) diffère du calcul. Vérifiez cette ancienne commande avant confirmation.</p>}</section>
        </div>
        <footer className="orderCardFooter"><label>État de la commande<select aria-label={`État de la commande de ${order.name}`} value={order.status} disabled={Boolean(busy)} onChange={event => perform(order, event.target.value)}>{!orderStatuses[order.status] && <option value={order.status}>{order.status}</option>}{Object.entries(orderStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><div className="orderQuickActions">{order.status === 'new' && <button className="orderConfirm" type="button" disabled={Boolean(busy)} onClick={() => perform(order, 'confirmed')}>Confirmer</button>}{order.status === 'confirmed' && <button className="orderConfirm" type="button" disabled={Boolean(busy)} onClick={() => perform(order, 'delivered')}>Marquer livrée</button>}{order.status !== 'cancelled' && <button type="button" disabled={Boolean(busy)} onClick={() => perform(order, 'cancelled')}>Annuler</button>}<button className="orderDelete" type="button" disabled={Boolean(busy)} onClick={() => setDeleting(order.id)}>Supprimer</button></div>{busy === order.id && <span role="status">Enregistrement…</span>}</footer>
        {deleting === order.id && <div className="orderDeleteConfirm" role="group" aria-label="Confirmation de suppression"><p>Supprimer définitivement cette commande de {order.name} ?</p><button className="orderDelete" type="button" disabled={Boolean(busy)} onClick={() => perform(order, 'delete')}>Oui, supprimer</button><button type="button" disabled={Boolean(busy)} onClick={() => setDeleting(null)}>Conserver</button></div>}
      </article>
    })}</div>
  </section>
}
