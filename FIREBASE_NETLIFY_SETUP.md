# Vynoora Firebase + Netlify setup

## Firebase: chno ghadi nhtajo menno

Site kayhtaj Firebase gha f 3 hajat:

- `Authentication`: bach admin ydkhol b email/password.
- `Firestore Database`: bach nkhzno `products`, `orders` w `complaints`.
- `Web API key` w `Project ID`: bach Netlify yconnecta m3a Firebase.

Admin page ma bqatch bayna f footer. Lien dyalha mkhbi f copyright: clic 3la `Vynoora` f `© 2026 Vynoora`. Direct link howa `/admin`, w ghadi ytlb login dyal admin.

1. Create a Firebase project.
2. Add a Web app and copy:
   - `apiKey`
   - `projectId`
3. Enable Authentication, then enable Email/Password.
4. Create the admin user email and password.
5. Enable Firestore Database in production mode.
6. Collections used by the site:
   - `products`
   - `orders`
   - `complaints` (created automatically on the first complaint)
7. In Netlify, add these environment variables:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_PROJECT_ID`

The site works locally without Firebase by using browser localStorage, but production should use Firestore.

Important: hiding `/admin` is just for UX. Security is done by Firebase Authentication + Firestore rules.

## Firestore rules

Replace `admin@vynoora.com` with your real admin email.

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null && request.auth.token.email == "admin@vynoora.com";
    }

    match /products/{productId} {
      allow read: if true;
      allow create, delete: if isAdmin();
      allow update: if isAdmin()
        || (
          request.resource.data.diff(resource.data).affectedKeys().hasOnly(["stock"])
          && request.resource.data.stock is number
          && request.resource.data.stock >= 0
          && request.resource.data.stock <= resource.data.stock
        );
    }

    match /settings/storefront {
      allow read: if true;
      allow write: if isAdmin();
    }

    match /complaints/{complaintId} {
      allow create: if request.resource.data.keys().hasOnly([
          "id", "name", "phone", "city", "address", "productName", "message", "status", "createdAt"
        ])
        && request.resource.data.id == complaintId
        && request.resource.data.status == "new"
        && request.resource.data.createdAt is string
        && request.resource.data.name is string && request.resource.data.name.size() > 0 && request.resource.data.name.size() <= 120
        && request.resource.data.phone is string && request.resource.data.phone.size() >= 9 && request.resource.data.phone.size() <= 30
        && request.resource.data.city is string && request.resource.data.city.size() > 0 && request.resource.data.city.size() <= 120
        && request.resource.data.address is string && request.resource.data.address.size() > 0 && request.resource.data.address.size() <= 400
        && request.resource.data.productName is string && request.resource.data.productName.size() > 0 && request.resource.data.productName.size() <= 200
        && request.resource.data.message is string && request.resource.data.message.size() > 0 && request.resource.data.message.size() <= 4000;
      allow read, update, delete: if isAdmin();
    }

    match /orders/{orderId} {
      allow create: if true;
      allow read, update, delete: if isAdmin();
    }
  }
}
```

## Accueil et contacts depuis l'administration

Le raccourci `Accueil & contacts` dans `/admin` permet de modifier :

- les textes et les liens des trois images du carrousel (liens directs HTTP/HTTPS ou chemins `/images/...`) ;
- les titres, paragraphes, textes des boutons et leurs destinations ;
- les quatre messages du bandeau supérieur ;
- le numéro WhatsApp, l'email et le compte Instagram.

Les textes ont des limites de longueur pour conserver la mise en page. Une fois les modifications enregistrées, elles sont appliquées immédiatement dans la session courante sans recharger la page. Les autres onglets locaux se synchronisent automatiquement. Avec Firebase, les visiteurs chargent les réglages à l'ouverture puis vérifient les changements toutes les 5 secondes.

Le numéro initial `0684304257` devient `https://wa.me/212684304257`. Il est affiché dans le pied de page et utilisé par le bouton WhatsApp flottant. L'email initial est `vynoora@gmail.com` et Instagram pointe vers le compte `vynoora_official` fourni.

Pour Firebase, publiez le bloc `settings/storefront` des règles ci-dessus. Les visiteurs peuvent lire les réglages publics, seuls les administrateurs peuvent les modifier. Le document est créé lors du premier enregistrement. Sans Firebase, les réglages sont conservés dans le navigateur et ne se partagent pas entre appareils.

Les badges Promo et l'ancien prix sont retirés de la boutique et de l'éditeur produit : seul le prix de vente est affiché.

## Calcul des commandes

Le prix enregistré dans le produit est le prix d'un seul flacon (ou d'un seul pack). La quantité commandée est toujours le nombre total de flacons/packs. Pour les cures : nombre de cures × nombre de mois = nombre de flacons. Exemple : 2 cures de 2 mois = 4 flacons ; à 100 MAD par flacon, le total est 400 MAD.

La fiche affiche le total de la sélection et précise le prix par unité. Le formulaire et l'enregistrement utilisent le même calcul, en centimes. Le prix et le stock sont relus avant l'enregistrement. Si le prix a changé, le client doit actualiser la page et confirmer à nouveau. Le stock et la commande sont enregistrés ensemble ; un conflit de stock fait échouer l'opération entière.

L'administration affiche le détail quantité × prix unitaire et le total calculé à partir du prix conservé dans la commande. Un ancien total incohérent est signalé pour vérification ; aucune ancienne commande n'est réécrite automatiquement.

## Réclamations

La page `/reclamation`, accessible depuis le menu et le pied de page, recueille le nom, le téléphone, la ville, l'adresse, le nom du produit et la description du problème. Aucune taille n'est demandée. Après l'envoi, le client reçoit une référence à conserver.

Les demandes apparaissent dans la section Réclamations de l'administration, les plus récentes en premier : recherche par nom ou téléphone, appel direct et suivi Nouvelle / En cours / Résolue. Ce suivi ne modifie pas le stock.

Pour Firebase, publiez les règles mises à jour ci-dessus avec le bloc `complaints` : les visiteurs peuvent créer une demande, seuls les administrateurs peuvent les consulter et changer leur état. La collection est créée lors du premier envoi. En mode local, les demandes restent dans le navigateur et ne sont pas partagées entre appareils.

## Netlify

Build settings:

```txt
Build command: npm run build
Publish directory: dist
```

The project already includes `netlify.toml` with SPA redirects, so direct links like `/produit/vynoora-mega-mass` work after refresh.

## Cloudinary images

In `/admin`, paste product images as Cloudinary URLs separated by commas (for example: `https://example.com/photo1.jpg, https://example.com/photo2.jpg`). The first URL becomes the product card image; the rest appear in the product detail gallery. Existing links separated by newlines are also supported.

## Packs et cures

La page `/packs` présente les packs uniquement. Le bouton `Explorer les packs` de l’accueil et le lien `Packs` du menu y mènent.

Dans l’éditeur d’un pack, `Produits inclus dans le pack` permet d’ajouter autant de références classiques que nécessaire, de mélanger les catégories et de régler la quantité de chacune. Un produit déjà sélectionné ne peut pas être ajouté en double : augmentez sa quantité. La composition est enregistrée dans `packItems`, affichée sur la fiche du pack et conservée dans la commande. Un pack possède son propre prix global et son stock en packs assemblés ; ses ventes ne débitent pas le stock des références vendues séparément.

- Dans l’éditeur produit, `Type / catégorie` permet de choisir `Pack` ou une catégorie classique. Un pack a son propre prix total, ses photos et son stock (en packs). Il apparaît dans la section `Packs` de la page d’accueil.
- Pour un produit classique, cochez `Ce produit contient 30 capsules` pour afficher les choix de cure de 1, 2 et 3 mois. Les anciens produits gardent leurs options simples tant que cette case n’est pas activée. Les packs n’affichent pas de cures.
- Une cure de 2 mois correspond à 2 flacons, une cure de 3 mois à 3 flacons. Le prix est multiplié par le nombre de flacons, sans remise automatique. Activez cette présentation uniquement lorsque le conditionnement et les indications du produit conviennent à ces durées.
- La quantité de cures multiplie encore le nombre de flacons : 2 cures de 3 mois = 6 flacons débités du stock. L’annulation restaure ces 6 flacons. Les commandes conservent `cureMonths`, `bundleQuantity`, `quantity` et le total recalculé depuis le prix du produit.
- Les 4 visuels temporaires du carrousel sont configurés dans `src/heroSlides.js`. Remplacez `src` et `alt` par les photos finales. `layout: 'split'` conserve l’image entière à côté du texte ; `layout: 'full'` affiche une bannière large entière, sans recadrage ni texte superposé. Le défilement est automatique toutes les 6 secondes, avec flèches, indicateurs, pause et respect de la réduction des animations.


## Gestion des commandes

La section Commandes pr?sente les coordonn?es du client, un lien d'appel t?l?phonique, l'adresse de livraison, le produit, les quantit?s, le contenu des packs et le total. Recherchez par nom ou t?l?phone, et filtrez par ?tat : Nouvelle, Confirm?e, Livr?e ou Annul?e.

Les changements d'?tat sont enregistr?s imm?diatement. Une annulation restitue le stock une seule fois. R?activer une commande annul?e r?serve ? nouveau les quantit?s et n?cessite un stock suffisant. Supprimer une commande nouvelle ou confirm?e restitue son stock ; supprimer une commande d?j? annul?e ou livr?e ne modifie pas le stock. La suppression d?finitive n?cessite une confirmation dans la carte.

Avec Firebase, les modifications de commande et de stock sont appliqu?es dans une seule op?ration atomique, avec contr?le des versions pour ?viter les modifications concurrentes. Les r?gles administrateur ci-dessus autorisent ces op?rations. Sans Firebase, elles sont enregistr?es dans le stockage local du navigateur.
