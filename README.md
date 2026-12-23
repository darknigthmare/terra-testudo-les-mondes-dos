# Terra Testudo — Les Mondes-Dos

**Terra Testudo** est un jeu de construction, d’exploration et de défense jouable dans un navigateur. Le joueur commence avec une petite maison sur le dos d’un tortillon, développe une ville vivante, nourrit la créature qui la porte, puis fait évoluer celle-ci jusqu’à la forme de **tortue-monde elder** capable de soutenir une région entière.

[Jouer à la version de production](https://terra-testudo-les-mondes-dos.vercel.app)

La version 3.0.0 propose une campagne guidée complète qui s’achève sur trois fins possibles, douze objectifs d’archipel optionnels, vingt-deux succès, un Grand Tour de six régions à parcourir, puis un mode libre à objectifs d’héritage, avec trois profils de sauvegarde, graine partageable et mode photo. Le projet est autonome : aucun compte, aucune API distante et aucune dépendance de production ne sont nécessaires.

## Lancer le jeu

### Méthode recommandée

1. Installer Node.js 22 ou plus récent.
2. Ouvrir un terminal dans le dossier du jeu.
3. Exécuter :

```bash
npm start
```

4. Ouvrir `http://localhost:4173` dans le navigateur.

Sous Windows, `start.bat` fait la même chose. Sous macOS ou Linux, utilisez `./start.sh` après lui avoir donné les droits d’exécution si nécessaire.

### Tests automatiques

```bash
npm run qa
```

La validation contrôle la syntaxe, les règles de contenu, le préache hors ligne, la lisibilité des pictogrammes, le serveur HTTP et 20 scénarios de simulation : sauvegardes corrompues, profils locaux, économie, voisinages, évolutions, expéditions, commerce, délais d’action, combats et restauration d’une partie. Les tests couvrent aussi la chronique, le codex, les dialogues, les fins, les succès et le mode photo. Une passe de rythme courte (40 parties par difficulté, graine et cadence fixes) vérifie les durées médianes par âge et les dépassements de prospérité dans des bandes de tolérance ; `node scripts/qa.mjs pacing` la lance seule. Une passe d’accessibilité courte et déterministe vérifie le piège de focus des modales, le fond inerte, la restauration du focus et les annonces live ; `node scripts/qa.mjs a11y` la lance seule.

### Simulation de rythme

```bash
npm run sim -- --games 3000
```

Le harnais `scripts/simulate.mjs` joue des parties entières sans navigateur, avec les règles réelles de `src/state.js`, à l’aide de plusieurs profils de joueur automatique (le profil `equilibre` est utilisé par défaut ; il construit, nourrit, évolue, expédie, résout les événements et referme les raids). Sa cadence est explicite : une décision toutes les 6 s de jeu (`--decision-every`) et au plus 2 bâtiments par décision (`--builds`). Ces valeurs sont écrites dans `meta.bot` du `summary.json` et rappelées en tête du résumé console, pour que les durées restent interprétables. Il imprime la durée médiane de chaque âge, la prospérité atteinte au moment de monter (rapportée au seuil de l’âge suivant, seul seuil réellement franchi), la part du temps d’âge où chaque prérequis d’évolution manque, les raids subis par heure, puis écrit dans `artifacts/sim/` un `summary.json`, les courbes `curves.csv` / `curves.svg` et un `ages.csv`. Il mesure aussi l’occupation des bâtiments (part de la carapace bâtie, types posés, postes requis face aux habitants actifs), la saturation du logement, le stock final et son accumulation (les ressources n’ont pas de plafond) ainsi que la couverture des événements, de leurs choix et des expéditions ; ces sections sont regroupées dans `coverage` du `summary.json`, et `curves.csv` gagne `housing_fill_p50`, `worker_efficiency_p50` et `stock_p50`. Les courbes sont des médianes par tranche de 5 min par défaut ; `--bucket` (en secondes) change la tranche et le libellé du tableau comme le `meta.bucketSeconds` du résumé suivent l’option.

Options utiles : `--max-minutes`, `--seed`, `--workers`, `--decision-every` et `--builds` pour simuler un joueur plus lent, `--bucket`, `--difficulty conte|voyage|tempete`. Chaque graine rejoue exactement la même partie, quel que soit le nombre de workers.

Profils de construction : `--bot equilibre|defensif|pacifique|explorateur|monuments`. `--bots equilibre,defensif,pacifique,explorateur,monuments` rejoue chaque profil avec la même graine, écrit un sous-dossier par profil (`summary.json`, `curves.csv`, `curves.svg`, `ages.csv`) puis un `comparison.json`, un `comparison-curves.csv` et un `comparison-ages.csv` ; la console affiche un tableau comparant campagne, durées par âge, dépassements de prospérité et raids. Les profils autres que `equilibre` plafonnent certains bâtiments pour éviter qu’une seule catégorie domine la partie.

Comparaison des difficultés : `--difficulties all` (ou `conte,voyage,tempete`) rejoue chaque difficulté demandée avec la même graine et la même cadence, `--difficulty` étant alors ignorée ; elle écrit un sous-dossier par difficulté (`summary.json`, `curves.csv`, `curves.svg`, `ages.csv`) puis un `comparison.json` à la racine de `--out`, et la console affiche un tableau comparant parties terminées, durées médiane, p10–p90 et moyenne de campagne, et part dans la cible de 4–8 h. `--bots` et `--difficulties` ne se combinent pas. `npm run sim:difficultes` lance la comparaison complète à cadence humaine (une décision toutes les 90 s, un bâtiment maximum par décision, plafond 600 min) sur 200 parties par difficulté dans `artifacts/sim/humain/`.

## Boucle de jeu

1. **Construire** sur les terrains de la carapace.
2. **Produire** bois, pierre, vivres, essence, perles et mécanismes.
3. **Loger** la population et conserver assez d’ouvriers.
4. **Nourrir la tortue**, maintenir sa vitalité et son harmonie.
5. **Accumuler prospérité et croissance** pour atteindre l’âge suivant.
6. **Explorer l’archipel** des créatures-mondes.
7. **Commercer, rallier ou combattre** les autres civilisations.
8. **Repousser les raids** maritimes et aériens qui frappent directement la carapace.

## Contenu jouable

- Cinq âges : Tortillon, Tortue nomade, Tortue-citadelle, Tortue ancienne et Tortue-monde elder.
- Carapace évolutive de 69 à 1597 cases, en disque sur toute la carapace, avec des faubourgs qui poussent selon la population.
- Plus de vingt bâtiments avec coûts, production, main-d’œuvre, défense et bonus de voisinage.
- Terrains spécialisés : prairie, sol fertile, forêt, roche, source sacrée et crête.
- Population, logement, ouvriers, harmonie, vitalité, satiété, prospérité et croissance.
- Grand Tour : six régions en cercle, chacune avec son décor 3D, ses rendements, ses raids, sa météo, ses sons et sa rencontre.
- La tortue a des humeurs, répond quand on la touche, garde la trace de ses défaites et parle en rêve.
- Cycle jour/nuit et météo influençant la production.
- Expéditions maritimes, aériennes et mixtes avec durée, danger et récompenses variables.
- Autres tortues-mondes, baleines-mondes, crabes-forteresses, raies célestes, léviathans et ruines.
- Voix de la Chorale des Profondeurs : six répliques en didascalies, sceau de baleine, ondes de chant sur la carte de l’archipel et accord choral procédural.
- Relations diplomatiques persistantes, commerce, exploration et assauts.
- Doctrine de guerre au choix (mer ou ciel), rôle propre à chaque assaillant, salve chargée des capitaines à renvoyer ou à briser.
- Combats automatiques visibles avec projectiles, portée, dégâts, abordages et destruction de bâtiments.
- 15 quêtes de campagne, 10 expéditions, 21 événements à choix et un journal de partie.
- Conclusion de campagne au dernier âge à trois fins — fédération, conquête ou sanctuaire — choisie par les relations, les combats et les monuments, puis huit objectifs d’héritage pour prolonger le mode libre.
- Douze objectifs d’archipel optionnels, un par faction, ouverts au fil des âges ; ils ne bloquent jamais les quinze quêtes de campagne.
- Épilogue personnalisé : temps de jeu, alliés, mondes vaincus, monde le plus fidèle et proverbe de la fin atteinte, repris dans la chronique exportable.
- Bestiaire de six créatures paisibles dans le codex, débloquées par âge.
- Vingt-deux succès de voyage, de la première évolution à la fin de campagne, avec progression visible dans la Chronique.
- Deux routes elder supplémentaires : Pèlerinage au sanctuaire et Convoi de la Fêlure.
- Trois difficultés.
- Réglages enregistrés avec la partie : animations réduites, taille du texte, contraste élevé, volumes séparés pour les effets et l’ambiance, et confirmation des actions destructrices.
- Trois profils de sauvegarde locaux, sauvegarde automatique et manuelle, export et import JSON.
- Graine partageable par le champ du menu ou par `?seed=…` dans l’URL, et lien de partage copiable depuis la Chronique.
- Mode photo : export PNG de la carapace avec plaque gravée au nom de la cité.
- Interface responsive pour ordinateur, tablette et téléphone.
- Son procédural et ambiance générée par Web Audio, accord choral de la Chorale.
- Accessibilité : navigation clavier complète, contraste élevé (réglage et préférence système), réduction des animations, trois tailles de texte, volumes séparés annoncés par leurs curseurs.
- Installation PWA et fonctionnement hors ligne après la première ouverture servie par HTTP.

## Commandes

| Commande | Action |
|---|---|
| Clic | Sélectionner une case, un monde ou poser un bâtiment |
| Molette | Zoomer ou dézoomer vers le pointeur, jusqu’au quartier |
| Glisser (souris ou doigt) | Déplacer la vue |
| Clic sur un assaillant ou V | Désigner la cible des défenses pendant un raid |
| Clic sur la tête de la tortue | Poser la main sur elle : elle répond selon son humeur |
| R / C / T | Ressac, repli, tir de barrage pendant un raid |
| Manette standard | Croix ou stick : parcourir ; A : agir ; B : annuler ; X / Y : construction et observatoire, ou ressac et barrage en raid ; RB : repli ; LB : cible ; gâchettes : zoom ; Select : archipel ; Start : pause |
| Pincement / glissement à deux doigts | Zoomer et déplacer la vue sur mobile |
| Boutons − / + / Recentrer (mobile) | Zoomer, dézoomer et recentrer la carapace |
| Double-clic | Recentrer la caméra |
| Flèches | Parcourir les cases de la carapace |
| Entrée | Inspecter une case ou construire sur la case sélectionnée |
| Échap | Annuler la construction et fermer les panneaux mobiles |
| Espace | Mettre en pause ou reprendre |
| 1 / 2 / 3 | Vitesse ×1 / ×2 / ×4 |
| B | Ouvrir le panneau de construction |
| M | Basculer entre la carapace et l’archipel |

## Structure du projet

```text
terra-testudo/
├── index.html                 Interface principale
├── styles.css                 Direction artistique et responsive
├── server.mjs                 Petit serveur HTTP sans dépendance
├── sw.js                      Cache hors ligne
├── manifest.webmanifest       Installation PWA
├── src/
│   ├── data.js                Âges, bâtiments, quêtes, ennemis et mondes
│   ├── state.js               Simulation, économie, progression et sauvegarde
│   ├── voyage.js              Grand Tour, régions et humeurs de la tortue
│   ├── endings.js             Trois fins de campagne et leur calcul
│   ├── render.js              Rendu Canvas 2D procédural
│   ├── world3d/               Monde 3D WebGL 2 : modèles, shaders, caméra, chargement par quartiers
│   ├── scenery.js             Mer, ciel, tortue et relief
│   ├── battle.js              Assaillants et effets de raid
│   ├── life.js                Chemins, habitants, bateaux et dirigeables
│   ├── audio.js               Sons et ambiance Web Audio
│   ├── music.js               Partition générative
│   ├── gamepad.js             Lecture de la manette
│   ├── icons.js               Pictogrammes gravés en SVG
│   └── main.js                Interface, contrôles et boucle principale
├── assets/                    Illustration de titre et icône PWA
├── scripts/qa.mjs             Validation de release sans dépendance
├── tests/state.test.mjs       Tests de simulation
├── tests/data.test.mjs         Contrats de contenu et de progression
├── tests/endings.test.mjs     Tests des fins de campagne
├── GAME_DESIGN.md             Bible du jeu : lore, campagne, plan de complétude
├── CODEX_GUIDE.md             Consignes pour poursuivre avec Codex
├── QA_REPORT.md               Résultats des vérifications techniques
├── docs/screenshots/          Captures bureau et mobile validées
└── CHANGELOG.md               Historique des versions
```

## Sauvegarde

La sauvegarde principale et l’autosauvegarde utilisent `localStorage`. L’export JSON permet de conserver une copie indépendante ou de transférer une partie vers un autre appareil. Les événements ouverts ne sont pas sauvegardés afin d’éviter une partie bloquée au chargement.

## Technologie

- HTML5 et CSS natifs.
- JavaScript ES Modules.
- WebGL 2 sans dépendance pour le monde en 3D ; Canvas 2D pour les libellés, les jauges et le rendu de secours.
- Web Audio pour les sons.
- Service Worker pour le cache hors ligne.
- Aucun framework et aucune dépendance de production.

## Licence

Code original distribué sous licence MIT. Le concept, les noms et les éléments graphiques procéduraux de ce projet sont originaux et s’inspirent du motif folklorique général de la tortue-monde.
