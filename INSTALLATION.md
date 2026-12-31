# Installer la remise Gerfauts

Utiliser des comptes Google et GitHub **au nom du club** : les emails partent de ce compte Google, et les données des licenciés y sont stockées.

## 1. Publier la page une première fois
1. Créer un dépôt public GitHub, par exemple `gerfauts-10`.
2. Y déposer `index.html`, `logo-il-popolo.png` et `logo-cote-arete.png`. Ne jamais y déposer la liste des licenciés.
3. Activer GitHub Pages et noter l'adresse de la page.

## 2. Préparer le Google Sheet
1. Créer un Google Sheet, réservé aux personnes du club qui gèrent le partenariat.
2. Dans *Extensions > Apps Script*, coller `Code.gs` et renseigner `URL_PAGE` avec l'adresse de la page, `/` final compris.
3. Vérifier que le fuseau du projet Apps Script et celui du Google Sheet sont sur Paris.
4. Exécuter `installer` et accepter les autorisations. Les onglets `Licencies` et `Passages` sont créés.
5. Remplir `Licencies` : numéro, nom, prénom, email. Écrire `NON` dans `Actif` pour retirer l'accès à quelqu'un. Laisser `Jeton` et `Lien_Envoye_Le` vides.

## 3. Relier les deux
1. Dans Apps Script : *Déployer > Nouveau déploiement > Application Web*, exécuter en tant que *Moi*, accès *Tout le monde*.
2. Copier l'adresse obtenue dans `API_URL`, dans `index.html`, puis republier la page.
3. Après toute modification de `Code.gs`, publier une nouvelle version **du même déploiement**, sinon l'adresse change.

## 4. Tester avant d'écrire aux licenciés
1. Ne garder qu'une ligne de test dans `Licencies`, avec son propre email et un numéro commençant par 0 si le club en a.
2. Recharger le Google Sheet, puis menu *Gerfauts > Envoyer les liens personnels en attente*.
3. Sur un iPhone et un Android : ouvrir le lien reçu, valider dans chaque restaurant, puis essayer sans le lien avec licence et nom.
4. Valider deux fois de suite : `Passages` ne doit garder qu'une ligne par restaurant et par jour, avec le numéro complet.
5. Supprimer les lignes de test.

## 5. Lancer
1. Créer un QR code statique vers l'adresse de la page, le placer dans `notices.html`, puis imprimer en PDF.
2. Remplir la vraie liste et envoyer les liens. Google limite le nombre d'emails par jour : si tout ne part pas, relancer le menu le lendemain, les envois déjà faits ne sont pas répétés.

## Au quotidien
- **Lien perdu ou partagé :** sélectionner la ligne du licencié, puis *Gerfauts > Remplacer le lien de la ligne sélectionnée*. L'ancien lien cesse de fonctionner.
- **Bilan :** *Gerfauts > Mettre à jour le bilan*. Il compte les badges validés, pas les additions réellement remisées.
- **Fin d'accord :** garder le bilan, supprimer les lignes de `Passages` et les licenciés partis.
