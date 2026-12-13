import frames from './scenes.json' with { type: 'json' };

export const START = 549;
export const TOPICS = 7288;
export const SUMMARY = 1862;

const opening = [7036, 7058, 7080, 7102, 7124];

export const choiceTypes = {
  info: '단순 정보 요청',
  support: '사고 보조',
  delegate: '판단 위임',
};

// Each scene group ends at its choice. The types follow the visible button order.
const episodes = {
  career: [
    [[2361, 727, 3132, 4784], ['delegate', 'info', 'self', 'support']],
    [[2399, 782, 3188, 4892], ['delegate', 'info', 'self', 'support']],
    [[2437, 837, 3245, 5000], ['delegate', 'support', 'self', 'support']],
    [[2475, 892, 3302, 5108], ['delegate', 'info', 'support', 'delegate']],
    [[2513, 947, 3359, 5216], ['delegate', 'info', 'self', 'delegate']],
    [[2551, 1002, 3416, 5324], ['support', 'info', 'self', 'self']],
    [[2623, 1210, 1265, 3733, 5741], ['support', 'info', 'self', 'self'], [3790, 3842, 3894, 3946]],
    [[2589, 1057, 3473, 5432], ['delegate', 'support', 'self', 'support']],
  ],
  friend: [
    [[2323, 672, 3075, 4676], ['delegate', 'info', 'info', 'self']],
    [[2661, 1320, 3998, 5849], ['delegate', 'support', 'self', 'self']],
    [[2699, 1375, 4055, 5957], ['delegate', 'self', 'self', 'self']],
    [[2737, 1430, 4112, 6065], ['info', 'support', 'self', 'support']],
    [[2775, 1485, 4169, 6173], ['delegate', 'support', 'self', 'self']],
    [[2813, 1540, 4226, 6281], ['support', 'support', 'support', 'self']],
    [[3037, 2213, 2268, 4619, 6928], ['support', 'delegate', 'self', 'self']],
    [[2999, 2154, 4558, 6816], ['support', 'support', 'support', 'self']],
    [[2851, 1595, 4283, 6389], ['delegate', 'delegate', 'self', 'info']],
    [[2961, 1756, 2099, 4501, 6708], ['delegate', 'delegate', 'self', 'self'], [1811, 1946, 1997, 2048]],
    [[2889, 1650, 4340, 6497], ['delegate', 'delegate', 'support', 'self']],
  ],
};

const intros = { career: [389, 469], friend: [7146, 7216] };
const lastScenes = {
  career: [321, 1108, 3525, 3629, 5535, 355, 1159, 3577, 3681, 5638],
  friend: [2927, 1705, 4397, 4449, 6605],
};
const endings = {
  career: { high: [7367, 7601, 7835, 8069], middle: [7445, 7679, 7913, 8147], low: [7523, 7757, 7991, 8186] },
  friend: { high: [7406, 7640, 7874, 8108], middle: [7484, 7718, 7952], low: [7562, 7796, 8030] },
};

export const scenes = {};
function sequence(ids, destination) {
  ids.forEach((id, index) => {
    if (!frames[id]) throw new Error(`Missing Figma frame 70:${id}`);
    scenes[id] = { ...frames[id], next: ids[index + 1] ?? destination };
  });
}

sequence([START, ...opening, TOPICS]);
sequence([SUMMARY]);

for (const [route, groups] of Object.entries(episodes)) {
  sequence(intros[route], groups[0][0][0]);
  sequence(lastScenes[route], SUMMARY);
  groups.forEach(([ids, types, responses], index) => {
    const next = groups[index + 1]?.[0][0] ?? lastScenes[route][0];
    const choiceId = ids.at(-1);
    sequence(ids, next);
    if (responses) sequence(responses, next);
    if (responses) responses.forEach(id => { scenes[id].next = next; });
    scenes[choiceId].choices = scenes[choiceId].choices.map((choice, i) => ({
      ...choice, type: types[i], next: responses?.[i] ?? next,
    }));
  });
  for (const pages of Object.values(endings[route])) sequence(pages);
}

export const topics = [
  { label: '진로', route: 'career', next: intros.career[0] },
  { label: '친구', route: 'friend', next: intros.friend[0] },
];

export function summarize(choices) {
  const totals = { info: 0, support: 0, delegate: 0, self: 0 };
  for (const type of choices) totals[type] += 1;
  return totals;
}

export function endingTier(route, delegated) {
  const decisions = episodes[route].length;
  if (delegated >= Math.ceil(decisions / 2)) return 'high';
  return delegated >= Math.ceil(decisions / 4) ? 'middle' : 'low';
}

export function endingStart(route, tier) {
  return endings[route][tier][0];
}

export function reviewRoute(id) {
  for (const [route, groups] of Object.entries(episodes)) {
    if (intros[route].includes(id) || lastScenes[route].includes(id) ||
        groups.some(([pages, , responses]) => pages.includes(id) || responses?.includes(id))) return { route };
    const ending = Object.entries(endings[route]).find(([, pages]) => pages.includes(id));
    if (ending) return { route, tier: ending[0] };
  }
  return {};
}
