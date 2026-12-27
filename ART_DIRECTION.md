# Art and sound

Sunspire is a high balcony above a warm alpine valley. The gold floor compass gathers the company at center. Vermilion banners frame the party. Cool distant mountains separate the white castle from the warm foreground. The corrupted abbey reverses that balance with violet glass, deep shadows and points of fire.

## Character sprite prompt

Use **Celestial Baroque Science Fantasy** as the starting point for every new hero, enemy and boss. Copy the whole prompt below and replace the bracketed details using the character's class, faction, element and story. Match the facing direction of an existing sprite on the same side.

```text
Create one 2D hand-painted fantasy RPG in-game character sprite.

Character
[Name and role], [faction and element], facing [left or right].
[Build, facial features, hairstyle and distinctive silhouette].
[Costume, armor, dominant colors and accent color].
[Weapon or equipment, grip and placement].
[Signature astronomical motif and where it appears].

Art direction
Celestial Baroque Science Fantasy, inspired by cosmic mythology and
an ancient galactic civilization. Fuse medieval fantasy craftsmanship
with advanced extraterrestrial technology. Combine ornamental futuristic
armor, pearlescent alloys, astral gemstones and luxurious interstellar
garments. Express sacred cosmic technology through celestial engravings
and divine astronomical motifs.

Pose and rendering
Full-body character in three-quarter side view, neutral combat idle stance,
both feet on the same ground plane. Stylized semi-realistic anime proportions,
clear anatomical structure, no perspective distortion. Readable silhouette
at small gameplay scale, detailed but visually balanced costume design,
consistent directional lighting. Animation-ready character design with
clean separation between hair, body, armor and weapon.

Output
Transparent background, crisp alpha edges. Keep the entire character and
weapon visible without cropping, with clear space around the outer contour.
No environmental objects, no magical aura, no particles, no ground shadow.
```

For example, a solar guard could carry a broad shield with a brass astrolabe set into its face. Keep the rest of the shield simple so the concentric rings read at battle size. A lunar archer could echo a crescent in the bow's outer curve and repeat it in a small cloak clasp.

### From idle to attack

Use the approved idle sprite as the visual reference for a separate attack pose. Replace the idle stance and foot placement with the specific attack motion. Preserve the facing direction, proportions, costume, weapon, light direction and scale. Align the planted foot with the idle baseline so the pose change keeps the character grounded.

Before export, preview the sprite at battle size against light and dark backgrounds. Check the weapon tip, hair and feet for clipping or halos. Verify that the class and weapon are recognizable and the face fits the portrait crop. Leave shadows and combat effects to the game.

## Asset handoff

The original illustrations were generated for this project with ImageGen and exported as local WebP textures. The character and icon sheets were separated into individual files for selective loading. The visual target is hand-painted fantasy illustration. The assets are AI-generated and have not been hand-rigged.

- The seven MCs use transparent PNG sources in `public/art/main-characters/`. Export each as `public/art/mc<CLASS>.webp` with the uppercase class name. The game uses the same sprite during attacks until matching poses are available. Rogue uses sprite 18 and Fang uses sprite 26.
- `public/art/h6.webp` through `h17.webp` are companion full bodies. `a6.webp` through `a17.webp` are separately illustrated attack poses. Keep the feet near the bottom of the texture. Update `face` in the manifest to adjust a portrait crop as a percentage of image width and height.
- `stand` and `lunge` in the manifest give the painted feet of the body and attack image as percentages: contact point x, lowest y, foot width and top of the figure. The battle and lobby place that point on the floor and size the shadows from it. Measure them again when you replace an image.
- `h18.webp` through `h25.webp` face the company. The last two are larger bosses. Preserve the orientation, bottom anchor and clear alpha edges when replacing them.
- `lobby.webp`, `map.webp`, `forest.webp` and `abbey.webp` are painted locations. Keep the top fifth readable behind interface elements. The battle camera crops a wide background around the central action.
- The icon families use prefixes i for navigation, g for equipment and skill art, and m for materials. `adventure.webp` is a text-free frame. Labels are live, translatable text.
- Art is composited with ground shadows, moving light, sparks, drifting petals, casting rings, projectile trails, impact marks and floating combat text. The reduced-effects switch limits particles and motion. Two-pose characters use timed action changes, travel and hit reactions. Full skeletal deformation, separate cloth, facial acting and bespoke animation for every skill remain future work.

The interface uses Cinzel, Lora, Inter and Noto Sans Thai through locally bundled Fontsource packages. The production package includes third-party notices.

## Audio

The Sound tool generated two instrumental pieces, a menu and victory cue recording, impact and spell effects and a defeat sting for the project. The game plays MP3 encodes in `public/audio`. Menu, reward and victory sounds use different parts or playback speeds of the cue recording. The sanctuary theme also accompanies the atlas and recruitment. Both battlefields and bosses share the combat track. Music and effects have separate controls. There is no recorded speech in this release.
