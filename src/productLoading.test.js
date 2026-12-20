import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setImmediate } from 'node:timers'
import { cachedProducts } from './firebaseRest.js'

test('the public cache is available for repeat visits and expires after a day', () => {
  const originalStorage = globalThis.localStorage
  let entry = JSON.stringify({ savedAt: Date.now(), products: [{ id: 'p1', name: 'Produit' }] })
  globalThis.localStorage = { getItem: () => entry }
  try {
    assert.equal(cachedProducts()[0].name, 'Produit')
    entry = JSON.stringify({ savedAt: Date.now() - 86400001, products: [{ id: 'p1' }] })
    assert.deepEqual(cachedProducts(), [])
  } finally { globalThis.localStorage = originalStorage }
})

test('product loading retains the last catalogue on failure and accepts an empty catalogue', async () => {
  const sourceURL = new URL('./firebaseRest.js', import.meta.url)
  const source = (await readFile(sourceURL, 'utf8'))
    .replaceAll('import.meta.env?.VITE_FIREBASE_PROJECT_ID', "'fixture-project'")
    .replaceAll('import.meta.env?.VITE_FIREBASE_API_KEY', "'fixture-key'")
    .replace(/from '(\.\/[^']+)'/g, (_, path) => `from '${new URL(path, sourceURL).href}'`)
  const { listenProducts } = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const originalFetch = globalThis.fetch
  const originalWindow = globalThis.window
  const originalDocument = globalThis.document
  globalThis.document = { hidden: false }
  let refresh
  globalThis.window = { setInterval: callback => { refresh = callback; return 1 }, clearInterval: () => {} }
  let mode = 'success'
  globalThis.fetch = async () => {
    if (mode === 'failure') throw new Error('offline')
    const documents = mode === 'empty' ? [] : [{ name: 'products/p1', fields: { name: { stringValue: 'Produit client' } } }]
    return { ok: true, status: 200, json: async () => ({ documents }) }
  }
  const values = []
  const errors = []
  const tick = () => new Promise(resolve => setImmediate(resolve))
  try {
    const stop = listenProducts(value => values.push(value), error => errors.push(error))
    await tick()
    assert.equal(values[0][0].name, 'Produit client')
    mode = 'failure'; refresh(); await tick()
    assert.equal(values.length, 1)
    assert.match(errors.at(-1), /temporairement indisponibles/)
    mode = 'empty'; refresh(); await tick()
    assert.deepEqual(values.at(-1), [])
    assert.equal(errors.at(-1), '')
    stop()
  } finally { globalThis.fetch = originalFetch; globalThis.window = originalWindow; globalThis.document = originalDocument }
})
