import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import express from 'express';
import { defineRoom, defineServer } from 'colyseus';
import { Festival } from './festival.js';
import { openSettings } from './settings.js';
import { Sky } from './sky.js';
import { currentSettings } from '../shared/stages.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
// Sent compressed, which makes the first load on a phone about four times smaller.
const LIBRARIES = {
  '/colyseus.js': '@colyseus/sdk/dist/colyseus.js',
  '/three/three.module.js': 'three/build/three.module.js',
  '/three/three.core.js': 'three/build/three.core.js',
};

const admin = await openSettings(process.env.SETTINGS_FILE || path('../settings.json'));
const port = Number(process.env.PORT || 2567);

export const server = defineServer({
  rooms: { sky: defineRoom(Sky), festival: defineRoom(Festival) },
  express: (app) => {
    app.use(express.static(path('../client'), { extensions: ['html'] })); // so /admin is admin.html
    app.get('/settings', (req, res) => res.set('Cache-Control', 'no-store').json(currentSettings()));
    app.post('/admin', express.json(), admin);
    app.use('/shared', express.static(path('../shared')));
    for (const [url, file] of Object.entries(LIBRARIES)) {
      const zipped = gzipSync(readFileSync(path(`../node_modules/${file}`)));
      app.get(url, (req, res) => {
        res.type('text/javascript').set({ 'Content-Encoding': 'gzip', 'Cache-Control': 'max-age=86400' }).send(zipped);
      });
    }
  },
});

await server.listen(port);
if (process.env.LAG_MS) server.simulateLatency(Number(process.env.LAG_MS));
console.log(`Kite fight is ready at http://localhost:${port}`);
