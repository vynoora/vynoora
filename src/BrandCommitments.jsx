const commitments = [
  { title: 'ONSSA', caption: 'La confiance, en premier', text: 'Tous nos compléments alimentaires sont approuvés par l’ONSSA, garantissant leur conformité aux normes marocaines.', icon: 'shield' },
  { title: 'Halal', caption: 'En accord avec vos valeurs', text: 'Nos compléments alimentaires sont formulés dans le respect des exigences Halal, pour vous accompagner dans votre routine bien-être en toute confiance.', icon: 'moon' },
  { title: '100 % naturel', caption: 'Le meilleur de la nature', text: 'Des compléments alimentaires d’origine naturelle, car votre santé est ce que vous avez de plus précieux.', icon: 'leaf' },
]

function CommitmentIcon({ type }) {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === 'shield' && <><path d="M24 5 39 11v12c0 10-9 17-15 20C18 40 9 33 9 23V11Z" /><path d="m16 24 6 6 12-13" /></>}
    {type === 'moon' && <><path d="M30 7A17 17 0 1 0 41 31 19 19 0 0 1 30 7Z" /><path d="m37 7 1.5 4.5L43 13l-4.5 1.5L37 19l-1.5-4.5L31 13l4.5-1.5Z" /></>}
    {type === 'leaf' && <><path d="M25 34C12 36 6 26 9 9c17-1 25 8 21 20M25 40c1-14-4-21-10-25" /><path d="M27 33c-1-11 5-17 16-18 1 15-6 23-16 18Zm0 2 10-12" /></>}
  </svg>
}

export default function BrandCommitments({ id = 'commitments-title' }) {
  return <section className="section commitmentsSection" aria-labelledby={id}>
    <div className="commitmentsShell">
      <header className="commitmentsIntro"><div><p className="eyebrow">L’esprit Vynoora · Nos engagements</p><h2 id={id}>La confiance commence<br /><em>par la qualité.</em></h2></div><div className="commitmentsSignature"><span className="commitmentsMonogram" aria-hidden="true">V</span><p lang="ar" dir="rtl">الجودة التي تستحق ثقتكم</p><span>VYNOORA · MODERN WELLNESS</span></div></header>
      <div className="commitmentsGrid">{commitments.map((item, index) => <article className="commitmentCard" key={item.title}><div className="commitmentCardTop"><span className="commitmentIcon"><CommitmentIcon type={item.icon} /></span><span className="commitmentNumber">0{index + 1}</span></div><p className="commitmentCaption">{item.caption}</p><h3>{item.title}</h3><p className="commitmentText">{item.text}</p><span className="commitmentRule" aria-hidden="true" /></article>)}</div>
    </div>
  </section>
}
