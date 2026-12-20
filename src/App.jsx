import { useEffect, useMemo, useState } from 'react'
import './App.css'
import './landing.css'
import './theme.css'
import HeroCarousel from './HeroCarousel'
import BrandCommitments from './BrandCommitments'
import ProductPurchase from './ProductPurchase'
import AdminOrders from './AdminOrders'
import AdminQuickAccess from './AdminQuickAccess'
import ReviewsPage from './ReviewsPage'
import SiteSettingsEditor from './SiteSettingsEditor'
import { defaultSiteSettings, whatsappLink } from './siteSettings'
import { ComplaintPage, AdminComplaints } from './Complaints.jsx'
import ProductImage from './ProductImage'
import { parseImageLinks } from './productImages'
import { isPack } from './purchase'
import PackComposer from './PackComposer'
import { buildPackItems } from './packContents'
import { productPath, resolveProductRoute } from './productRoutes'
import {
  listenSiteSettings,
  saveSiteSettings,
  createComplaint,
  listenComplaints,
  updateComplaintStatus,
  updateOrderStatus,
  createOrder,
  deleteOrder,
  deleteProduct,
  listenAdminData,
  listenProducts,
  cachedProducts,
  loginAdmin,
  saveProduct,
} from './firebaseRest'
import { brandInfo, categories, faqs } from './storeData'

const money = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 })
const pathFromLocation = () => (window.location.pathname === '/' ? '/' : window.location.pathname)

const icons = {
  spark: 'VN',
  leaf: 'V',
  bolt: 'E',
  shield: 'OK',
  box: 'ST',
  truck: '24H',
  pay: 'MAD',
  return: '7J',
}

function navigate(path) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function App() {
  const [route, setRoute] = useState(pathFromLocation())
  const [products, setProducts] = useState(cachedProducts)
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [orders, setOrders] = useState([])
  const [complaints, setComplaints] = useState([])
  const [complaintsError, setComplaintsError] = useState('')
  const [admin, setAdmin] = useState(() => localStorage.getItem('vynoora-admin-token') || '')
  const [activeCategory, setActiveCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [toast, setToast] = useState('')
  const [siteSettings, setSiteSettings] = useState(defaultSiteSettings)
  const [siteSettingsError, setSiteSettingsError] = useState('')

  useEffect(() => {
    const onRoute = () => {
      setRoute(pathFromLocation())
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    window.addEventListener('popstate', onRoute)
    return () => window.removeEventListener('popstate', onRoute)
  }, [])

  useEffect(() => listenProducts(items => { setProducts(items); setProductsLoading(false) }, error => { setProductsError(error); if (error) setProductsLoading(false) }), [])
  useEffect(() => listenSiteSettings(setSiteSettings, setSiteSettingsError), [])

  useEffect(() => {
    if (!admin || !route.startsWith('/admin')) return undefined
    return listenAdminData(admin, ({ orders: liveOrders }) => {
      setOrders(liveOrders)
    })
  }, [admin, route])

  useEffect(() => {
    if (!admin || !route.startsWith('/admin')) return undefined
    return listenComplaints(admin, items => { setComplaints(items); setComplaintsError('') }, setComplaintsError)
  }, [admin, route])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const categoryOk = activeCategory === 'all' || product.category === activeCategory
      const queryOk = `${product.name} ${product.short} ${product.category}`.toLowerCase().includes(query.toLowerCase())
      return categoryOk && queryOk
    })
  }, [products, activeCategory, query])

  const matchingProducts = resolveProductRoute(route, products)
  const selectedProduct = matchingProducts.length === 1 ? matchingProducts[0] : null
  const showToast = (message) => setToast(message)

  const page = route.startsWith('/admin') ? (
    <AdminPage
      admin={admin}
      onLogin={async (email, password) => {
        const token = await loginAdmin(email, password)
        localStorage.setItem('vynoora-admin-token', token)
        setAdmin(token)
        showToast('Connexion admin reussie.')
      }}
      onLogout={() => {
        localStorage.removeItem('vynoora-admin-token')
        localStorage.removeItem('vynoora-admin-refresh-token')
        setAdmin('')
      }}
      siteSettings={siteSettings}
      siteSettingsError={siteSettingsError}
      onSaveSiteSettings={async settings => {
        const saved = await saveSiteSettings(admin, settings)
        setSiteSettings(saved)
        showToast('Accueil et contacts enregistrés.')
      }}
      products={products}
      orders={orders}
      complaints={complaints}
      complaintsError={complaintsError}
      onComplaintStatusChange={async (item, status) => {
        const patch = await updateComplaintStatus(admin, item.id, status)
        setComplaints(current => current.map(value => value.id === item.id ? { ...value, ...patch } : value))
      }}
      onSaveProduct={async (product) => {
        const saved = await saveProduct(admin, product)
        setProducts(current => [...current.filter(item => item.id !== product.id), saved])
        showToast('Produit enregistre.')
      }}
      onDeleteProduct={async (product) => {
        await deleteProduct(admin, product)
        setProducts(current => current.filter(item => item.id !== product.id))
        showToast('Produit supprime.')
      }}
      onStatusChange={async (order, status) => {
        const result = await updateOrderStatus(admin, order, status)
        setOrders(current => current.map(item => item.id === order.id ? result.order : item))
        if (result.product) setProducts(current => current.map(item => item.id === result.product.id ? result.product : item))
      }}
      onDeleteOrder={async (order) => {
        const result = await deleteOrder(admin, order)
        setOrders(current => current.filter(item => item.id !== order.id))
        if (result.product) setProducts(current => current.map(item => item.id === result.product.id ? result.product : item))
      }}
    />
  ) : route.startsWith('/produit/') && !selectedProduct && (productsLoading || productsError) ? (
    <main className="section" role="status">{productsError || 'Chargement du produit…'}</main>
  ) : route.startsWith('/produit/') && selectedProduct ? (
    <ProductPurchase
      key={selectedProduct.id}
      product={selectedProduct}
      catalogueReady={!productsLoading && !productsError}
      onOrder={async (payload) => {
        await createOrder(payload)
        showToast('Commande recue. Nous vous contacterons rapidement.')
      }}
    />
  ) : route.startsWith('/produit/') ? (
    <main className="section"><h1>{matchingProducts.length > 1 ? 'Choisissez votre produit' : 'Produit introuvable'}</h1><p>{matchingProducts.length > 1 ? 'Ce lien correspond à plusieurs produits. Sélectionnez celui que vous souhaitez consulter.' : 'Ce produit est indisponible ou le lien a changé.'}</p>{matchingProducts.length > 1 && <div className="productGrid">{matchingProducts.map(product => <ProductCard key={product.id} product={product} />)}</div>}<Link to="/" className="secondaryBtn">Retour à l’accueil</Link></main>
  ) : route === '/reclamation' ? (
    <ComplaintPage products={products} onSubmit={createComplaint} />
  ) : route === '/packs' ? (
    <PacksPage products={products.filter(isPack)} query={query} setQuery={setQuery} />
  ) : route === '/avis' ? (
    <ReviewsPage />
  ) : route === '/a-propos' ? (
    <AboutPage />
  ) : route === '/conditions' ? (
    <PolicyPage />
  ) : (
    <HomePage settings={siteSettings} packs={products.filter(product => isPack(product) && `${product.name} ${product.short}`.toLowerCase().includes(query.toLowerCase()))} products={filteredProducts.filter(product => !isPack(product))} productsLoading={productsLoading} productsError={productsError} activeCategory={activeCategory} setActiveCategory={setActiveCategory} query={query} setQuery={setQuery} />
  )

  return (
    <>
      <Header query={query} setQuery={setQuery} announcements={siteSettings.announcements} />
      {productsError && <p className="productsLoadError" role="status">{productsError}{products.length > 0 ? ' Les produits affichés peuvent ne pas être à jour.' : ''}</p>}
      {page}
      <Footer settings={siteSettings} />
      <a className="whatsappFloat" href={whatsappLink(siteSettings.whatsapp)} target="_blank" rel="noopener noreferrer" aria-label="Contacter Vynoora sur WhatsApp"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13.5 7.8L3 21l1.7-4.5A9 9 0 1 1 21 11.5Z" /><path d="M8 7c0 5 4 9 9 9l1-3-3-1-1 2c-2-1-3-2-4-4l2-1-1-3Z" /></svg><span>WhatsApp</span></a>
      <button className="backTop" type="button" aria-label="Retour en haut" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>^</button>
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}

function Link({ to, children, className }) {
  return (
    <a className={className} href={to} onClick={(event) => { event.preventDefault(); navigate(to) }}>
      {children}
    </a>
  )
}

function Header({ query, setQuery, announcements }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <header className="siteHeader">
      <div className="announcement" role="region" aria-label="Informations Vynoora"><div className="announcementTrack">{[0, 1].map(copy => <div className="announcementContent" key={copy} aria-hidden={copy === 1 ? true : undefined}>{announcements.map((message, index) => <span key={index}>{message}</span>)}</div>)}</div></div>
      <nav className="nav" aria-label="Navigation principale" onKeyDown={event => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); document.getElementById('mobile-menu-toggle')?.focus() } }}>
        <Link to="/" className="brand"><span className="logoWindow"><img src="/images/logo.jpg" alt="Vynoora — Accueil" /></span></Link>
        <button className="mobileMenuToggle" id="mobile-menu-toggle" type="button" aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menuOpen} aria-controls="main-navigation-links" onClick={() => setMenuOpen(current => !current)}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d={menuOpen ? 'm6 6 12 12M6 18 18 6' : 'M4 6h16M4 12h16M4 18h16'} /></svg></button>
        <div className={`navLinks ${menuOpen ? 'isOpen' : ''}`} id="main-navigation-links" onClick={event => { if (event.target.closest('a')) setMenuOpen(false) }}>
          <Link to="/">Accueil</Link>
          <Link to="/packs">Packs</Link>
          <Link to="/avis">Avis</Link>
          <Link to="/a-propos">À propos</Link>
          <Link to="/reclamation">Réclamation</Link>
        </div>
        <input aria-label="Rechercher un produit" className="search" placeholder="Rechercher..." value={query} onChange={(event) => setQuery(event.target.value)} />
      </nav>
    </header>
  )
}

function HomePage({ settings, packs, products, productsLoading, productsError, activeCategory, setActiveCategory, query, setQuery }) {
  return (
    <main>
      <HeroCarousel slides={settings.slides} />

      <section className="trustStrip">
        <div><b>{icons.truck}</b><strong>Livraison gratuite</strong><span>Vers toutes les villes marocaines</span></div>
        <div><b>{icons.pay}</b><strong>Paiement à la livraison</strong><span>Vous payez après réception</span></div>
        <div><b>{icons.return}</b><strong>Retour disponible</strong><span>Selon les conditions du magasin</span></div>
      </section>

      <section className="section" id="collections">
        <div className="sectionHead"><p className="eyebrow">Collections</p><h2>Choisissez votre objectif</h2></div>
        <div className="categoryGrid">
          <button className={activeCategory === 'all' ? 'active' : ''} onClick={() => setActiveCategory('all')}>Tous les produits</button>
          {categories.map((category) => (
            <button className={activeCategory === category.id ? 'active' : ''} key={category.id} onClick={() => setActiveCategory(category.id)}>
              <span>{category.icon}</span>{category.name}
            </button>
          ))}
        </div>
      </section>

      <section className="section productsSection" id="produits">
        <div className="sectionHead row">
          <div><p className="eyebrow">Boutique</p><h2>Produits disponibles</h2></div>
          <input className="filterInput" placeholder="Nom du produit..." value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="productGrid">{products.length === 0 && <p className="emptyProducts">{productsLoading ? 'Chargement des produits…' : productsError || 'Aucun produit trouvé. Essayez un autre nom ou une autre catégorie.'}</p>}{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      </section>

      <section className="section packsSection" id="packs" aria-labelledby="packs-title">
        <div className="sectionHead row"><div><p className="eyebrow">Mieux ensemble</p><h2 id="packs-title">Les packs Vynoora.</h2></div><p>Vos essentiels réunis.<br />Une routine, tout simplement.</p></div>
        <div className="packPreview"><div className="packPreviewImages" aria-hidden="true"><img src="/images/collagen-gummies.png" alt="" loading="lazy" /><img src="/images/moringa.png" alt="" loading="lazy" /></div><div><span className="eyebrow">Vos essentiels réunis</span><h3>Plusieurs essentiels.<br />Une seule routine.</h3><p>Découvrez des associations de produits pour composer votre rituel Vynoora.</p><Link to="/packs" className="secondaryBtn">Explorer les packs ↗</Link></div></div>
        {packs.length > 0 && <div className="productGrid homePackCards">{packs.slice(0, 3).map(product => <ProductCard key={product.id} product={product} />)}</div>}
      </section>

      <BrandCommitments />
      <section className="section homeFaq" aria-labelledby="faq-title">
        <div className="faqIntro"><p className="eyebrow">On vous répond</p><h2 id="faq-title">Un peu de clarté.<br /><em>Beaucoup de sérénité.</em></h2><p>Commande, livraison, paiement… toutes les réponses avant de commencer votre routine.</p><a href="#produits" className="secondaryBtn">Trouver mon essentiel ↗</a></div>
        <FaqBlock showTitle={false} />
      </section>
      <section className="closingCta"><p className="eyebrow">Votre prochain geste bien-être</p><h2>Prenez du temps pour vous.</h2><a href="#produits" className="primaryBtn">Explorer les produits <span aria-hidden="true">↗</span></a></section>
    </main>
  )
}

function PacksPage({ products, query, setQuery }) {
  const matches = products.filter(product => `${product.name} ${product.short} ${(product.packItems || []).map(item => item.name).join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  return <main className="section packsPage">
    <Link to="/" className="backCollection">← Accueil</Link>
    <div className="packsPageIntro"><p className="eyebrow">Les associations Vynoora</p><h1>Vos essentiels.<br /><em>Encore mieux ensemble.</em></h1><p>Plusieurs produits, différentes envies, un seul pack. Découvrez les compositions de notre collection.</p></div>
    <div className="packsToolbar"><span>{matches.length} pack{matches.length > 1 ? 's' : ''}</span><input className="filterInput" aria-label="Rechercher un pack" placeholder="Rechercher un pack ou un produit…" value={query} onChange={event => setQuery(event.target.value)} /></div>
    {matches.length ? <div className="productGrid packsGrid">{matches.map(product => <ProductCard key={product.id} product={product} />)}</div> : <div className="packsEmpty"><h2>{query ? 'Aucun pack trouvé.' : 'Nos prochains packs se préparent.'}</h2><p>{query ? 'Essayez le nom d’un autre pack ou d’un produit inclus.' : 'Retrouvez bientôt ici toutes nos associations de produits.'}</p>{query ? <button className="secondaryBtn" type="button" onClick={() => setQuery('')}>Effacer la recherche</button> : <Link to="/" className="secondaryBtn">Découvrir les essentiels ↗</Link>}</div>}
  </main>
}

function ProductCard({ product }) {
  const isOut = Number(product.stock || 0) <= 0
  return (
    <article className="productCard">
      <button type="button" className="imageButton" onClick={() => navigate(productPath(product))}>
        <ProductImage images={product.images} alt={product.name} loading="lazy" width="600" height="600" />
      </button>
      <div className="productBody">
        <p className="categoryLabel">{isPack(product) ? "Pack Vynoora" : categories.find((item) => item.id === product.category)?.name}</p>
        <h3>{product.name}</h3>
        {isPack(product) && product.packItems?.length > 0 && <p className="packCardContents">{product.packItems.reduce((sum, item) => sum + Number(item.quantity), 0)} produits inclus · {product.packItems.map(item => `${item.quantity} × ${item.name.replace(/^VYNOORA\s*/i, '')}`).join(' + ')}</p>}
        <div className="priceRow"><strong>{money.format(product.price)}</strong></div>
        {isOut && <div className="stockLine">Rupture de stock</div>}
        <Link className={isOut ? 'primaryBtn disabled' : 'primaryBtn'} to={productPath(product)}>{isPack(product) ? 'Découvrir le pack' : 'Voir le produit'}</Link>
      </div>
    </article>
  )
}

function AdminPage({ siteSettings, siteSettingsError, onSaveSiteSettings, admin, onLogin, onLogout, products, orders, complaints, complaintsError, onComplaintStatusChange, onSaveProduct, onDeleteProduct, onStatusChange, onDeleteOrder }) {
  const [login, setLogin] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [editing, setEditing] = useState(null)
  const [productPage, setProductPage] = useState(0)
  const sortedProducts = [...products].sort((a, b) => String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || '')))
  const productPageCount = Math.max(1, Math.ceil(sortedProducts.length / 10))
  const currentProductPage = Math.min(productPage, productPageCount - 1)
  const visibleProducts = sortedProducts.slice(currentProductPage * 10, (currentProductPage + 1) * 10)

  if (!admin) {
    return (
      <main className="section adminShell">
        <form className="adminLogin" onSubmit={(event) => { event.preventDefault(); onLogin(login.email, login.password) }}>
          <h1>Administration</h1>
          <input required type="email" placeholder="Email admin Firebase" onChange={(e) => setLogin({ ...login, email: e.target.value })} />
          <div className="adminPasswordField">
            <input id="admin-password" required type={showPassword ? 'text' : 'password'} aria-label="Mot de passe" autoComplete="current-password" placeholder="Mot de passe" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} />
            <button type="button" className="passwordToggle" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={showPassword} aria-controls="admin-password" onClick={() => setShowPassword(current => !current)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword && <path d="m3 3 18 18" />}</svg>
            </button>
          </div>
          <button className="primaryBtn" type="submit">Connexion</button>
        </form>
      </main>
    )
  }

  return (
    <main className="section adminShell">
      <div className="sectionHead row">
        <div><p className="eyebrow">Back office</p><h1>Gestion Vynoora</h1></div>
        <button className="secondaryBtn" onClick={onLogout} type="button">Deconnexion</button>
      </div>
      <AdminQuickAccess products={products} orders={orders} complaints={complaints} onAddProduct={() => setEditing(null)} />
      <div className="adminGrid">
        <ProductEditor key={editing?.id || 'new'} product={editing} products={products} onSave={async product => { await onSaveProduct(product); setProductPage(0) }} onDone={() => setEditing(null)} />
        <div className="adminPanel" id="admin-stock" tabIndex={-1}>
          <h2>Produits</h2>
          {visibleProducts.map((product) => (
            <div className="adminRow" key={product.id}>
              <span>{product.name}</span>
              <strong>{money.format(product.price)}</strong>
              <em>{product.stock} stock</em>
              <button type="button" onClick={() => setEditing(product)}>Modifier</button>
              <button className="dangerBtn" type="button" onClick={() => window.confirm('Supprimer ce produit ?') && onDeleteProduct(product)}>Supprimer</button>
            </div>
          ))}
          <nav className="adminProductPagination" aria-label="Pages des produits">
            <span>{products.length ? `${currentProductPage * 10 + 1}–${Math.min((currentProductPage + 1) * 10, products.length)} sur ${products.length} produits` : 'Aucun produit'}</span>
            <div><button type="button" aria-label="Produits précédents" disabled={currentProductPage === 0} onClick={() => setProductPage(currentProductPage - 1)}>&lt;</button><span aria-live="polite">{currentProductPage + 1} / {productPageCount}</span><button type="button" aria-label="Produits suivants" disabled={currentProductPage >= productPageCount - 1} onClick={() => setProductPage(currentProductPage + 1)}>&gt;</button></div>
          </nav>
        </div>
      </div>
      <AdminOrders orders={orders} onStatusChange={onStatusChange} onDelete={onDeleteOrder} />
      <AdminComplaints complaints={complaints} loadError={complaintsError} onStatusChange={onComplaintStatusChange} />
      <SiteSettingsEditor key={siteSettings.updatedAt || 'default'} settings={siteSettings} loadError={siteSettingsError} onSave={onSaveSiteSettings} />
    </main>
  )
}

function ProductEditor({ product, products, onSave, onDone }) {
  const empty = { packItems: [], capsuleCount: 0, name: '', slug: '', category: categories[0].id, short: '', description: '', price: '', stock: '', imagesText: '', benefitsText: '' }
  const [form, setForm] = useState(
    product
      ? { packItems: [], capsuleCount: 0, ...product, imagesText: product.images?.join(', ') || '', benefitsText: product.benefits?.join('\n') || '' }
      : empty,
  )

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  return (
    <form className="adminPanel editor" id="admin-product-editor" tabIndex={-1} onSubmit={async (event) => {
      event.preventDefault()
      const price = Number(String(form.price).replace(',', '.'))
      const stock = Number(form.stock)
      if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(stock) || stock < 0) {
        setSaveError('Vérifiez les prix et le stock : montants positifs et stock entier requis.')
        return
      }
      let packItems = []
      try { if (isPack(form)) packItems = buildPackItems(form.packItems, products) }
      catch (error) { setSaveError(error.message); return }
      const next = {
        ...form,
        packItems,
        id: form.id || crypto.randomUUID(),
        createdAt: form.createdAt || (product ? form.updatedAt || '1970-01-01T00:00:00.000Z' : new Date().toISOString()),
        slug: form.slug || form.name.toLowerCase().replaceAll(' ', '-'),
        price,
        oldPrice: '',
        stock,
        capsuleCount: form.category === 'packs' ? 0 : Number(form.capsuleCount || 0),
        images: parseImageLinks(form.imagesText),
        benefits: form.benefitsText.split('\n').map((item) => item.trim()).filter(Boolean),
      }
      setSaving(true); setSaveError('')
      try { await onSave(next); if (!product) setForm(empty); onDone() }
      catch (error) { setSaveError(error.message || 'Enregistrement impossible.') }
      finally { setSaving(false) }
    }}>
      <h2>{product ? 'Modifier produit' : 'Ajouter produit'}</h2>
      <input required placeholder="Nom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input placeholder="Slug URL" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
      <label className="editorField">Type / catégorie<select aria-label="Type ou catégorie" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value, capsuleCount: e.target.value === 'packs' ? 0 : form.capsuleCount })}><option value="packs">Pack</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      {form.category !== 'packs' && <label className="capsuleToggle"><input type="checkbox" checked={Number(form.capsuleCount) === 30} onChange={e => setForm({ ...form, capsuleCount: e.target.checked ? 30 : 0 })} /><span>Ce produit contient 30 capsules<small>Affiche les cures de 1, 2 et 3 mois : 1, 2 ou 3 flacons au prix unitaire indiqué. Activez uniquement pour une présentation adaptée à ces durées.</small></span></label>}
      {form.category === 'packs' && <p className="editorHint">Ce pack apparaît dans la section Packs. Renseignez son prix total, son stock en packs et ses photos.</p>}
      {isPack(form) && <PackComposer items={form.packItems} products={products} onChange={packItems => setForm({ ...form, packItems })} />}
      <label className="editorField">Prix de vente (MAD)<input required type="text" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" title="Montant en MAD, par exemple 150 ou 150.50" placeholder="Ex. : 150" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
      <label className="editorField">Stock disponible ({isPack(form) ? 'nombre de packs' : 'nombre de flacons'})<input required type="text" inputMode="numeric" pattern="[0-9]+" title="Nombre entier, par exemple 50" placeholder="Ex. : 50" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
      <textarea required placeholder="Description complete" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <textarea required placeholder="Liens Cloudinary séparés par une virgule" value={form.imagesText} onChange={(e) => setForm({ ...form, imagesText: e.target.value })} />
      <p className="editorHint">Collez les liens directs de vos images séparés par une virgule : https://exemple.com/photo1.jpg, https://exemple.com/photo2.jpg. La première image est la photo principale. Si une miniature indique « Image indisponible », corrigez son lien. Sur Cloudinary, copiez le lien HTTPS de l’image, pas celui de la page.</p>
      <div className="editorImagePreviews">{parseImageLinks(form.imagesText).map((image, index) => <figure key={image}><ProductImage images={[image]} alt={`Aperçu photo ${index + 1}`} /><figcaption>Photo {index + 1}{index === 0 ? ' · Principale' : ''}</figcaption></figure>)}</div>
      <textarea placeholder="Benefices, un par ligne" value={form.benefitsText} onChange={(e) => setForm({ ...form, benefitsText: e.target.value })} />
      <button className="primaryBtn" type="submit" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
      {saveError && <p role="alert" className="formError">{saveError}</p>}
    </form>
  )
}

function AboutPage() {
  return (
    <main className="section contentPage aboutPage">
      <p className="eyebrow">A propos</p>
      <h1>{brandInfo.title}</h1>
      {brandInfo.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <BrandCommitments id="about-commitments-title" />
      <FaqBlock />
    </main>
  )
}

function PolicyPage() {
  return (
    <main className="section contentPage">
      <p className="eyebrow">Conditions et politiques</p>
      <h1>Utilisation, paiement et confidentialite</h1>
      <p>Les produits Vynoora sont vendus au Maroc avec paiement a la livraison. Le client confirme ses informations avant l'expedition.</p>
      <p>La livraison est gratuite sauf indication contraire. Les retours sont possibles dans un delai de 7 jours si le produit est intact et non utilise.</p>
      <p>Les informations collectees servent uniquement au traitement de la commande, au suivi client et a l'amelioration du service.</p>
      <FaqBlock />
    </main>
  )
}

function FaqBlock({ showTitle = true }) {
  return (
    <section className="faqBlock">
      {showTitle && <h2>Questions fréquentes</h2>}
      {faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
    </section>
  )
}

function Footer({ settings }) {
  const instagramName = new URL(settings.instagram).pathname.split('/').filter(Boolean)[0]
  return (
    <footer className="footer">
      <div><span className="logoWindow footerLogo"><img src="/images/logo.jpg" alt="Vynoora" loading="lazy" /></span><p>Votre choix quotidien pour plus d'energie et une vie meilleure.</p></div>
      <div><Link to="/a-propos">A propos</Link><Link to="/avis">Avis</Link><Link to="/conditions">Conditions</Link><Link to="/reclamation">Réclamation</Link></div>
      <section className="footerContact" aria-label="Nous contacter"><h2>Restons en contact</h2><a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp <span>{settings.whatsapp}</span></a><a href={`mailto:${settings.email}`}>{settings.email}</a><a href={settings.instagram} target="_blank" rel="noopener noreferrer">Instagram{instagramName ? ` · @${instagramName}` : ''} ↗</a></section>
      <p className="copyright">(c) 2026 <Link to="/admin">Vynoora</Link>. Tous droits reserves.</p>
    </footer>
  )
}

export default App
