export function parseImageLinks(text) {
  // Cloudinary transformation paths can contain commas inside a single URL.
  return productImages(text.split(/\r?\n|[,،]\s*(?=https?:\/\/|\/)/i))
}

export function productImages(images = []) {
  return [...new Set(images.filter(image => typeof image === 'string').map(image => image.trim()).filter(Boolean))]
}

export function availableImages(images, failedImages) {
  return productImages(images).filter(image => !failedImages.includes(image))
}
