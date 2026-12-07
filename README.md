# A Strega — proof of concept WebAR

Scanner le QR code de la carte → la page s'ouvre → viser la rune posée à plat → la strega apparaît et parle (mouvement de bouche).

- `index.html` : expérience AR (A-Frame 1.3 + AR.js 3.4.5, marqueur « pattern »)
- `apercu.html` : aperçu 3D sans caméra (secours pour la présentation). `?visage` pour un plan serré.
- `strega.js` : animation de la bouche (déformation des vertex de la mâchoire), respiration, bougie, apparition
- `reglages.js` : position de la bouche — `index.html?debug` ou `apercu.html?debug` pour ajuster avec des curseurs
- `assets/carte_a_imprimer.pdf` : la carte (rune + QR code)

Modèle 3D : Meshy AI, simplifié (2,4 M → 190 k triangles) et textures en WebP pour le mobile.
