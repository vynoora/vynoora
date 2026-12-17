import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesOrder, orderStockChange, phoneLink } from './orderManagement.js'
import { deleteOrder, updateOrderStatus } from './firebaseRest.js'

test('search matches customer names and formatted phone numbers', () => {
  const order = { name: 'Amélie Bennani', phone: '+212 612-345-678' }
  assert.equal(matchesOrder(order, 'amelie'), true)
  assert.equal(matchesOrder(order, ' 612 345 '), true)
  assert.equal(matchesOrder(order, 'other'), false)
  assert.equal(phoneLink(order.phone), '+212612345678')
})

test('delivered orders stay deducted when deleted; cancelled orders are not restored twice', () => {
  assert.equal(orderStockChange({ quantity: 3, status: 'delivered' }, 'delete'), 0)
  assert.equal(orderStockChange({ quantity: 3, status: 'cancelled', restored: true }, 'delete'), 0)
  assert.throws(() => orderStockChange({ quantity: 3 }, 'invalid'))
})

test('status changes persist with stock, reject insufficient stock and tolerate stale input', async () => {
  let saved
  globalThis.localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value } }
  const original = { id: 'order-1', productId: 'product-1', quantity: 3, status: 'new', restored: false }
  saved = JSON.stringify({ products: [{ id: 'product-1', stock: 7 }], orders: [original] })
  const state = () => JSON.parse(saved)
  await updateOrderStatus('local', original, 'confirmed')
  assert.equal(state().orders[0].status, 'confirmed')
  assert.equal(state().products[0].stock, 7)
  await updateOrderStatus('local', original, 'cancelled')
  await updateOrderStatus('local', original, 'cancelled')
  assert.equal(state().products[0].stock, 10)
  await updateOrderStatus('local', original, 'new')
  assert.equal(state().products[0].stock, 7)
  assert.equal(state().orders[0].restored, false)
  await updateOrderStatus('local', original, 'delivered')
  await deleteOrder('local', original)
  assert.equal(state().products[0].stock, 7)
  assert.equal(state().orders.length, 0)
  saved = JSON.stringify({ products: [{ id: 'product-1', stock: 1 }], orders: [{ ...original, status: 'cancelled', restored: true }] })
  await assert.rejects(updateOrderStatus('local', original, 'confirmed'), /Stock insuffisant/)
  assert.equal(state().orders[0].status, 'cancelled')
  assert.equal(state().products[0].stock, 1)
  await deleteOrder('local', original)
  assert.equal(state().products[0].stock, 1)
  await assert.rejects(deleteOrder('local', original), /supprimée/)
})
