import { defaultProducts } from './storeData.js'
import { isPack, purchaseRequest } from './purchase.js'
import { orderStockChange } from './orderManagement.js'
import { complaintDetails, complaintStatuses } from './complaints.js'
import { defaultSiteSettings, validateSiteSettings } from './siteSettings.js'

const config = {
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID,
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY,
}

const hasFirebase = Boolean(config.projectId && config.apiKey)
const baseUrl = hasFirebase
  ? `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`
  : ''
const localKey = 'vynoora-local-data'
const productCacheKey = 'vynoora-public-products-cache-v1'

export function cachedProducts() {
  try {
    const cache = JSON.parse(localStorage.getItem(productCacheKey) || 'null')
    return cache && Date.now() - cache.savedAt < 86400000 && Array.isArray(cache.products) ? cache.products : []
  } catch { return [] }
}
const adminTokenKey = 'vynoora-admin-token'
const adminRefreshKey = 'vynoora-admin-refresh-token'
let refreshPending

async function refreshAdminToken() {
  const refreshToken = localStorage.getItem(adminRefreshKey)
  if (!refreshToken) throw new Error('Votre session a expiré. Copiez vos modifications, puis déconnectez-vous et reconnectez-vous.')
  if (!refreshPending) {
    refreshPending = (async () => {
      const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      })
      if (!response.ok) throw new Error('Votre session a expiré. Copiez vos modifications, puis déconnectez-vous et reconnectez-vous.')
      const data = await response.json()
      if (!data.id_token || !data.refresh_token || localStorage.getItem(adminRefreshKey) !== refreshToken) throw new Error('Session modifiée. Reconnectez-vous.')
      localStorage.setItem(adminTokenKey, data.id_token)
      localStorage.setItem(adminRefreshKey, data.refresh_token)
      return data.id_token
    })().finally(() => { refreshPending = undefined })
  }
  return refreshPending
}

function readLocal() {
  const saved = localStorage.getItem(localKey)
  if (saved) return JSON.parse(saved)
  return { products: defaultProducts, orders: [] }
}

function writeLocal(data) {
  localStorage.setItem(localKey, JSON.stringify(data))
}

function toValue(value) {
  if (typeof value === 'number') return { doubleValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } }
  if (value && typeof value === 'object') {
    return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, val]) => [key, toValue(val)])) } }
  }
  return { stringValue: value == null ? '' : String(value) }
}

function fromValue(value) {
  if ('stringValue' in value) return value.stringValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return Number(value.doubleValue)
  if ('booleanValue' in value) return value.booleanValue
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(fromValue)
  if ('mapValue' in value) {
    return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([key, val]) => [key, fromValue(val)]))
  }
  return ''
}

function decodeDoc(doc) {
  const id = doc.name.split('/').pop()
  const fields = Object.fromEntries(Object.entries(doc.fields || {}).map(([key, value]) => [key, fromValue(value)]))
  return { ...fields, id }
}

async function request(path, options = {}) {
  const token = options.token
  const send = accessToken => fetch(`${baseUrl}${path}${path.includes('?') ? '&' : '?'}key=${config.apiKey}`, {
    ...options,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  })
  const currentToken = token && typeof localStorage !== 'undefined' ? localStorage.getItem(adminTokenKey) || token : token
  let response = await send(currentToken)
  if (response.status === 401 && token) response = await send(await refreshAdminToken())
  if (!response.ok) { const error = new Error(response.status === 401 ? 'Connexion expirée. Copiez vos modifications, puis reconnectez-vous.' : await response.text()); error.status = response.status; throw error }
  return response.status === 204 ? null : response.json()
}

async function getCollection(name, token) {
  if (!hasFirebase) return readLocal()[name] || []
  const documents = []
  let pageToken = ''
  do {
    const data = await request(`/${name}?pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`, { token })
    documents.push(...(data.documents || []).map(decodeDoc))
    pageToken = data.nextPageToken || ''
  } while (pageToken)
  return documents
}

async function putDoc(collection, id, data, token) {
  if (!hasFirebase) {
    const local = readLocal()
    const list = local[collection] || []
    const next = list.filter((item) => item.id !== id).concat({ ...data, id })
    writeLocal({ ...local, [collection]: next })
    return
  }
  await request(`/${collection}/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toValue(value)])) }),
  })
}

async function removeDoc(collection, id, token) {
  if (!hasFirebase) {
    const local = readLocal()
    writeLocal({ ...local, [collection]: (local[collection] || []).filter((item) => item.id !== id) })
    return
  }
  await request(`/${collection}/${id}`, { method: 'DELETE', token })
}

export function listenProducts(callback, onError = () => {}) {
  let active = true
  let pending = false
  const load = async () => {
    if (pending) return
    pending = true
    try {
      if (!hasFirebase && import.meta.env?.PROD) throw new Error('Firebase non configuré')
      const products = await getCollection('products')
      if (active) {
        try { localStorage.setItem(productCacheKey, JSON.stringify({ savedAt: Date.now(), products })) } catch { /* Cache is optional. */ }
        callback(products); onError('')
      }
    } catch {
      if (active) onError('Les produits sont temporairement indisponibles. Nouvelle tentative en cours.')
    } finally { pending = false }
  }
  load()
  const timer = window.setInterval(() => { if (!document.hidden) load() }, 120000)
  return () => {
    active = false
    window.clearInterval(timer)
  }
}

export function listenAdminData(token, callback) {
  let active = true
  const load = async () => {
    const orders = await getCollection('orders', token)
    if (active) callback({ orders: orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) })
  }
  const refresh = () => load().catch(() => {})
  refresh()
  const timer = window.setInterval(() => { if (!document.hidden) refresh() }, 60000)
  return () => {
    active = false
    window.clearInterval(timer)
  }
}

export async function loginAdmin(email, password) {
  if (!hasFirebase) return 'local-admin'
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  if (!response.ok) throw new Error('Connexion impossible')
  const data = await response.json()
  if (!data.idToken || !data.refreshToken) throw new Error('Connexion impossible. Réessayez.')
  localStorage.setItem(adminRefreshKey, data.refreshToken)
  return data.idToken
}

export async function saveProduct(token, product) {
  if (!hasFirebase && import.meta.env?.PROD) throw new Error('Les produits partagés ne sont pas configurés. Configurez Firebase sur Netlify avant de modifier les produits.')
  const saved = { ...product, updatedAt: new Date().toISOString() }
  await putDoc('products', product.id, saved, token)
  return saved
}

export async function deleteProduct(token, product) {
  await removeDoc('products', product.id, token)
}

export async function createOrder(order) {
  const local = hasFirebase ? null : readLocal()
  const productDoc = hasFirebase ? await request(`/products/${encodeURIComponent(order.productId)}`) : null
  const product = productDoc ? decodeDoc(productDoc) : local.products.find(item => item.id === order.productId)
  if (!product) throw new Error('Produit indisponible')
  const selection = purchaseRequest(product, order)
  if (order.unitPrice != null && Number(order.unitPrice) !== selection.unitPrice) throw new Error('Le prix du produit a changé. Actualisez la page et vérifiez le nouveau montant avant de confirmer.')
  const id = crypto.randomUUID()
  const saved = { ...order, ...selection, packItems: isPack(product) ? product.packItems || [] : [], productName: product.name, orderType: isPack(product) ? 'pack' : 'product', status: 'new', id, createdAt: new Date().toISOString(), restored: false }
  const stock = Number(product.stock) - selection.quantity
  if (!hasFirebase) {
    writeLocal({ ...local, orders: [...(local.orders || []), saved], products: local.products.map(item => item.id === product.id ? { ...item, stock } : item) })
  } else {
    const name = `${baseUrl.slice('https://firestore.googleapis.com/v1/'.length)}/orders/${id}`
    await request(':commit', { method: 'POST', body: JSON.stringify({ writes: [
      { update: { name, fields: Object.fromEntries(Object.entries(saved).map(([key, value]) => [key, toValue(value)])) }, currentDocument: { exists: false } },
      { update: { name: productDoc.name, fields: { stock: toValue(stock) } }, updateMask: { fieldPaths: ['stock'] }, currentDocument: { updateTime: productDoc.updateTime } },
    ] }) })
  }
  return saved
}

async function changeOrder(token, orderId, action) {
  // Read the current record so repeated clicks cannot restore stock twice.
  const local = hasFirebase ? null : readLocal()
  const orderDoc = hasFirebase ? await request(`/orders/${orderId}`, { token }) : null
  const order = hasFirebase ? decodeDoc(orderDoc) : local.orders.find(item => item.id === orderId)
  if (!order) throw new Error('Cette commande a déjà été supprimée.')
  const delta = orderStockChange(order, action)
  const productDoc = hasFirebase && delta ? await request(`/products/${order.productId}`, { token }) : null
  const product = productDoc ? decodeDoc(productDoc) : local?.products.find(item => item.id === order.productId)
  if (delta && !product) throw new Error('Produit introuvable : impossible de mettre à jour le stock.')
  const stock = product ? Number(product.stock) + delta : null
  if (delta && (!Number.isSafeInteger(stock) || stock < 0)) throw new Error('Stock insuffisant pour réactiver cette commande.')
  const updated = { ...order, status: action, restored: action === 'cancelled', updatedAt: new Date().toISOString() }
  if (!hasFirebase) {
    writeLocal({ ...local,
      orders: action === 'delete' ? local.orders.filter(item => item.id !== orderId) : local.orders.map(item => item.id === orderId ? updated : item),
      products: local.products.map(item => delta && item.id === order.productId ? { ...item, stock } : item),
    })
  } else {
    const name = orderDoc.name
    const writes = [action === 'delete'
      ? { delete: name, currentDocument: { updateTime: orderDoc.updateTime } }
      : { update: { name, fields: Object.fromEntries(Object.entries(updated).map(([key, value]) => [key, toValue(value)])) }, currentDocument: { updateTime: orderDoc.updateTime } }]
    if (delta) writes.push({ update: { name: productDoc.name, fields: { stock: toValue(stock) } }, updateMask: { fieldPaths: ['stock'] }, currentDocument: { updateTime: productDoc.updateTime } })
    // One atomic commit updates the order and stock together, or neither.
    await request(':commit', { method: 'POST', token, body: JSON.stringify({ writes }) })
  }
  return { order: action === 'delete' ? null : updated, product: delta ? { ...product, stock } : null }
}

export const updateOrderStatus = (token, order, status) => changeOrder(token, order.id, status)
export const cancelOrder = (token, order) => updateOrderStatus(token, order, 'cancelled')
export const deleteOrder = (token, order) => changeOrder(token, order.id, 'delete')

export async function createComplaint(input) {
  const details = complaintDetails(input)
  const complaint = { ...details, id: crypto.randomUUID(), status: 'new', createdAt: new Date().toISOString() }
  await putDoc('complaints', complaint.id, complaint)
  return complaint
}

export function listenComplaints(token, callback, onError) {
  let active = true
  const load = async () => {
    try {
      const complaints = await getCollection('complaints', token)
      if (active) callback(complaints.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))))
    } catch { if (active) onError('Impossible de charger les réclamations. Vérifiez la connexion et les règles Firebase de la collection complaints.') }
  }
  load()
  const timer = window.setInterval(() => { if (!document.hidden) load() }, 60000)
  return () => { active = false; window.clearInterval(timer) }
}

export async function updateComplaintStatus(token, id, status) {
  if (!token) throw new Error('Connectez-vous à l’administration.')
  if (!Object.hasOwn(complaintStatuses, status)) throw new Error('État de réclamation invalide.')
  const patch = { status, updatedAt: new Date().toISOString() }
  if (!hasFirebase) {
    const local = readLocal()
    if (!(local.complaints || []).some(item => item.id === id)) throw new Error('Réclamation introuvable.')
    writeLocal({ ...local, complaints: local.complaints.map(item => item.id === id ? { ...item, ...patch } : item) })
  } else {
    await request(`/complaints/${encodeURIComponent(id)}?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt&currentDocument.exists=true`, { method: 'PATCH', token, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, toValue(value)])) }) })
  }
  return patch
}

const settingsKey = 'vynoora-site-settings'
const settingsEvent = 'vynoora-settings-changed'

export function listenSiteSettings(callback, onError = () => {}) {
  let active = true
  let lastValue = ''
  let pending = false
  let revision = 0
  const publish = settings => {
    const value = JSON.stringify(settings)
    if (active && value !== lastValue) { lastValue = value; callback(settings) }
  }
  const load = async () => {
    if (pending) return
    pending = true
    const startedAtRevision = revision
    try {
      let settings = defaultSiteSettings
      if (hasFirebase) {
        try {
          const saved = decodeDoc(await request('/settings/storefront'))
          settings = { ...defaultSiteSettings, ...saved }
        } catch (failure) { if (failure.status !== 404) throw failure }
      } else {
        const raw = localStorage.getItem(settingsKey)
        if (raw) settings = { ...defaultSiteSettings, ...JSON.parse(raw) }
      }
      settings = { ...validateSiteSettings(settings), ...(settings.updatedAt ? { updatedAt: settings.updatedAt } : {}) }
      if (startedAtRevision === revision) publish(settings)
      if (active) onError('')
    } catch { if (active) onError('Les réglages enregistrés n’ont pas pu être chargés. Vérifiez la connexion et les règles Firebase settings.') }
    finally { pending = false }
  }
  const changed = event => {
    revision += 1
    if (event.detail) publish(event.detail)
    else if (event.key === settingsKey) load()
  }
  window.addEventListener('storage', changed)
  window.addEventListener(settingsEvent, changed)
  load()
  const timer = window.setInterval(() => { if (!document.hidden) load() }, 120000)
  return () => { active = false; window.clearInterval(timer); window.removeEventListener('storage', changed); window.removeEventListener(settingsEvent, changed) }
}

export async function saveSiteSettings(token, input) {
  if (!token) throw new Error('Connectez-vous à l’administration.')
  if (!hasFirebase && import.meta.env?.PROD) throw new Error('Les réglages partagés ne sont pas configurés. Configurez Firebase sur Netlify avant de modifier le site.')
  const settings = { ...validateSiteSettings(input), updatedAt: new Date().toISOString() }
  if (hasFirebase) await putDoc('settings', 'storefront', settings, token)
  else localStorage.setItem(settingsKey, JSON.stringify(settings))
  window.dispatchEvent(new CustomEvent(settingsEvent, { detail: settings }))
  return settings
}
