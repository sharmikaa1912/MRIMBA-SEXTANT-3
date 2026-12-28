# Marimba Sextant — Level 1: The First Resonance

The first beginner-friendly voyage is a single-screen amphitheater: tune two connected sextant nodes, gather two resonant notes, and steer around two clearly marked, slowly drifting shoals.

The golden horizon mirrors rotate gently above animated night water. A forgiving alignment window opens an 8.5-second safe lane, and three lanterns give you room to learn.

Acoustic dampeners remain inactive in this level; collected notes and alignment cues play without attenuation.

## Play

Open `index.html` in a modern browser. No build step or external packages are required. For local development, serve this folder with any static file server.

## Controls

- **Move:** Arrow keys or W A S D
- **Chart a course:** Click or tap the water; keyboard steering takes over immediately
- **Tune pitch:** Q / E, pitch buttons, or the mouse wheel
- **Turn mirror A:** Z / X or its angle buttons
- **Turn mirror B:** N / M or its angle buttons
- **Pause / resume:** P, Escape, or the pause button
- **Touch:** On-screen directional pad on narrow screens
- **Sound:** Toggle with the speaker button

The in-voyage HUD tracks the two-note objective, mirror alignment progress and safe-lane countdown, vessel condition, and remaining lanterns. Quick control reminders stay visible beneath the chart; the finish overlay celebrates a completed voyage and records the time at sea.

Tune the pitch and both mirror angles until the beams meet the next note. Misalignment shows a warm-colored miss marker and plays a soft low tone; a green lock chimes and opens the temporary safe lane. Shoal warning rings brighten coral when you are close and unprotected, and mint when the lane shields you. Outside the lane, a shoal collision costs one lantern, cancels your course, and gently pushes the boat clear. The compass pointer leads to each note. Bring both notes home to complete Level 1; three shoal collisions end the voyage.

## Files

- `index.html` - page structure and accessible game controls
- `styles.css` - responsive layout and visual styling
- `game.js` - canvas rendering, input, game loop, collisions, and synthesized audio
