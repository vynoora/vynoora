import test from 'node:test'
import assert from 'node:assert/strict'
import { complaintDetails } from './complaints.js'
import { createComplaint, updateComplaintStatus, listenComplaints } from './firebaseRest.js'

const details = { name: ' Amine ', phone: '0612345678', city: 'Casablanca', address: '10 rue exemple', productName: 'Collagen Marin', message: 'Le produit reçu ne correspond pas à ma commande.' }

test('validates complaint details and excludes unexpected fields', () => {
  assert.deepEqual(complaintDetails({ ...details, size: 'XL', status: 'resolved' }), { ...details, name: 'Amine' })
  assert.throws(() => complaintDetails({ ...details, phone: '123' }), /téléphone/)
  assert.throws(() => complaintDetails({ ...details, message: ' ' }))
  assert.throws(() => complaintDetails({ ...details, message: 'a'.repeat(4001) }))
})

test('saves and lists complaints in an existing local store without changing stock or orders', async () => {
  let saved = JSON.stringify({ products: [{ id: 'p1', stock: 10 }], orders: [{ id: 'o1' }] })
  globalThis.localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value } }
  const complaint = await createComplaint({ ...details, status: 'resolved' })
  assert.equal(complaint.status, 'new')
  assert.ok(complaint.id)
  const state = () => JSON.parse(saved)
  assert.equal(state().complaints[0].message, details.message)
  const patch = await updateComplaintStatus('local-admin', complaint.id, 'in_progress')
  assert.equal(patch.status, 'in_progress')
  await updateComplaintStatus('local-admin', complaint.id, 'resolved')
  assert.equal(state().complaints[0].status, 'resolved')
  assert.equal(state().complaints[0].productName, 'Collagen Marin')
  assert.equal(state().products[0].stock, 10)
  assert.equal(state().orders[0].id, 'o1')
  await assert.rejects(updateComplaintStatus('', complaint.id, 'resolved'))
  await assert.rejects(updateComplaintStatus('local-admin', complaint.id, 'invalid'))
  const second = await createComplaint({ ...details, name: 'Deuxième client' })
  const data = state()
  data.complaints.find(item => item.id === second.id).createdAt = '2099-01-01T00:00:00Z'
  saved = JSON.stringify(data)
  globalThis.window = { setInterval: () => 1, clearInterval: () => {} }
  await new Promise((resolve, reject) => {
    const stop = listenComplaints('local-admin', items => {
      try { assert.equal(items[0].id, second.id); stop(); resolve() } catch (error) { reject(error) }
    }, reject)
  })
})
