# Marimba Sextant

A small, responsive canvas game about sailing a night sea by starlight. Collect seven glowing notes, listen to their marimba tones, and avoid the reefs.

The opening menu and playable canvas share a layered golden percussion amphitheater above animated night water, with glowing stage lights, marimba bars, drifting notes, rotating sextant mirrors, and an instructions dialog.

## Play

Open `index.html` in a modern browser. No build step or external packages are required. For local development, serve this folder with any static file server.

## Controls

- **Move:** Arrow keys or W A S D
- **Chart a course:** Click or tap the water; keyboard steering takes over immediately
- **Tune the sextant:** Q / E, the pitch buttons, or the mouse wheel
- **Pause / resume:** P, Escape, or the pause button
- **Touch:** On-screen directional pad on narrow screens
- **Sound:** Toggle with the speaker button

Match your pitch to the rotating mirror beams to open a temporary safe lane. Reefs only spare the boat while it is inside that lane. The compass pointer leads to the next note. Bring all seven notes home to finish the voyage; three collisions with the reefs end the trip.

## Files

- `index.html` - page structure and accessible game controls
- `styles.css` - responsive layout and visual styling
- `game.js` - canvas rendering, input, game loop, collisions, and synthesized audio
