export function buildPackItems(rows, products) {
  if (!rows.length) throw new Error('Ajoutez au moins un produit au pack.')
  const seen = new Set()
  return rows.map(row => {
    const product = products.find(item => item.id === row.productId && item.category !== 'packs')
    if (!product) throw new Error('Choisissez un produit disponible pour chaque ligne du pack.')
    if (seen.has(product.id)) throw new Error('Ce produit est déjà dans le pack. Modifiez sa quantité.')
    seen.add(product.id)
    const quantity = Number(row.quantity)
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Chaque produit du pack doit avoir une quantité entière supérieure à zéro.')
    return { productId: product.id, name: product.name, quantity, image: product.images?.[0] || '' }
  })
}
