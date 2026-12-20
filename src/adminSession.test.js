import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('an expired admin token is refreshed and the product save is retried', async () => {
  const sourceURL = new URL('./firebaseRest.js', import.meta.url)
  const source = (await readFile(sourceURL, 'utf8'))
    .replaceAll('import.meta.env?.VITE_FIREBASE_PROJECT_ID', "'fixture-project'")
    .replaceAll('import.meta.env?.VITE_FIREBASE_API_KEY', "'fixture-key'")
    .replace(/from '(\.\/[^']+)'/g, (_, path) => `from '${new URL(path, sourceURL).href}'`)
  const remote = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const originalFetch = globalThis.fetch
  const originalStorage = globalThis.localStorage
  const values = new Map()
  globalThis.localStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) }
  const seen = []
  globalThis.fetch = async (url, options) => {
    seen.push({ url, options })
    if (url.includes('signInWithPassword')) return { ok: true, json: async () => ({ idToken: 'old', refreshToken: 'refresh' }) }
    if (url.includes('securetoken.googleapis.com')) return { ok: true, json: async () => ({ id_token: 'new', refresh_token: 'refresh2' }) }
    if (options.headers.Authorization === 'Bearer old') return { ok: false, status: 401 }
    return { ok: true, status: 200, json: async () => ({}) }
  }
  try {
    const token = await remote.loginAdmin('admin@example.com', 'password')
    localStorage.setItem('vynoora-admin-token', token)
    await remote.saveProduct(token, { id: 'p1', name: 'Produit', description: 'Texte complet' })
    assert.equal(seen.length, 4)
    assert.equal(seen[3].options.headers.Authorization, 'Bearer new')
    assert.equal(JSON.parse(seen[3].options.body).fields.description.stringValue, 'Texte complet')
    assert.equal(localStorage.getItem('vynoora-admin-refresh-token'), 'refresh2')
  } finally { globalThis.fetch = originalFetch; globalThis.localStorage = originalStorage }
})
