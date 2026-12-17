import { testimonials } from './storeData'

function Stars({ rating }) {
  return <span className="reviewStars" role="img" aria-label={`${rating} sur 5 étoiles`}>{Array.from({ length: 5 }, (_, index) => <svg key={index} width="16" height="16" viewBox="0 0 24 24" fill={index < rating ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17.3l-5.7 2.9 1.1-6.2-4.5-4.4 6.3-.9Z" /></svg>)}</span>
}

export default function ReviewsPage() {
  return <main className="section reviewsPage">
    <header className="reviewsHero"><div><p className="eyebrow">L’expérience Vynoora</p><h1>De petits gestes.<br /><em>De belles expériences.</em></h1><p>Une commande simple, une équipe à votre écoute et une attention portée à chaque détail.</p></div><span className="reviewsHeroQuote" aria-hidden="true">“</span><div className="reviewsHeroFooter"><span>Votre confiance nous inspire.</span><a href="/#produits">Découvrir nos produits <span aria-hidden="true">↗</span></a></div></header>
    <div className="reviewsSectionHeading"><div><p className="eyebrow">La parole aux clients</p><h2>Chaque expérience compte.</h2></div><span>{testimonials.length} exemples d’avis</span></div>
    <p className="reviewsDemoNote">Les avis ci-dessous sont des exemples de présentation, à remplacer par des témoignages clients authentiques.</p>
    <div className="reviewsCards">{testimonials.map((item, index) => {
      const [name, city] = item.name.split(', ')
      return <article className="customerReview" key={item.name}><header><Stars rating={item.rating} /><span className="reviewExample">Exemple d’avis</span></header><span className="reviewQuoteMark" aria-hidden="true">“</span><blockquote>{item.text}</blockquote><footer><span className={`reviewAvatar reviewAvatar-${index % 3}`} aria-hidden="true">{name[0]}</span><div><h3>{name}</h3><p>{city}</p></div><span className="reviewSignature" aria-hidden="true">V.</span></footer></article>
    })}</div>
    <aside className="reviewsContact"><div><h2>Nous sommes aussi là pour vous.</h2><p>Une question ou un souci avec votre commande ? Notre équipe est à votre écoute.</p></div><a className="secondaryBtn" href="/reclamation">Contacter notre équipe <span aria-hidden="true">↗</span></a></aside>
  </main>
}
