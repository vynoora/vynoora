export default function AdminQuickAccess({ products, orders, complaints, onAddProduct }) {
  const shortcuts = [
    { href: '#admin-stock', title: 'Stock', detail: `${products.length} produits au catalogue`, path: 'm12 3 9 5v9l-9 5-9-5V8Zm0 10 9-5M12 13 3 8m9 5v9M7 5.8l10 5.6' },
    { href: '#admin-product-editor', title: 'Ajouter un produit', detail: 'Créer une nouvelle fiche', path: 'M12 5v14M5 12h14', onClick: onAddProduct },
    { href: '#orders-title', title: 'Commandes', detail: `${orders.filter(item => item.status === 'new').length} nouvelle(s) à traiter`, path: 'M8 5H5v16h14V5h-3M9 3h6v4H9ZM8 12h8M8 16h5' },
    { href: '#complaints-title', title: 'Réclamations', detail: `${complaints.filter(item => item.status === 'new').length} nouvelle(s) demande(s)`, path: 'M21 4H3v14h5l4 4v-4h9ZM7 9h10M7 13h6' },
    { href: '#admin-site-settings', title: 'Accueil & contacts', detail: 'Textes, images et WhatsApp', path: 'M4 4h16v16H4ZM4 9h16M9 9v11' },
  ]
  return <nav className="adminQuickAccess" aria-label="Accès rapide à l’administration">{shortcuts.map(shortcut => <a key={shortcut.href} href={shortcut.href} onClick={shortcut.onClick}><span className="adminShortcutIcon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={shortcut.path} /></svg></span><span className="adminShortcutCopy"><strong>{shortcut.title}</strong><small>{shortcut.detail}</small></span><span className="adminShortcutArrow" aria-hidden="true">↗</span></a>)}</nav>
}
