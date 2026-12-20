export function productPath(product) {
  return `/produit/id/${encodeURIComponent(product.id)}`
}

export function resolveProductRoute(path, products) {
  if (!path.startsWith('/produit/')) return []
  const part = path.slice('/produit/'.length)
  if (part.startsWith('id/')) {
    let id
    try { id = decodeURIComponent(part.slice(3)) } catch { return [] }
    return products.filter(product => String(product.id) === id)
  }
  let slug
  try { slug = decodeURIComponent(part) } catch { return [] }
  return products.filter(product => product.slug === slug)
}
