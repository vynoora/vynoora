import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPackItems } from './packContents.js'

const catalog = Array.from({ length: 80 }, (_, index) => ({ id: `product-${index}`, name: `Product ${index}`, category: index % 2 ? 'energie' : 'sante', images: [`/images/${index}.png`] }))
test('packs mix categories and support many different products with independent quantities', () => {
  const rows = catalog.map((product, index) => ({ productId: product.id, quantity: String(index + 1) }))
  const items = buildPackItems(rows, catalog)
  assert.equal(items.length, 80)
  assert.deepEqual(items[1], { productId: 'product-1', name: 'Product 1', quantity: 2, image: '/images/1.png' })
  assert.equal(items[79].quantity, 80)
})
test('invalid compositions cannot be saved', () => {
  assert.throws(() => buildPackItems([], catalog))
  assert.throws(() => buildPackItems([{ productId: 'missing', quantity: 1 }], catalog))
  assert.throws(() => buildPackItems([{ productId: 'product-0', quantity: 0 }], catalog))
  assert.throws(() => buildPackItems([{ productId: 'product-0', quantity: 1.5 }], catalog))
  assert.throws(() => buildPackItems([{ productId: 'product-0', quantity: 1 }, { productId: 'product-0', quantity: 2 }], catalog))
  assert.throws(() => buildPackItems([{ productId: 'pack', quantity: 1 }], [{ id: 'pack', category: 'packs' }]))
})
