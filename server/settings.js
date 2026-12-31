import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { LIMITS, MINUTES, STAGES, currentSettings, useSettings } from '../shared/stages.js';

const hash = promisify(scrypt); // not the Sync one, which would stop the game for a moment

// Returns clean settings, or null if anything in them cannot be used.
export function checkSettings(settings) {
  if (!STAGES.some(({ photo }) => photo === settings?.multiplayer)) return null;
  const { minutes } = settings;
  if (!Number.isInteger(minutes) || minutes < MINUTES.min || minutes > MINUTES.max) return null;
  const stages = {};
  for (const { photo } of STAGES) {
    stages[photo] = {};
    for (const [key, { min, max, whole }] of Object.entries(LIMITS)) {
      const value = settings.stages?.[photo]?.[key];
      if (typeof value !== 'number' || !(value >= min && value <= max) || (whole && !Number.isInteger(value))) return null;
      stages[photo][key] = value;
    }
  }
  return { multiplayer: settings.multiplayer, minutes, stages };
}

// The owner's settings and password, kept in a file outside git.
export async function openSettings(file) {
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (saved.settings) useSettings(saved.settings);
  const write = () => writeFileSync(file, JSON.stringify(saved, null, 2), { mode: 0o600 });
  async function setPassword(password) {
    const salt = randomBytes(16).toString('hex');
    saved.password = { salt, hash: (await hash(password, salt, 32)).toString('hex') };
  }
  if (!saved.password) {
    const first = randomBytes(4).toString('hex');
    await setPassword(first);
    write();
    console.log(`Password for /admin: ${first}`);
  }

  // One address for the admin page: with only a password it opens the settings, with `settings` it also saves them.
  return async function admin(req, res) {
    const { password, settings, newPassword } = req.body ?? {};
    const known = Buffer.from(saved.password.hash, 'hex');
    if (typeof password !== 'string' || !timingSafeEqual(await hash(password, saved.password.salt, 32), known)) {
      return res.status(401).json({ problem: 'Wrong password' });
    }
    if (settings) {
      const clean = checkSettings(settings);
      if (!clean) return res.status(400).json({ problem: 'One of the numbers cannot be used' });
      if (newPassword) await setPassword(String(newPassword));
      saved.settings = clean;
      write();
      useSettings(clean);
    }
    res.json(currentSettings());
  };
}
