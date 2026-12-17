import test from 'node:test'
import assert from 'node:assert/strict'
import { availableImages, parseImageLinks, productImages } from './productImages.js'

test('accepts comma-separated links and preserves Cloudinary transformation commas', () => {
  const first = 'https://res.cloudinary.com/demo/image/upload/c_fill,w_600,h_600/photo.jpg'
  const second = 'https://example.com/second.jpg'
  assert.deepEqual(parseImageLinks(`${first}, ${second}`), [first, second])
  assert.deepEqual(parseImageLinks(`${first},${second}`), [first, second])
  assert.deepEqual(parseImageLinks(`${first}، ${second}`), [first, second])
  assert.deepEqual(parseImageLinks(`${first}\r\n${second}`), [first, second])
})

test('keeps multiple image links in order and removes empty or duplicate entries', () => {
  assert.deepEqual(productImages([' /first.jpg\r', '', '/second.jpg', '/first.jpg', null]), ['/first.jpg', '/second.jpg'])
})

test('uses the next image when the first link fails without losing other photos', () => {
  assert.deepEqual(availableImages(['/first.jpg', '/second.jpg', '/third.jpg'], ['/first.jpg']), ['/second.jpg', '/third.jpg'])
  assert.deepEqual(availableImages(['/first.jpg'], ['/first.jpg']), [])
  assert.deepEqual(availableImages(undefined, []), [])
})
