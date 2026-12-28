# Marimba Sextant — Level 1: The First Resonance

The first beginner-friendly voyage is a single-screen amphitheater: tune two connected sextant nodes, gather two resonant notes, and steer around two clearly marked, slowly drifting shoals.

The golden horizon mirrors rotate gently above animated night water. A forgiving alignment window opens an 8.5-second safe lane, and three lanterns give you room to learn.

## Play

Open `index.html` in a modern browser. No build step or external packages are required. For local development, serve this folder with any static file server.

## Controls

- **Move:** Arrow keys or W A S D
- **Chart a course:** Click or tap the water; keyboard steering takes over immediately
- **Tune the sextant:** Q / E, the pitch buttons, or the mouse wheel
- **Pause / resume:** P, Escape, or the pause button
- **Touch:** On-screen directional pad on narrow screens
- **Sound:** Toggle with the speaker button

Match your pitch to the rotating mirror beams to open a temporary safe lane. Shoals only spare the boat while it is inside that lane. The compass pointer leads to each note. Bring both notes home to complete Level 1; three shoal collisions end the voyage.

## Files

- `index.html` - page structure and accessible game controls
- `styles.css` - responsive layout and visual styling
- `game.js` - canvas rendering, input, game loop, collisions, and synthesized audio
