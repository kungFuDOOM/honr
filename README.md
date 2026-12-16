# TITLE TBD

TITLE TBD is a browser duel where two fighters lock on, match stances, and trade lights, heavies, parries, and guard breaks in a small arena. Pick a fighter, fight a best-of-three against the computer, and rematch when the bout ends.

## How to run

```bash
npm install
npm run dev
npm run build
```

## Play

Hoplite (Spartan vanguard, spear and shield) and Toa Warrior (Maori vanguard, taiaha) are playable. Aztec, Mongol, and the other role slots are locked.

Desktop: WASD move, mouse or Q / E / R (or arrow keys) for guard, left click light, right click heavy, F guard break, Space dodge, C feint. A heavy in the matching guard just before impact parries.

Phone, portrait or landscape: virtual joystick, Left / High / Right guard buttons, and Light, Heavy, Break, Dodge, and Feint. The page does not scroll or zoom.

The title screen has a Low / High quality toggle. High uses softer shadows and a light bloom. Low caps the pixel ratio for smaller devices.

## Tests

```bash
npm test
npm run test:e2e
```

`npm test` covers combat resolution and AI decisions. The browser smoke test checks that a landed attack changes health and that the page stays free of console errors.

See [CREDITS.md](CREDITS.md).
