import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { defaultSiteSettings, validateSiteSettings, whatsappLink } from './siteSettings.js'
import { listenSiteSettings, saveSiteSettings } from './firebaseRest.js'

test('defaults validate and Moroccan WhatsApp numbers use international links', () => {
  const settings = validateSiteSettings(defaultSiteSettings)
  assert.equal(settings.slides.length, 3)
  assert.equal(whatsappLink('0684304257'), 'https://wa.me/212684304257')
  assert.equal(whatsappLink('+212 684 304 257'), 'https://wa.me/212684304257')
  assert.equal(whatsappLink('00212684304257'), 'https://wa.me/212684304257')
  assert.equal(settings.email, 'vynoora@gmail.com')
  assert.equal(whatsappLink('123'), '')
})

test('settings reject unsafe links, oversized text and incomplete carousels', () => {
  for (const patch of [
    { whatsapp: 'not-a-phone' }, { email: 'invalid' }, { instagram: 'javascript:alert(1)' }, { instagram: 'https://instagram.com.example.org/' },
    { slides: [] }, { announcements: ['only one'] },
    { slides: defaultSiteSettings.slides.map((slide, index) => index ? slide : { ...slide, src: 'data:text/html,unsafe' }) },
    { slides: defaultSiteSettings.slides.map((slide, index) => index ? slide : { ...slide, title: 'x'.repeat(41) }) },
    { slides: defaultSiteSettings.slides.map((slide, index) => index ? slide : { ...slide, href: 'javascript:alert(1)' }) },
  ]) assert.throws(() => validateSiteSettings({ ...defaultSiteSettings, ...patch }))
})

test('saving applies immediately, survives reload and synchronizes local tabs', async () => {
  const values = new Map()
  globalThis.localStorage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) }
  globalThis.window = new EventTarget()
  window.setInterval = () => 1
  window.clearInterval = () => {}
  let current
  let failure = ''
  const stop = listenSiteSettings(value => { current = value }, value => { failure = value })
  assert.equal(current.whatsapp, '0684304257')
  const next = structuredClone(defaultSiteSettings)
  next.whatsapp = '0612345678'
  next.slides[0].title = 'Un nouveau titre'
  next.slides[0].src = 'https://example.com/banner.jpg'
  const pending = saveSiteSettings('local-admin', next)
  assert.equal(current.whatsapp, '0612345678')
  assert.equal(current.slides[0].title, 'Un nouveau titre')
  const saved = await pending
  assert.equal(current.slides[0].src, saved.slides[0].src)
  stop()
  const stopReload = listenSiteSettings(value => { current = value }, value => { failure = value })
  assert.equal(current.whatsapp, '0612345678')
  values.set('vynoora-site-settings', JSON.stringify({ ...saved, whatsapp: '0677777777' }))
  const event = new Event('storage')
  Object.defineProperty(event, 'key', { value: 'vynoora-site-settings' })
  window.dispatchEvent(event)
  assert.equal(current.whatsapp, '0677777777')
  assert.equal(failure, '')
  const previous = values.get('vynoora-site-settings')
  await assert.rejects(saveSiteSettings('', next))
  await assert.rejects(saveSiteSettings('local-admin', { ...next, slides: [] }))
  assert.equal(values.get('vynoora-site-settings'), previous)
  stopReload()
})

test('Firebase settings read the public document and save only with admin credentials', async () => {
  const sourceURL = new URL('./firebaseRest.js', import.meta.url)
  const source = (await readFile(sourceURL, 'utf8'))
    .replaceAll('import.meta.env?.VITE_FIREBASE_PROJECT_ID', "'fixture-project'")
    .replaceAll('import.meta.env?.VITE_FIREBASE_API_KEY', "'fixture-key'")
    .replace(/from '(\.\/[^']+)'/g, (_, path) => `from '${new URL(path, sourceURL).href}'`)
  const remote = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const originalFetch = globalThis.fetch
  const calls = []
  globalThis.window = new EventTarget()
  window.setInterval = () => 1
  window.clearInterval = () => {}
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (options.method === 'PATCH') return { ok: true, status: 200, json: async () => ({}) }
    return { ok: false, status: 404, text: async () => 'not found' }
  }
  try {
    await new Promise((resolve, reject) => {
      const stop = remote.listenSiteSettings(value => { try { assert.equal(value.whatsapp, '0684304257'); stop(); resolve() } catch (error) { reject(error) } }, error => { if (error) reject(new Error(error)) })
    })
    assert.ok(calls[0].url.includes('/settings/storefront?'))
    await remote.saveSiteSettings('admin-token', defaultSiteSettings)
    assert.equal(calls[1].options.headers.Authorization, 'Bearer admin-token')
    assert.equal(JSON.parse(calls[1].options.body).fields.slides.arrayValue.values.length, 3)
  } finally { globalThis.fetch = originalFetch }
})
