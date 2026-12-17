import test from 'node:test'
import assert from 'node:assert/strict'
import { createOrder } from './firebaseRest.js'
import { lineTotal, purchaseRequest, orderAmounts } from './purchase.js'
import { readFile } from 'node:fs/promises'

const product = { id: 'p1', name: 'Product', category: 'sante', capsuleCount: 30, price: 100, stock: 50 }
let saved
function reset(products = [product]) {
  saved = JSON.stringify({ products, orders: [], complaints: [] })
  globalThis.localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value } }
}
const state = () => JSON.parse(saved)

test('cures persist total bottles and total price, with the same stock deduction', async () => {
  for (const months of [1, 2, 3]) for (const bundles of [1, 2, 3]) {
    reset()
    const order = await createOrder({ productId: 'p1', bundleQuantity: bundles, cureMonths: months, total: 1, status: 'delivered', restored: true })
    assert.equal(order.quantity, bundles * months)
    assert.equal(order.total, bundles * months * 100)
    assert.equal(state().products[0].stock, 50 - order.quantity)
    assert.equal(state().orders[0].total, order.total)
    assert.equal(order.status, 'new')
    assert.equal(order.restored, false)
    assert.equal(orderAmounts(order).inconsistent, false)
  }
})

test('ordinary bottles and packs use their own unit price without multiplying by pack contents', async () => {
  for (const category of ['sante', 'packs']) {
    reset([{ ...product, category, capsuleCount: 0, price: 200, packItems: [{ productId: 'other', quantity: 3 }] }])
    const order = await createOrder({ productId: 'p1', bundleQuantity: 2, cureMonths: 1 })
    assert.equal(order.quantity, 2)
    assert.equal(order.total, 400)
    assert.equal(state().products[0].stock, 48)
  }
})

test('total bottle quantities are never multiplied twice and inconsistent input is rejected', () => {
  assert.equal(purchaseRequest(product, { quantity: 4, cureMonths: 2 }).total, 400)
  assert.equal(purchaseRequest(product, { bundleQuantity: 2, quantity: 4, cureMonths: 2 }).quantity, 4)
  assert.throws(() => purchaseRequest(product, { bundleQuantity: 2, quantity: 2, cureMonths: 2 }))
  assert.throws(() => purchaseRequest(product, { quantity: 3, cureMonths: 2 }))
  assert.equal(lineTotal(10.1, 3), 30.3)
  assert.equal(lineTotal(1.005, 2), 2.02)
  assert.throws(() => lineTotal(Number.MAX_SAFE_INTEGER, 2))
  assert.deepEqual(orderAmounts({ quantity: 4, unitPrice: 100, total: 200 }), { total: 400, inconsistent: true })
  assert.equal(orderAmounts({ quantity: 4 }), null)
})

test('invalid selections, changed prices and exhausted stock leave no partial orders', async () => {
  reset()
  for (const input of [{ bundleQuantity: 0 }, { bundleQuantity: 1.5 }, { bundleQuantity: 100 }, { bundleQuantity: 2, unitPrice: 200 }, { bundleQuantity: 2, cureMonths: 2, quantity: 2 }]) {
    await assert.rejects(createOrder({ productId: 'p1', ...input }))
    assert.equal(state().orders.length, 0)
    assert.equal(state().products[0].stock, 50)
  }
  reset([{ ...product, stock: 2 }])
  const result = await Promise.allSettled([createOrder({ productId: 'p1', bundleQuantity: 1, cureMonths: 2 }), createOrder({ productId: 'p1', bundleQuantity: 1, cureMonths: 2 })])
  assert.equal(result.filter(item => item.status === 'fulfilled').length, 1)
  assert.equal(state().orders.length, 1)
  assert.equal(state().products[0].stock, 0)
})

test('Firebase sends order and stock as a single commit guarded by the product version', async () => {
  const sourceURL = new URL('./firebaseRest.js', import.meta.url)
  let source = await readFile(sourceURL, 'utf8')
  source = source.replaceAll('import.meta.env?.VITE_FIREBASE_PROJECT_ID', "'fixture-project'").replaceAll('import.meta.env?.VITE_FIREBASE_API_KEY', "'fixture-key'")
    .replace(/from '(\.\/[^']+)'/g, (_, path) => `from '${new URL(path, sourceURL).href}'`)
  const remote = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const originalFetch = globalThis.fetch
  const calls = []
  let conflict = false
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (options.method === 'POST') {
      if (conflict) return { ok: false, text: async () => 'FAILED_PRECONDITION' }
      return { ok: true, status: 200, json: async () => ({}) }
    }
    return { ok: true, status: 200, json: async () => ({
      name: 'projects/fixture-project/databases/(default)/documents/products/p1', updateTime: '2026-11-03T10:00:00Z',
      fields: { id: { stringValue: 'p1' }, name: { stringValue: 'Product' }, category: { stringValue: 'sante' }, capsuleCount: { integerValue: '30' }, price: { doubleValue: 100 }, stock: { integerValue: '10' } },
    }) }
  }
  try {
    const order = await remote.createOrder({ productId: 'p1', bundleQuantity: 2, cureMonths: 2 })
    assert.equal(order.total, 400)
    assert.equal(calls.length, 2)
    assert.ok(calls[1].url.includes('/documents:commit?'))
    const { writes } = JSON.parse(calls[1].options.body)
    assert.equal(writes.length, 2)
    assert.equal(writes[0].update.fields.quantity.doubleValue, 4)
    assert.equal(writes[0].update.fields.total.doubleValue, 400)
    assert.equal(writes[0].currentDocument.exists, false)
    assert.equal(writes[1].update.fields.stock.doubleValue, 6)
    assert.deepEqual(writes[1].updateMask.fieldPaths, ['stock'])
    assert.equal(writes[1].currentDocument.updateTime, '2026-11-03T10:00:00Z')
    conflict = true
    await assert.rejects(remote.createOrder({ productId: 'p1', bundleQuantity: 2, cureMonths: 2 }), /FAILED_PRECONDITION/)
    assert.equal(calls.length, 4)
  } finally { globalThis.fetch = originalFetch }
})
