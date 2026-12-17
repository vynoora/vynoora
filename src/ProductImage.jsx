import { useState } from 'react'
import { availableImages } from './productImages'

export default function ProductImage({ images, alt, ...props }) {
  const [failedImages, setFailedImages] = useState([])
  const image = availableImages(images, failedImages)[0]

  return image
    ? <img {...props} key={image} src={image} alt={alt} onError={() => setFailedImages(current => [...new Set([...current, image])])} />
    : <span className="imageUnavailable" role="img" aria-label={alt}>Image indisponible</span>
}
