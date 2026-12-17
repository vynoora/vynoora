import test from 'node:test'
import assert from 'node:assert/strict'
import { hasCures, purchaseSummary } from './purchase.js'

const product = { capsuleCount: 30, category: 'sante', stock: 8, price: 199 }
test('30-capsule products offer exactly 1, 2, 3 month quantities', () => {
  for (const months of [1, 2, 3]) {
    const selection = purchaseSummary(product, 2, months)
    assert.equal(selection.quantity, 2 * months)
    assert.equal(selection.total, 398 * months)
  }
  assert.throws(() => purchaseSummary(product, 1, 6))
})
test('packs, other presentations and older products have no cures', () => {
  for (const other of [{ ...product, category: 'packs' }, { ...product, capsuleCount: 60 }, { ...product, capsuleCount: undefined }]) {
    assert.equal(hasCures(other), false)
    assert.throws(() => purchaseSummary(other, 1, 2))
    assert.equal(purchaseSummary(other, 2, 1).quantity, 2)
  }
})
test('rejects invalid amounts, unsupported cures and total bottles beyond stock', () => {
  for (const quantity of [0, -1, 1.2, NaN, Infinity, '']) assert.throws(() => purchaseSummary(product, quantity, 1))
  assert.throws(() => purchaseSummary(product, 3, 3), /Stock/)
  assert.throws(() => purchaseSummary({ ...product, stock: 0 }, 1, 1))
  assert.throws(() => purchaseSummary(product, 1, 0))
})
test('money totals use cents rather than floating point residue', () => {
  assert.equal(purchaseSummary({ ...product, price: 10.1 }, 1, 3).total, 30.3)
})
