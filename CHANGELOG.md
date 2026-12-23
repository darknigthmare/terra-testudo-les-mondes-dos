# Historique des versions

## 3.0.0 — Le Grand Tour

- **Voyager.** La tortue suit le Grand Tour de la bible : six eaux en cercle (Mer d'Écume, Jardins de varech, Atolls et ruines, Chaîne basaltique, Hauts-Courants, Fosses). On choisit le cap dans l'onglet Archipel ; la route dure une minute et coûte des vivres. Chaque région change les rendements, la météo, le type et le rythme des raids. Boucler le tour rapporte essence, prospérité et un succès.
- **Voir.** Un décor 3D par région, qui défile pendant que la tortue nage : récifs à fanal et baleines qui soufflent, forêts de varech et radeaux de pèlerins, anneaux de sable et arches de l'Aube, orgues de basalte, îlots suspendus et raies célestes, côtes géantes et méduses-lanternes. Couleur de l'eau, brume et vent suivent. Dans les Fosses, le Long Silence passe parfois, jamais en entier.
- **La tortue vit.** Humeur affichée (âge, faim, blessures, harmonie), tête basse quand elle souffre, nage plus large en route. On peut poser la main sur elle : elle lève la tête et répond. Une défaite ouvre une fissure sur la carapace ; une victoire la referme d'une couture d'or.
- **La guerre a des choix.** Doctrine de la Marée ou du Zénith. Chaque assaillant a un rôle (pillage, flanc, toits, foudre). Les capitaines s'arrêtent et chargent une salve : le Repli la renvoie, le Ressac la brise. Les raids disent quel monde les envoie, et le bilan montre ce qui a été pillé.
- **La cité réagit.** Les habitants courent chez eux à l'alerte, les veilleurs tiennent les défenses. Un bâtiment abîmé se couvre de gravats et d'un échafaudage, fume encore après le raid, puis se redresse à la réparation. Bouton « Réparer les bâtiments abîmés ».
- **Récit.** 19 répliques nouvelles : les personnages terminent leur parcours, la tortue parle en rêve. Six rencontres de région. Codex : régions, voix et les six ères de l'histoire (82 entrées).
- **Son.** Craquements de carapace, cloches lointaines, chants de baleine et de raie, grondement des Fosses ; charge et salve du capitaine.
- Corrigé : la Fête du sel neuf bloquait la partie pour toujours quand les vivres manquaient. Chaque évènement a désormais une issue gratuite, contrôlée par les tests.

## 2.2.0 — La mer riposte

- Les assaillants tirent en approchant : boulets des navires et des planeurs, bombes des bombardiers, venin du rejeton abyssal, foudre de la raie-tempête. Chaque tir entame un peu la vitalité et réduit d'autant le choc final. Le repli arrête 70 % de ces dégâts.
- La tortue vit le raid : elle suit des yeux la cible désignée ou l'ennemi le plus proche, rentre tête et nageoires pendant le repli, lève les nageoires puis frappe l'eau pour lancer le ressac, et accuse le coup quand un ennemi touche la carapace.
- Nouveaux sons, placés à gauche ou à droite selon l'action : explosions, coques qui craquent, chutes en mer, canons, venin, foudre, carapace touchée, dôme. Les cascades grondent davantage quand on s'approche.
- La vue recule encore pendant un raid : la tête de la tortue et les navires proches restent à l'écran.
- Corrigé : un ennemi achevé pouvait réexploser à chaque image jusqu’à la fin du raid (depuis la 2.1.0).
- Corrigé : les tirs en vol restaient figés en l'air à la fin d'un raid.

## 2.1.0 — Le feu, l’écume et les nuages

- Raids en relief : tirs en cloche avec éclair et fumée, explosions, gerbes d’eau, sillages. Les coques se brisent en deux et sombrent, les volants tombent en vrille.
- Ressac : une vraie vague quitte la carapace et soulève les navires. Repli : un dôme d’écailles se referme sur la cité. Les bâtiments très abîmés brûlent pendant le raid.
- La vue recule davantage pendant un raid pour garder les assaillants à l’écran.
- Corrigé : les assaillants détruits disparaissaient sans explosion ni épave, en 3D comme en 2D.
- Cascades : au fond, une grande chute tombe d’une falaise dans un lac. Devant, deux rivières serpentent puis sautent dans la mer, avec brume, bouillon et ronds dans l’eau.
- Nuages : cumulus à base plate et sommets bourgeonnants, ombre propre et lisière dorée, éclairs à l’intérieur pendant l’orage. Ils s’affinent d’une image à l’autre et ne cachent plus la tortue.

## 2.0.0 — Un monde en relief

- La carapace passe en vraie 3D (WebGL 2 écrit dans le jeu, sans dépendance). Sans WebGL 2, ou si l’appareil ne suit pas, le dessin 2D prend le relais. Réglage « Qualité des images » : Automatique, Élevée, Légère.
- Corrigé : les panneaux étaient recréés chaque seconde, et un toucher tombant à ce moment-là était perdu.
- Construire au doigt : une nouvelle partie s’ouvre sur la carapace et non sur un panneau ; choisir un bâtiment referme le panneau, éclaire les terrains possibles et affiche une barre avec le prix, « Changer » et « Terminer ». On pose autant de bâtiments que voulu. Les répliques ne couvrent plus la liste.
- Eau : houle en relief, transparence selon la profondeur, reflets du ciel, écume contre la carapace, sillage, ronds de pluie, cascades et bassins.
- Ciel : soleil, lune, étoiles, aube et crépuscule, ombres portées, fenêtres et rues éclairées la nuit.
- Nuages volumétriques, toujours écartés de la cité, et leur ombre au sol. Les six météos changent ciel, mer, brume et sols mouillés, en fondu.
- Modèles neufs, tous créés en code : tortue, montagnes frontières boisées et enneigées, 24 bâtiments, faubourgs, arbres, navires, assaillants et créatures de l’archipel.
- Chargement par quartiers : version lointaine partout, version détaillée seulement là où l’on regarde, libérée ensuite.
- Règles, équilibrage et sauvegardes inchangés.

## 1.6.0 — La mégalopole sur le dos

- La cité épouse la carapace : un disque de cases, vu en ovale, remplace le carré. Seule la couronne d’écailles dépasse.
- Échelle : 69, 177, 421, 861 puis 1597 cases selon l’âge (49 à 441 auparavant). Les cases rapetissent à l’écran, la tortue garde sa taille.
- Faubourgs : maisons, immeubles puis tours poussent seuls autour des bâtiments avec la population. Ce sont des décors : la case reste constructible, et ils s’estompent pendant la pose.
- Plafonds d’habitants des trois derniers âges : 110, 400 et 1200 (80, 170 et 320 auparavant).
- Zoom jusqu’au quartier, centré sur le pointeur ; la vue suit la case choisie au clavier. Au doigt, choisir un bâtiment rapproche la vue.
- La ville vue de loin est peinte une seule fois, puis réutilisée à chaque image.
- Les anciennes sauvegardes gardent leur cité, replacée au centre du disque.

## 1.5.0 — La tortue se défend

- Raids actifs : trois pouvoirs de la tortue (ressac, repli, tir de barrage) avec coût et recharge, et une cible désignée que les défenses visent d’abord et frappent 20 % plus fort.
- Vagues à la mesure de la cité : une ville bien armée attire une flotte plus forte, menée par un capitaine dès le deuxième âge. Les assaillants chargent plus vite ; un raid dure environ 30 secondes.
- Les six assaillants ont une vraie silhouette animée. Traînées de tir, impacts, dégâts chiffrés, épaves, onde du ressac et secousse à l’abordage ; tout s’efface en mouvement réduit.
- Rangs : chaque bâtiment non unique peut passer au rang 2, puis 3 (rendement ×1,4 et ×1,8), selon l’âge atteint.
- Cité vivante : chemins, habitants, lanternes, navires et dirigeables ; les bâtiments sortent de terre et chaque nouvel âge a sa scène.
- Son : musique générative de jour, de nuit et de raid, réverbération, mer, vent et pluie selon la météo, nouveaux effets, réglage de la musique. Le son se coupe quand l’onglet est masqué.
- Contrôles : vue déplacée à la souris ou au doigt, zoom amorti, manette standard.
- Confort : trois avis au plus à l’écran, qui ne couvrent plus les fenêtres ni les pouvoirs sur téléphone. La finesse du rendu baisse d’elle-même sur les écrans denses trop lents.
- Fenêtres de nouveau centrées sur téléphone.
- Les sauvegardes antérieures restent lisibles, y compris en plein raid.

## 1.4.0 — La mer respire

- Océan vu du ciel : houle, reflets, crêtes, nappe de soleil ou de lune et plancton lumineux la nuit. Les nuages projettent leur ombre et l’étrave de la tortue laisse un sillage.
- Tortue redessinée : nageoires animées, tête, œil, carapace épaisse aux écailles striées ; la patine et la mousse progressent avec l’âge.
- Relief et cité : sol texturé, falaises stratifiées, arbres et rochers modelés, volume et ombre portée pour les 24 bâtiments, fumées et lampes à la nuit tombée.
- Les six météos se voient désormais à l’écran. Les éclairs lointains restent doux, rares, et disparaissent en mouvement réduit.
- Archipel : hauts-fonds, écume et créatures-mondes détaillées.
- Menu : « Fonder mon monde » et « Continuer » restent visibles sur les écrans peu hauts ; la ligne du jour et de la météo tient sur une seule ligne.
- L’eau est calculée à basse résolution ; sol, carapace et bâtiments sont mis en cache. Règles, équilibrage et format de sauvegarde inchangés.

## 1.3.0 — Les Portes du large

### Confort et rejouabilité

- Trois profils de sauvegarde locaux dans le menu principal, avec résumé de la cité, du jour et du rang ; le profil 1 garde les clés historiques et les anciennes parties restent lisibles. La suppression et la reprise ne touchent que le profil actif.
- Graine partageable : le champ « Graine » du menu et le paramètre `?seed=…` de l’URL rejouent le même archipel ; la Chronique affiche la graine et copie un lien de partage.
- Mode photo : composition PNG 1400×900 de la carapace avec une plaque gravée (nom de la cité, tortue, rang, jour, difficulté et graine), prévisualisée dans une modale accessible puis téléchargée.
- Réglage « Confirmer les actions destructrices » : démolition et sortie de partie ne demandent plus de confirmation quand il est désactivé.
- Statistiques de fin complétées : âge atteint, héritages, succès et monde le plus fidèle s’ajoutent au temps de jeu, aux mondes alliés ou vaincus et aux ennemis abattus.

### Contenu

- Vingt succès de voyage dans la Chronique (jalons d’âge, quêtes, défense, commerce, exploration, archipel, codex et fin), annoncés par message et conservés dans la sauvegarde.
- Cinq nouveaux événements à choix portent le total à quinze : chant de la baleine, péage des marées, rouille des ancres, orage sur les greniers et Première Carapace.
- Deux routes elder supplémentaires, le Pèlerinage au sanctuaire et le Convoi de la Fêlure, portent le tableau des expéditions à dix.
- Chronique exportable enrichie d’une section « Les succès » ; sommaire collant à cinq entrées, la marge de saut suivant la hauteur réelle du sommaire.

### Diplomatie, Long Silence et sons

- Diplomatie à cinq paliers : Hostile, Méfiant, Neutre, Allié et Fédéré, chacun avec son nom, sa couleur et sa règle dans l’inspecteur du monde. Le commerce reste fermé sous −25 ; un Allié verse 15 % de butin en plus ; un Fédéré verse 30 % de plus et sa route permanente revient en 16 s.
- Scène unique du Long Silence à l’âge elder, la campagne achevée, dès qu’un léviathan a été approché ou vaincu : « Achever le rêve », « Endormir le Silence » ou « Le laisser partir », avec effets durables, sauvegarde de l’issue et ligne dans la Chronique.
- Ambiance par âge : cordes filtrées dès le deuxième âge, chœurs vibrés au troisième, bourdon grave des Fosses pendant un raid léviathan ou la scène du Long Silence ; le raid sonne comme un tambour et la plongée comme un souffle grave.
- Contrat de longueurs de la bible §13.2 vérifié par les tests sur les bâtiments, quêtes, événements et expéditions.

### La voix de la Chorale et finition

- Voix de la Chorale des Profondeurs (baleines) : six répliques en didascalies — première baleine-monde approchée, chant sous la coque et ses deux réponses, trois issues du Long Silence — avec sceau de baleine dessiné, liseré turquoise, texte en italique et accord choral de trois notes.
- Ondes de chant au-dessus des baleines de la Chorale dans la carte de l’archipel ; événements résolus conservés dans la sauvegarde (`resolvedEvents`).
- Finition des textes et de l’accessibilité : écran de titre sans anglicisme, focus visible sur tous les contrôles dont les résumés du codex, respect de `prefers-contrast: more`, réglages reliés à leurs descriptions, curseurs de volume avec valeur accessible et sorties muettes, contrastes de la bulle et du sceau vérifiés par `npm run qa`.

### Release

- Version 1.3.0, cache hors ligne et tests alignés ; nouveaux tests des succès, du mode photo et de l’ambiance par âge, contrôles d’accessibilité et de contenu mis à jour.

## 1.2.0 — Les Trois Fins

### Campagne

- Trois fins de campagne — fédération des géants, siècle de la carapace ou rêve sur son dos — choisies par les relations, les mondes vaincus et les monuments bâtis.
- Conclusion enrichie : temps de jeu, mondes alliés, mondes vaincus et ennemis abattus, avec épilogue et proverbe propres à la fin atteinte.
- Chronique exportable complétée par la fin choisie et le monde le plus fidèle.

### Objectifs et codex

- Douze objectifs d’archipel optionnels, un par faction, ouverts au fil des âges et récompensés en perles, essence ou mécanismes ; ils ne bloquent jamais les quinze quêtes de campagne et leur progression est sauvegardée.
- Bestiaire de six créatures paisibles dans le codex, débloquées par âge.

### Release

- Version 1.2.0 et cache hors ligne alignés ; tests des fins et des objectifs d’archipel ajoutés à `npm run qa`.

## 1.1.0 — L’Héritage des carapaces

### Campagne et longévité

- Extension à 15 quêtes, 8 expéditions et 10 événements narratifs originaux.
- Ajout d’une conclusion de campagne au dernier âge et de huit héritages de mode libre.
- Première exploration pleinement récompensée, revisites réduites et délais cohérents pour le commerce, l’exploration et les assauts.
- Contribution des constructions recalculée après réparation, démolition ou destruction pour supprimer les gains permanents indus.
- Sauvegarde restaurée depuis la copie valide la plus récente, avec assainissement des données importées ou anciennes.
- Premier événement et premier raid retardés afin de laisser le temps d’installer la cité et ses défenses.

### Expérience

- Nouvelle illustration de titre originale produite pour Terra Testudo.
- Remplacement du texte d’ouverture par un prologue progressif en trois scènes qui suspend la simulation.
- Ajout de la navigation complète au clavier sur la grille, d’annonces accessibles et d’indicateurs de progression explicites.
- Amélioration du focus, de la fermeture à Échap et de la stabilité des modales lors des rafraîchissements de simulation.
- Aide conservée dans la barre mobile et confirmation avant d’écraser une sauvegarde existante.
- Remplacement des glyphes typographiques par des pictogrammes gravés, dessinés et redessinés pour rester lisibles aux tailles réelles de l’interface : bâtiments, expéditions, créatures-mondes, quêtes, événements, terrain et contrôles.
- Pictogrammes d’ennemis tracés sur le canvas avec `Path2D`, sur la même grille et le même trait que les icônes de l’interface.
- Réglages d’accessibilité enregistrés avec la partie : réduction des animations (interface et carapace), trois tailles de texte, contraste élevé et volumes séparés pour les effets sonores et l’ambiance marine.

### Release

- Passage du cache hors ligne en stratégie réseau prioritaire pour servir immédiatement les nouvelles versions.
- Durcissement du serveur statique et ajout des contrôles GET/HEAD, MIME, traversée de chemins et fichiers privés.
- Passage à 17 tests de simulation, ajout des contrats de contenu et d’un contrôle de release unique avec `npm run qa`.
- Préache hors ligne complété avec le module de pictogrammes et nouveau contrôle de `npm run qa` vérifiant que chaque fichier déclaré existe et que tout module importé par le jeu figure dans le préache.
- Nouveau contrôle de lisibilité dans `npm run qa` : grille 24 des tracés, tailles minimales par contexte et largeur de trait, contraste des paires de couleurs codées en dur.
- Lisibilité des pictogrammes, palier 1 : raie céleste, défenses, ennemis et récifs basaltiques redessinés, symboles de carte portés à 23 px avec un trait plus franc, trait des ennemis du canvas éclairci, cartes verrouillées lisibles et badges d’ennemis bornés au cadre du canvas.
- Harnais de simulation headless `npm run sim` : des milliers de parties rejouées avec les règles réelles de `state.js` par un joueur automatique, avec courbes de durée par âge, de prospérité et de raids subis, et détection des paliers qui traînent ou s’emballent.
- Prise en charge de la préférence système `prefers-reduced-motion` fusionnée avec le réglage du joueur.
- Suppression des champs `icon` Unicode devenus inutiles dans les données (bâtiments, ennemis, créatures-mondes, expéditions, ressources) et des replis typographiques correspondants dans le rendu.

## 1.0.0 — Fondation des Mondes-Dos

### Jeu

- Ajout de la boucle complète de construction, production, population et évolution.
- Ajout des cinq âges de tortue et de l’agrandissement réel de la carapace.
- Ajout de plus de vingt bâtiments répartis entre habitat, production, soutien, commerce, défense, industrie, savoir, spiritualité et monuments.
- Ajout des terrains spécialisés et des bonus de voisinage.
- Ajout de la satiété, de l’harmonie, de la vitalité, de la croissance et de la prospérité.
- Ajout du cycle jour/nuit et des météos productives.
- Ajout des expéditions avec durée, danger, infrastructures requises et récompenses variables.
- Ajout de l’archipel procédural de créatures-mondes.
- Ajout du commerce, de l’exploration, des relations et des attaques maritimes ou aériennes.
- Ajout des raids visibles, des projectiles, des portées, des dégâts de bâtiments, des brèches et des récompenses selon les éliminations réelles.
- Ajout des événements à choix, des quêtes et du journal.
- Ajout des trois difficultés et des vitesses de simulation.

### Interface

- Ajout d’une direction artistique originale océanique et mythologique.
- Ajout du rendu Canvas procédural de la tortue, de la ville, du monde et des combats.
- Ajout d’une interface responsive pour ordinateur et mobile.
- Ajout des panneaux Construction, Expéditions, Évolution, Archipel et Chronique.
- Ajout de l’observatoire de la cité, des cases et des mondes.
- Ajout des sons procéduraux, des notifications et des modales de résultat.

### Technique

- Ajout du serveur Node sans dépendance.
- Ajout de la sauvegarde automatique et manuelle.
- Ajout de l’import/export JSON.
- Ajout du manifeste PWA et du Service Worker hors ligne.
- Ajout de sept tests automatisés de logique.
- Vérification navigateur sans erreur console en 1440×900 et 390×844.
