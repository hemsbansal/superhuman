# Progress

Goal: turn Superhuman into a game and fun zone.

## Done
- Rules for five games (`src/games.js`), turns, Hero Run, party, ranks (`src/arcade.js`), screens (`src/zone.js`), sprites (`SPR` in `src/shaders.js`), music and effects (`src/sound.js`).
- Bot (`tests/bot.mjs`) plays with a pointer and one button; used in Node and, with a real mouse and keyboard, in the browser.
- Real-photo camera tests for Storm and Sky Rings; touch tests on a phone size.

## Learned
- Keep `pointermove` on the window: moving over a button must not stop the hero.
- Balls only hurt above the waist, or stepping aside walks into the last one.
- More than three browser tests at once makes this machine too slow for real timing.

## Not testable here
- A live webcam, sound by ear, speed on a real graphics card.
