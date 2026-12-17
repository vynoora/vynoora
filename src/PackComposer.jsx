export default function PackComposer({ items, products, onChange }) {
  const catalog = products.filter(product => product.category !== 'packs')
  const update = (index, patch) => onChange(items.map((item, position) => position === index ? { ...item, ...patch } : item))
  return (
    <fieldset className="packComposer">
      <legend>Produits inclus dans le pack</legend>
      <p>Mélangez les catégories et précisez la quantité de chaque produit.</p>
      {items.map((item, index) => <div className="packComposerRow" key={index}>
        <label>Produit {index + 1}<select required aria-label={`Produit du pack ${index + 1}`} value={item.productId} onChange={event => update(index, { productId: event.target.value })}><option value="">Choisir un produit</option>{item.productId && !catalog.some(product => product.id === item.productId) && <option value={item.productId}>Produit supprimé — choisissez un remplacement</option>}{catalog.map(product => <option key={product.id} value={product.id} disabled={items.some((other, position) => position !== index && other.productId === product.id)}>{product.name}</option>)}</select></label>
        <label>Quantité<input required aria-label={`Quantité du produit ${index + 1}`} type="number" min="1" step="1" value={item.quantity} onChange={event => update(index, { quantity: event.target.value })} /></label>
        <button className="removePackItem" type="button" aria-label={`Retirer le produit ${index + 1}`} onClick={() => onChange(items.filter((_, position) => position !== index))}>Retirer</button>
      </div>)}
      <button className="secondaryBtn" type="button" disabled={catalog.length === 0 || items.length >= catalog.length} onClick={() => onChange([...items, { productId: '', quantity: 1 }])}>+ Ajouter un produit au pack</button>
      {!catalog.length && <p>Ajoutez d’abord des produits dans les catégories classiques.</p>}
      <small>Stock en packs assemblés : le stock des produits vendus séparément reste indépendant.</small>
    </fieldset>
  )
}
