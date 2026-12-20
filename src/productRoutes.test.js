import test from 'node:test'
import assert from 'node:assert/strict'
import { productPath, resolveProductRoute } from './productRoutes.js'

test('product links select by unique ID even when slugs are identical', () => {
  const products = [{ id: 'first', slug: 'vitamin', name: 'Collagène' }, { id: 'second', slug: 'vitamin', name: 'Weight Loss' }]
  assert.deepEqual(resolveProductRoute(productPath(products[1]), products), [products[1]])
  assert.deepEqual(resolveProductRoute('/produit/vitamin', products), products)
  assert.deepEqual(resolveProductRoute('/produit/id/missing', products), [])
  assert.deepEqual(resolveProductRoute('/produit/%zz', products), [])
  assert.deepEqual(resolveProductRoute('/produit/vitamin', [products[1]]), [products[1]])
})
