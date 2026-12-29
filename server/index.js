import { fileURLToPath } from 'node:url';
import express from 'express';
import { defineRoom, defineServer } from 'colyseus';
import { Sky } from './sky.js';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const port = Number(process.env.PORT || 2567);

export const server = defineServer({
  rooms: { sky: defineRoom(Sky) },
  express: (app) => {
    app.use(express.static(path('../client')));
    app.use('/shared', express.static(path('../shared')));
    app.get('/colyseus.js', (req, res) => {
      res.sendFile(path('../node_modules/@colyseus/sdk/dist/colyseus.js'));
    });
  },
});

await server.listen(port);
if (process.env.LAG_MS) server.simulateLatency(Number(process.env.LAG_MS));
console.log(`Kite fight is ready at http://localhost:${port}`);
