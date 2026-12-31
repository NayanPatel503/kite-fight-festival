// The Festival, played alone against computer flyers. `skill` goes from 0 (asleep) to 1 (sharp).
// On `ground` everyone stands on the land itself, without houses.
export const STAGES = [
  { name: 'Jaipur Sunset', photo: 'sunset', target: 5, rivals: 4, skill: 0.05, wind: 1 },
  { name: 'Kutch', photo: 'kutch', target: 6, rivals: 4, skill: 0.1, wind: 1.3, ground: true },
  { name: 'Surat', photo: 'surat', target: 7, rivals: 5, skill: 0.12, wind: 1.1 },
  { name: 'Pink City Bazaar', photo: 'bazaar', target: 8, rivals: 5, skill: 0.15, wind: 1.2 },
  { name: 'Jaipur Dusk', photo: 'dusk', target: 10, rivals: 6, skill: 0.22, wind: 0.8 },
  { name: 'Uttarayan Night', photo: 'late', target: 12, rivals: 7, skill: 0.3, wind: 1, dark: true },
];

// What the owner can change on the admin page.
export const LIMITS = {
  target: { min: 1, max: 99, whole: true },
  rivals: { min: 1, max: 9, whole: true }, // the sky has 10 roofs
  skill: { min: 0, max: 1 },
  wind: { min: 0, max: 2 },
};
export const MINUTES = { min: 1, max: 60 }; // how long a multiplayer round can be
export let multiplayerPlace = STAGES[0];
export let roundMinutes = 5;

export const currentSettings = () => ({
  multiplayer: multiplayerPlace.photo,
  minutes: roundMinutes,
  stages: Object.fromEntries(STAGES.map((stage) => [stage.photo, Object.fromEntries(Object.keys(LIMITS).map((key) => [key, stage[key]]))])),
});
export function useSettings({ multiplayer, stages, minutes = 5 }) { // settings saved before there were rounds have no minutes
  roundMinutes = minutes;
  multiplayerPlace = STAGES.find(({ photo }) => photo === multiplayer) ?? STAGES[0];
  for (const stage of STAGES) Object.assign(stage, stages[stage.photo]);
}
