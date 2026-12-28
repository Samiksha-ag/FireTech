import { chapterByKey } from '@firetech/shared/constants';

// How each topic card looks on an arena page: an icon, a colour from the Molten
// Forge palette, a stage tag by how far along the curriculum it sits, and the
// subjects it covers. Pure data, so the cards stay a game's map, not a form.

const ICONS = Object.freeze({
  // DSA
  loops: '🔁', references: '🔗', 'linked-lists': '⛓', stack: '🥞', 'two-pointers': '👉', sorting: '📶', 'bit-manipulation': '💡', searching: '🔍',
  complexity: '🌳', graphs: '🕸', heaps: '⛰', backtracking: '↩', 'dynamic-programming': '🧩', 'shortest-paths': '🧭', 'union-find': '🤝', tries: '🔤', 'range-queries': '📏',
  // Development
  types: '🔣', html: '🎨', git: '🌿', objects: '📦', scope: '🔭', closures: '🎁', async: '⏳', node: '🟢', databases: '🗄', typescript: '🔷', auth: '🔐',
  performance: '⚡', 'ci-cd': '🚀', 'web-architecture': '🏛', realtime: '📡',
  // AI
  'ml-basics': '🤖', 'python-data': '🐍', 'activation-functions': '📈', statistics: '🎲', embeddings: '🧭', regression: '📉', 'loss-functions': '🎯', 'neural-networks': '🧠',
  prompting: '💬', evaluation: '📊', vision: '👁', agents: '🕹', 'ml-systems': '🏭', mlops: '🔧', 'responsible-ai': '⚖', frontiers: '🌌',
  // Debugging
  'error-messages': '🚨', 'logic-errors': '🔀', 'type-errors': '🧪', 'debugging-process': '🕵', 'edge-cases': '🕳', mutation: '🧬', exceptions: '💥', floats: '🔢',
  debugger: '🐞', testing: '✅', recursion: '🌀', 'git-debugging': '🕰', 'async-bugs': '⌛', logging: '📜', concurrency: '🧵', 'root-cause': '🌱',
  // System design
  'client-server': '🖥', 'data-storage': '💾', caching: '🧊', scaling: '📈', queues: '📬', 'api-design': '🔌', replication: '🪞', sharding: '🧱', reliability: '🛡',
  cdn: '🌍', estimation: '🧮', consistency: '⚖', streaming: '🌊', 'case-studies': '🏗', tradeoffs: '⚖',
  // Cybersecurity
  'security-basics': '🛡', phishing: '🎣', 'network-security': '📶', authentication: '🔑', 'access-control': '🚪', injection: '💉', xss: '🕷', cryptography: '🔏',
  sessions: '🍪', secrets: '🤫', 'web-headers': '📋', 'threat-modeling': '🗺', 'supply-chain': '📦', 'incident-response': '🚒', privacy: '🙈',
  // Core CS
  'number-systems': '🔢', 'programming-basics': '⌨', oop: '🧱', networks: '🌐', dbms: '🗃', os: '🖥', java: '☕', 'networks-advanced': '📡', 'dbms-advanced': '🗄',
  'os-advanced': '⚙', architecture: '🔲', security: '🛡', distributed: '🌐', compilers: '🛠', 'design-principles': '📐',
});

// Fire, gold, teal, violet, pink, green, sky: the game's colours, in turn.
const HUES = Object.freeze(['#ff5a1f', '#ffb400', '#14e0c8', '#b06cff', '#f472b6', '#4ade80', '#38bdf8']);

/** Where a topic sits on the road: the curriculum level its chapter opens at. */
const STAGES = Object.freeze([
  { from: 60, name: 'Pro', hue: '#ff5a1f' },
  { from: 35, name: 'Advanced', hue: '#b06cff' },
  { from: 10, name: 'Core', hue: '#14e0c8' },
  { from: 0, name: 'Starter', hue: '#4ade80' },
]);

export const stageOf = (level) => STAGES.find((s) => (level ?? 0) >= s.from) ?? STAGES[STAGES.length - 1];

const words = (tag) => tag.replace(/-/g, ' ');

/** { icon, hue, stage, covers } for a topic card; `index` spreads the colours along the grid. */
export function topicLook(arena, topic, index = 0) {
  const chapter = chapterByKey(arena, topic.key);
  return {
    icon: ICONS[topic.key] ?? '✦',
    hue: HUES[index % HUES.length],
    stage: stageOf(topic.level),
    covers: (chapter?.topics ?? [topic.key]).slice(0, 3).map(words).join(' · '),
  };
}
