# Rebond Étoilé

Visez, dosez la puissance et faites rebondir la balle sur les chevilles pour libérer les étoiles. Un puzzle physique au clavier ou au doigt.

Jeu HTML5 autonome, jouable dans le navigateur, sans compte et sans serveur de jeu.

## Commandes

Souris pour viser, flèches haut et bas pour la puissance, gauche et droite pour l'angle, clic ou Espace pour lancer.

## Technique

React 19, TypeScript, Vite et Tailwind CSS 4. Le build est mono-fichier grâce à `vite-plugin-singlefile`. Les sons sont synthétisés en Web Audio. Aucune ressource externe n'est chargée au runtime.

## Build

```bash
npm ci
npm run build
```

Le build est produit dans `dist/` et se publie sur https://games.hylst.fr/rebond-etoile/.

## Licence

AGPL-3.0-or-later. Voir `LICENSE`.

## Crédits

Geoffroy Streit (Hylst), avec l'aide d'une IA.
