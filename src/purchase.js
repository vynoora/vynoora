export const isPack = (product) => product.category === 'packs'
export const hasCures = (product) => !isPack(product) && Number(product.capsuleCount) === 30

export function lineTotal(unitPrice, quantity) {
  const price = Number(unitPrice)
  if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Prix ou quantité invalide.')
  const cents = Math.round((price + Number.EPSILON) * 100)
  const totalCents = cents * quantity
  if (!Number.isSafeInteger(totalCents)) throw new Error('Montant de commande trop élevé.')
  return totalCents / 100
}

export function purchaseSummary(product, bundleQuantity = 1, cureMonths = 1) {
  const bundles = Number(bundleQuantity)
  const months = Number(cureMonths)
  if (!Number.isSafeInteger(bundles) || bundles < 1) throw new Error('Choisissez une quantité entière supérieure à zéro.')
  if (!Number.isSafeInteger(months) || !(hasCures(product) ? [1, 2, 3] : [1]).includes(months)) throw new Error('Cette durée de cure n’est pas disponible pour ce produit.')
  const quantity = bundles * months
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(Number(product.stock)) || quantity > Number(product.stock)) throw new Error('Stock insuffisant pour cette sélection.')
  const unitPrice = Number(product.price)
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Prix du produit indisponible.')
  return { bundleQuantity: bundles, cureMonths: months, quantity, unitPrice: lineTotal(unitPrice, 1), total: lineTotal(unitPrice, quantity) }
}

export function purchaseRequest(product, request) {
  const months = Number(request.cureMonths ?? 1)
  // quantity is always the total number of bottles/packs, never a number of cures.
  const bundles = request.bundleQuantity ?? (request.quantity == null ? 1 : Number(request.quantity) / months)
  const selection = purchaseSummary(product, bundles, months)
  if (request.quantity != null && Number(request.quantity) !== selection.quantity) throw new Error('La quantité ne correspond pas à la sélection. Vérifiez votre commande.')
  return selection
}

export function orderAmounts(order) {
  try {
    if (order.unitPrice == null || order.unitPrice === '') return null
    const total = lineTotal(order.unitPrice, Number(order.quantity))
    return { total, inconsistent: order.total != null && Math.round(Number(order.total) * 100) !== Math.round(total * 100) }
  } catch { return null }
}
