# Superhuman

Superpowers for your webcam. Vanish, freeze time, clone yourself, make lightning and fly over a city at dusk. Video never leaves the device.

**Online:** serve this folder (GitHub Pages works). The page is 0.1 MB and opens at once; the tracking (15 MB) downloads in the background and is kept for next time. **On your computer:** open `offline.html`, one file that needs no internet. Use desktop Chrome or Edge with a webcam. Phones need the page served over https. No camera? Press **Try it without a camera** and a drawn hero does it all.

| Power | Move | Key |
|---|---|---|
| Vanish, and come back | swipe a hand across your body | 1 |
| Freeze time | hold up one open palm | 2 |
| Clone yourself (up to 4) | hold up a V sign, then act for 3 seconds | 3 |
| Lightning | bring two open hands close, then pull them apart for thunder | 4 |
| Fly | stretch both arms out wide; tilt to steer, lower them to land | 5 |
| Shatter the copies | make a fist | C |

Keep the camera still. Step out of the picture for a second at the start, so it learns what your room looks like without you. **Record clip** saves up to 30 seconds with sound. Esc exits.

## Develop

`npm install`, then `npm run build` (writes `index.html`, `pack/` and `offline.html`) or `npm test`. The browser tests need Playwright, ffmpeg and MediaPipe's sample photos in `tests/media/` (not included). `node tests/shots.mjs` photographs every power.

Built with WebGL2 and MediaPipe (selfie segmenter, hand and pose landmarkers).
