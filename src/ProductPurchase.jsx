import { useState } from 'react'
import { categories } from './storeData'
import { hasCures, isPack, purchaseSummary } from './purchase'
import { availableImages, productImages } from './productImages'

const money = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 2 })

export default function ProductPurchase({ product, onOrder, catalogueReady = true }) {
  const [activeImage, setActiveImage] = useState(product.images?.[0])
  const [failedImages, setFailedImages] = useState([])
  const [form, setForm] = useState({ name: '', phone: '', city: '', address: '' })
  const [cureMonths, setCureMonths] = useState(1)
  const [bundleQuantity, setBundleQuantity] = useState(1)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const cures = hasCures(product)
  const months = cures ? cureMonths : 1
  const stock = Math.max(0, Number(product.stock || 0))
  let selection = null
  try { selection = purchaseSummary(product, bundleQuantity, months) } catch { /* Invalid selections keep checkout disabled. */ }
  const quantity = selection?.quantity || 0
  const total = selection?.total || 0
  const maxBundles = Math.floor(stock / months)
  const valid = Boolean(selection)
  const unitLabel = isPack(product) ? 'pack' : 'flacon'
  const images = productImages(product.images)
  const workingImages = availableImages(images, failedImages)
  const visibleImage = workingImages.includes(activeImage) ? activeImage : workingImages[0]
  const markImageFailed = image => setFailedImages(current => [...new Set([...current, image])])
  const selectCure = value => { setCureMonths(value); setBundleQuantity(current => Math.max(1, Math.min(current, Math.floor(stock / value)))); setSuccess(false); setError('') }
  return (
    <main className="section productDetail luxuryDetail">
      <div className="gallery">
        <div className="detailImageFrame">
          {visibleImage ? <img key={visibleImage} className="mainImage" src={visibleImage} alt={product.name} onError={() => markImageFailed(visibleImage)} /> : <p className="imageUnavailable">Images indisponibles pour le moment.</p>}
        </div>
        <div className="thumbs">{images.map((image, index) => !failedImages.includes(image) && <button type="button" key={image} aria-label={`Photo ${index + 1} de ${product.name}`} aria-pressed={visibleImage === image} onClick={() => setActiveImage(image)}><img src={image} alt="" onError={() => markImageFailed(image)} /></button>)}</div>
      </div>
      <div className="detailCopy">
        <p className="eyebrow">{isPack(product) ? 'Les packs Vynoora' : categories.find(item => item.id === product.category)?.name}</p>
        <h1>{product.name}</h1>
        <div className="priceRow detailPrice"><strong>{valid ? money.format(total) : 'Sélection à vérifier'}</strong></div>
        <p className="purchasePriceCaption">Total de votre sélection{valid ? ` · ${quantity} ${unitLabel}${quantity > 1 ? 's' : ''}` : ''}<br />{money.format(Number(product.price))} par {unitLabel}</p>
        <p className="deliveryNote">Livraison gratuite au Maroc · Paiement à la livraison</p>
        {cures && <fieldset className="curePicker"><legend>Votre cure : <strong>{months} mois</strong></legend><div className="cureOptions">{[1, 2, 3].map(value => <label className={`cureOption ${months === value ? 'selected' : ''} ${stock < value ? 'unavailable' : ''}`} key={value}><input type="radio" name="cure" value={value} checked={months === value} disabled={stock < value || sending} onChange={() => selectCure(value)} /><span><strong>Cure de {value} mois</strong><small>{value} {value === 1 ? 'flacon' : 'flacons'} · {money.format(Number(product.price) * value)}</small></span></label>)}</div><p className="cureNote">30 capsules par flacon · 1, 2 ou 3 flacons selon la sélection.</p></fieldset>}
        <p className="purchaseQuantityLabel" id="purchase-quantity-label">{cures ? `Nombre de cures de ${months} mois (${months} flacon${months > 1 ? 's' : ''} par cure)` : `Nombre de ${unitLabel}s`}</p>
        <div className="purchaseActions"><div className="quantityStepper"><button type="button" aria-label="Diminuer la quantité" disabled={bundleQuantity <= 1 || sending} onClick={() => { setBundleQuantity(current => current - 1); setSuccess(false) }}>−</button><input aria-labelledby="purchase-quantity-label" type="text" inputMode="numeric" pattern="[0-9]+" value={bundleQuantity} disabled={sending || stock === 0} onChange={event => { const value = event.target.value; if (value === '' || /^\d+$/.test(value)) setBundleQuantity(value === '' ? '' : Number(value)); setSuccess(false) }} /><button type="button" aria-label="Augmenter la quantité" disabled={bundleQuantity >= maxBundles || sending || !Number.isSafeInteger(bundleQuantity)} onClick={() => { setBundleQuantity(current => current + 1); setSuccess(false) }}>+</button></div><a className="primaryBtn buyNow" href="#commande">Acheter maintenant <span lang="ar">اشتري الآن</span></a></div>
        <p className="selectionSummary" aria-live="polite">{valid ? `${quantity} ${unitLabel}${quantity > 1 ? 's' : ''}${cures ? ` · ${bundleQuantity} cure${bundleQuantity > 1 ? 's' : ''} de ${months} mois` : ''} · ${money.format(total)}` : stock === 0 ? 'Rupture de stock' : 'Ajustez la quantité selon le stock disponible.'}</p>
        <ul className="detailAssurances"><li>↗ Livraison offerte partout au Maroc</li><li>◇ Paiement à réception de votre commande</li></ul>
        <section className="productDescription" aria-labelledby="product-description-title"><h2 id="product-description-title">Description</h2><p dir="auto">{product.description}</p></section>
        {isPack(product) && product.packItems?.length > 0 && <section className="packContents" aria-labelledby="pack-contents-title"><h2 id="pack-contents-title">À l’intérieur de votre pack</h2><ul>{product.packItems.map(item => <li key={item.productId}>{item.image && <img src={item.image} alt="" loading="lazy" />}<span><strong>{item.name}</strong><small>{item.quantity} exemplaire{Number(item.quantity) > 1 ? 's' : ''} par pack</small></span><b>×{item.quantity}</b></li>)}</ul></section>}
        {product.benefits?.length > 0 && <section className="productBenefits" aria-labelledby="product-benefits-title"><h2 id="product-benefits-title">Bienfaits</h2><ul className="cleanList">{product.benefits.map((benefit, index) => <li key={index} dir="auto">{benefit}</li>)}</ul></section>}
        <form id="commande" className="orderForm" onSubmit={async event => {
          event.preventDefault()
          if (!catalogueReady) { setError('Vérification des produits en cours. Réessayez dans un instant.'); return }
          setError(''); setSuccess(false); setSending(true)
          try {
            const selection = purchaseSummary(product, bundleQuantity, months)
            await onOrder({ ...form, ...selection, productId: product.id, productSlug: product.slug, productName: product.name, status: 'new' })
            setSuccess(true); setForm({ name: '', phone: '', city: '', address: '' }); setBundleQuantity(1); setCureMonths(1)
          } catch (failure) { setError(failure.message || 'La commande n’a pas pu être envoyée. Réessayez.') }
          finally { setSending(false) }
        }}>
          <p className="eyebrow">Une dernière étape</p><h2>Recevez votre sélection chez vous.</h2>
          {Object.entries({ name: 'Nom complet', phone: 'Téléphone', city: 'Ville', address: 'Adresse' }).map(([key, label]) => <label className="orderField" key={key}>{label}<input required type={key === 'phone' ? 'tel' : 'text'} autoComplete={{ name: 'name', phone: 'tel', city: 'address-level2', address: 'street-address' }[key]} value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })} /></label>)}
          {cures && <p>Votre sélection : {months} mois × {bundleQuantity} cure{bundleQuantity > 1 ? 's' : ''} · {quantity} flacon{quantity > 1 ? 's' : ''}</p>}
          {error && <p role="alert" className="formError">{error}</p>}{success && <p role="status" className="formSuccess">Commande reçue. Notre équipe vous contactera pour la confirmation.</p>}
          {!catalogueReady && <p role="status">Vérification du prix et du stock en cours. La commande sera disponible après connexion.</p>}
          <button disabled={sending || !valid || !catalogueReady} className="primaryBtn" type="submit">{sending ? 'Envoi en cours…' : `Confirmer ma commande · ${money.format(total)}`}</button>
        </form>
      </div>
    </main>
  )
}
