import { useEffect, useState } from 'react'
import { heroSlides as defaultHeroSlides } from './heroSlides'

export default function HeroCarousel({ slides: heroSlides = defaultHeroSlides }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReducedMotion(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (heroSlides.length < 2 || paused || interacting || reducedMotion) return undefined
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % heroSlides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [paused, interacting, reducedMotion, index, heroSlides.length])
  const move = (offset) => setIndex(current => (current + offset + heroSlides.length) % heroSlides.length)
  return (
    <section className="campaignCarousel" aria-label="Les univers Vynoora" aria-roledescription="carrousel" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocus={() => setInteracting(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false) }} onKeyDown={event => { if (event.key === 'ArrowRight') { event.preventDefault(); move(1) } if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1) } }}>
      {heroSlides.map((slide, position) => (
        <article key={position} className={`campaignSlide ${slide.layout === 'full' ? 'fullCampaign' : ''} ${slide.title.length + slide.accent.length > 58 ? 'longCampaignCopy' : ''}`} hidden={position !== index} aria-roledescription="diapositive" aria-label={`${position + 1} sur ${heroSlides.length}`}>
          <div className="campaignCopy"><span className="campaignTag">✦ {slide.tag}</span>{position === 0 ? <h1>{slide.title}<br /><em>{slide.accent}</em></h1> : <h2>{slide.title}<br /><em>{slide.accent}</em></h2>}<p>{slide.text}</p><a className="primaryBtn" href={slide.href}>{slide.cta}<span aria-hidden="true">↗</span></a><span className="campaignSignature">VYNOORA · MODERN WELLNESS</span></div>
          <img className="campaignImage" src={slide.src} alt={slide.alt} fetchPriority={position === 0 ? 'high' : 'auto'} />
        </article>
      ))}
      {heroSlides.length > 1 && <div className="campaignControls"><button type="button" onClick={() => move(-1)} aria-label="Image précédente">‹</button><div className="campaignDots">{heroSlides.map((slide, position) => <button type="button" key={position} aria-label={`Voir l’image ${position + 1}`} aria-current={position === index ? 'true' : undefined} onClick={() => setIndex(position)} />)}</div><button type="button" onClick={() => move(1)} aria-label="Image suivante">›</button><span className="slideCounter" aria-live={paused || interacting ? 'polite' : 'off'}>{String(index + 1).padStart(2, '0')} / {String(heroSlides.length).padStart(2, '0')}</span><button className="pauseSlide" type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Reprendre le défilement' : 'Mettre le défilement en pause'} aria-pressed={paused}>{paused ? '▶' : 'Ⅱ'}</button></div>}
    </section>
  )
}
