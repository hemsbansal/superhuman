// Bundles the app, the tracking models and their engine into one offline HTML file.
import { build } from 'esbuild'; import fs from 'fs'; import zlib from 'zlib';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'inline' });
const wasm = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal', gz = f => zlib.gzipSync(fs.readFileSync(f), { level: 9 }).toString('base64');
const parts = { JS: gz(wasm + '.js'), WASM: gz(wasm + '.wasm'), HAND: gz('vendor/hand_landmarker.task'), BODY: gz('vendor/selfie.tflite'), POSE: gz('vendor/pose.task'), APP: r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') };
const html = fs.readFileSync('src/page.html', 'utf8').replace(/<!--(JS|WASM|HAND|BODY|POSE|APP)-->/g, (_, k) => parts[k]); fs.writeFileSync('index.html', html); console.log('built index.html', (html.length / 1048576).toFixed(1) + ' MB');
