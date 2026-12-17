export const orderStatuses = {
  new: 'Nouvelle',
  confirmed: 'Confirmée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
}

export function orderStockChange(order, action) {
  const quantity = Number(order.quantity)
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Quantité de commande invalide.')
  const restored = Boolean(order.restored || order.status === 'cancelled')
  if (action === 'delete') return restored || order.status === 'delivered' ? 0 : quantity
  if (!Object.hasOwn(orderStatuses, action)) throw new Error('Statut de commande invalide.')
  if (action === 'cancelled') return restored ? 0 : quantity
  return restored ? -quantity : 0
}

export function phoneLink(phone = '') {
  return String(phone).trim().replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
}

export function matchesOrder(order, query) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const search = normalize(query).trim()
  if (!search) return true
  if (normalize(order.name).includes(search)) return true
  const digits = search.replace(/\D/g, '')
  return /^[+\d\s().-]+$/.test(search) && digits.length > 0 && String(order.phone || '').replace(/\D/g, '').includes(digits)
}
