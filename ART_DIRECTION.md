# Art and sound

Sunspire is a high balcony above a warm alpine valley. The gold floor compass gathers the company at center. Vermilion banners frame the party. Cool distant mountains separate the white castle from the warm foreground. The corrupted abbey reverses that balance with violet glass, deep shadows and points of fire.

## Asset handoff

The original illustrations were generated for this project with ImageGen and exported as local WebP textures. The character and icon sheets were separated into individual files for selective loading. The visual target is hand-painted fantasy illustration. The assets are AI-generated and have not been hand-rigged.

- `public/art/h0.webp` through `h17.webp` are transparent full bodies. `a0.webp` through `a17.webp` are separately illustrated attack poses. Keep the feet near the bottom of the texture. Update `face` in the manifest to adjust a portrait crop as a percentage of image width and height.
- `h18.webp` through `h25.webp` face the company. The last two are larger bosses. Preserve the orientation, bottom anchor and clear alpha edges when replacing them.
- `lobby.webp`, `map.webp`, `forest.webp` and `abbey.webp` are painted locations. Keep the top fifth readable behind interface elements. The battle camera crops a wide background around the central action.
- The icon families use prefixes i for navigation, g for equipment and skill art, and m for materials. `adventure.webp` is a text-free frame. Labels are live, translatable text.
- Art is composited with ground shadows, moving light, sparks, drifting petals, casting rings, projectile trails, impact marks and floating combat text. The reduced-effects switch limits particles and motion. Two-pose characters use timed action changes, travel and hit reactions. Full skeletal deformation, separate cloth, facial acting and bespoke animation for every skill remain future work.

The interface uses Cinzel, Lora, Inter and Noto Sans Thai through locally bundled Fontsource packages. The production package includes third-party notices.

## Audio

The Sound tool generated two instrumental pieces, a menu and victory cue recording, impact and spell effects and a defeat sting for the project. The game plays MP3 encodes in `public/audio`. Menu, reward and victory sounds use different parts or playback speeds of the cue recording. The sanctuary theme also accompanies the atlas and recruitment. Both battlefields and bosses share the combat track. Music and effects have separate controls. There is no recorded speech in this release.
