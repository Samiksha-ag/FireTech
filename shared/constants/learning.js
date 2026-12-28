// The learning path. A player's profile level (not a menu choice) decides what
// they are asked, the way a developer actually learns: basics first, harder
// material only once the basics are behind them.
//
// Two knobs, both driven by level:
//   1. Tier: the difficulty ramp of a match (rounds 1–3, 4–7, 8–12). Everyone
//      starts at Starter (all easy) and the ramp shifts up as they level.
//   2. Chapters: which topics an arena asks about. A topic opens at a level,
//      so a level-0 player never meets recursion before they've met loops.
// Players queue with others in the same tier, so a match stays fair.

/** Ordered by minLevel. `ladder` is the difficulty of rounds 1–3, 4–7 and 8–12. */
export const LEARNING_TIERS = Object.freeze([
  { id: 'starter', name: 'Starter', minLevel: 0, ladder: ['easy', 'easy', 'easy'], blurb: 'Only the basics. Every question is easy.' },
  { id: 'beginner', name: 'Beginner', minLevel: 3, ladder: ['easy', 'easy', 'medium'], blurb: 'The last rounds get a little harder.' },
  { id: 'learner', name: 'Learner', minLevel: 8, ladder: ['easy', 'medium', 'medium'], blurb: 'Medium questions from round 4.' },
  { id: 'builder', name: 'Builder', minLevel: 15, ladder: ['easy', 'medium', 'hard'], blurb: 'The full ramp: easy to hard.' },
  { id: 'solver', name: 'Problem Solver', minLevel: 25, ladder: ['medium', 'medium', 'hard'], blurb: 'No more easy rounds.' },
  { id: 'developer', name: 'Developer', minLevel: 40, ladder: ['medium', 'hard', 'hard'], blurb: 'Hard questions from round 4.' },
  { id: 'pro', name: 'Pro', minLevel: 60, ladder: ['hard', 'hard', 'hard'], blurb: 'Every question is hard.' },
  { id: 'master', name: 'Master', minLevel: 80, ladder: ['hard', 'hard', 'hard'], blurb: 'Every question is hard, against the strongest players.' },
]);

export function tierForLevel(level) {
  let tier = LEARNING_TIERS[0];
  for (const t of LEARNING_TIERS) if (level >= t.minLevel) tier = t;
  return tier;
}

export function tierById(id) {
  return LEARNING_TIERS.find((t) => t.id === id) ?? null;
}

/** The next tier up, or null at the top. */
export function nextTier(level) {
  return LEARNING_TIERS.find((t) => t.minLevel > level) ?? null;
}

/**
 * Chapters per arena: the level a topic opens at. Topics are the first tag of
 * a question. A topic not listed here is open from level 0, so new content is
 * never hidden by accident.
 */
export const CURRICULUM = Object.freeze({
  dsa: [
    { level: 0, title: 'Basics', topics: ['loops', 'strings', 'operators', 'arithmetic', 'arrays', 'slicing'] },
    { level: 2, title: 'Values and references', topics: ['references', 'types'] },
    { level: 4, title: 'Linked lists', topics: ['linked-lists'] },
    { level: 6, title: 'Stacks, queues and hashing', topics: ['stack', 'queue', 'deque', 'hashing'] },
    { level: 9, title: 'Two pointers and windows', topics: ['two-pointers', 'prefix-sums', 'sliding-window'] },
    { level: 12, title: 'Sorting and recursion', topics: ['sorting', 'recursion', 'python-gotchas'] },
    { level: 15, title: 'Bits and number theory', topics: ['bit-manipulation', 'number-theory'] },
    { level: 18, title: 'Searching', topics: ['searching'] },
    { level: 25, title: 'Complexity and trees', topics: ['complexity', 'amortized', 'trees'] },
    { level: 35, title: 'Graphs and greedy', topics: ['graphs', 'greedy'] },
    { level: 40, title: 'Heaps and priority queues', topics: ['heaps'] },
    { level: 45, title: 'Backtracking', topics: ['backtracking'] },
    { level: 50, title: 'Dynamic programming', topics: ['dynamic-programming'] },
    { level: 60, title: 'Shortest paths and ordering', topics: ['shortest-paths', 'topological-sort'] },
    { level: 70, title: 'Union-find and spanning trees', topics: ['union-find', 'mst'] },
    { level: 80, title: 'Tries and string algorithms', topics: ['tries', 'string-algorithms'] },
    { level: 90, title: 'Range queries', topics: ['range-queries'] },
  ],
  development: [
    { level: 0, title: 'JavaScript basics', topics: ['types', 'strings', 'arrays', 'javascript'] },
    { level: 1, title: 'HTML and CSS', topics: ['html', 'css'] },
    { level: 2, title: 'Tools of the trade', topics: ['git', 'npm', 'http', 'rest-api'] },
    { level: 5, title: 'Objects and coercion', topics: ['objects', 'coercion'] },
    { level: 10, title: 'Scope, React and Docker', topics: ['scope', 'react', 'docker'] },
    { level: 16, title: 'Closures and CORS', topics: ['closures', 'cors'] },
    { level: 22, title: 'Async and the event loop', topics: ['async', 'event-loop'] },
    { level: 28, title: 'Node.js and Express', topics: ['node', 'express'] },
    { level: 34, title: 'Databases in apps', topics: ['databases'] },
    { level: 40, title: 'TypeScript and testing', topics: ['typescript', 'testing'] },
    { level: 50, title: 'Auth and web security', topics: ['auth', 'web-security'] },
    { level: 60, title: 'Performance and caching', topics: ['performance', 'caching'] },
    { level: 70, title: 'DevOps and the cloud', topics: ['ci-cd', 'cloud'] },
    { level: 80, title: 'Architecture for web apps', topics: ['web-architecture'] },
    { level: 90, title: 'Real-time and scale', topics: ['realtime', 'scaling'] },
  ],
  ai: [
    { level: 0, title: 'What ML is', topics: ['ml-basics', 'llm-basics', 'classification'] },
    { level: 1, title: 'Python for data', topics: ['python-data'] },
    { level: 2, title: 'Neurons and metrics', topics: ['activation-functions', 'metrics'] },
    { level: 4, title: 'Statistics and probability', topics: ['statistics'] },
    { level: 8, title: 'Embeddings and data prep', topics: ['embeddings', 'feature-scaling', 'rag'] },
    { level: 12, title: 'Classic algorithms', topics: ['regression', 'decision-trees', 'knn', 'clustering'] },
    { level: 16, title: 'Training and transformers', topics: ['loss-functions', 'transformers', 'fine-tuning'] },
    { level: 22, title: 'Neural networks', topics: ['neural-networks', 'gradient-descent'] },
    { level: 28, title: 'Prompting and LLM apps', topics: ['prompting', 'llm-apps'] },
    { level: 34, title: 'Evaluation', topics: ['evaluation'] },
    { level: 40, title: 'Vision and language', topics: ['vision', 'nlp'] },
    { level: 50, title: 'Agents and vector search', topics: ['agents', 'vector-search'] },
    { level: 60, title: 'ML systems', topics: ['ml-systems'] },
    { level: 70, title: 'MLOps', topics: ['mlops'] },
    { level: 80, title: 'Responsible AI', topics: ['responsible-ai'] },
    { level: 90, title: 'Frontiers', topics: ['frontiers'] },
  ],
  debugging: [
    // Reading what went wrong first, then the bugs everyone writes, then the
    // tools and habits that find them, and finally bugs that only show up live.
    { level: 0, title: 'Reading error messages', topics: ['error-messages', 'off-by-one'] },
    { level: 2, title: 'Wrong conditions', topics: ['logic-errors'] },
    { level: 4, title: 'Types and conversions', topics: ['type-errors'] },
    { level: 6, title: 'Debugging habits', topics: ['debugging-process'] },
    { level: 9, title: 'Empty and missing values', topics: ['edge-cases'] },
    { level: 12, title: 'Shared and mutable state', topics: ['mutation'] },
    { level: 16, title: 'Scope and names', topics: ['scope'] },
    { level: 20, title: 'Handling exceptions', topics: ['exceptions'] },
    { level: 25, title: 'Numbers and text', topics: ['floats', 'string-bugs'] },
    { level: 30, title: 'Debuggers and breakpoints', topics: ['debugger'] },
    { level: 35, title: 'Tests that catch bugs', topics: ['testing'] },
    { level: 40, title: 'Recursion bugs', topics: ['recursion'] },
    { level: 45, title: 'Version control forensics', topics: ['git-debugging'] },
    { level: 50, title: 'Async and timing bugs', topics: ['async-bugs'] },
    { level: 60, title: 'Performance bugs', topics: ['performance'] },
    { level: 70, title: 'Debugging in production', topics: ['logging', 'observability'] },
    { level: 80, title: 'Concurrency and memory', topics: ['concurrency', 'memory-leaks'] },
    { level: 90, title: 'Root cause analysis', topics: ['root-cause'] },
  ],
  'system-design': [
    // From one server answering one browser to systems for millions: the
    // building blocks first, then what breaks at scale, then whole designs.
    { level: 0, title: 'How the web works', topics: ['client-server', 'http'] },
    { level: 2, title: 'Storing data', topics: ['data-storage'] },
    { level: 5, title: 'Caching', topics: ['caching'] },
    { level: 8, title: 'Scaling out', topics: ['scaling', 'load-balancing'] },
    { level: 12, title: 'Queues and background work', topics: ['queues'] },
    { level: 16, title: 'Designing APIs', topics: ['api-design'] },
    { level: 20, title: 'Replication', topics: ['replication'] },
    { level: 25, title: 'Sharding', topics: ['sharding'] },
    { level: 30, title: 'Reliability', topics: ['reliability'] },
    { level: 35, title: 'CDNs and the edge', topics: ['cdn'] },
    { level: 40, title: 'Back-of-the-envelope estimates', topics: ['estimation'] },
    { level: 50, title: 'Consistency and CAP', topics: ['consistency'] },
    { level: 60, title: 'Events and streams', topics: ['streaming'] },
    { level: 70, title: 'Classic designs', topics: ['case-studies'] },
    { level: 80, title: 'Trade-offs at scale', topics: ['tradeoffs'] },
  ],
  cybersecurity: [
    // Defence first: staying safe as a user, then how attacks on apps work
    // and how to build so they fail, then running security for real.
    { level: 0, title: 'Staying safe online', topics: ['security-basics', 'passwords'] },
    { level: 2, title: 'Phishing and social engineering', topics: ['phishing'] },
    { level: 5, title: 'Networks and HTTPS', topics: ['network-security'] },
    { level: 8, title: 'Authentication', topics: ['authentication'] },
    { level: 12, title: 'Authorisation and access', topics: ['access-control'] },
    { level: 16, title: 'Injection', topics: ['injection'] },
    { level: 20, title: 'Cross-site attacks', topics: ['xss', 'csrf'] },
    { level: 25, title: 'Cryptography basics', topics: ['cryptography'] },
    { level: 30, title: 'Sessions and tokens', topics: ['sessions'] },
    { level: 35, title: 'Secrets and configuration', topics: ['secrets'] },
    { level: 40, title: 'Security headers and CORS', topics: ['web-headers'] },
    { level: 50, title: 'Threat modelling', topics: ['threat-modeling'] },
    { level: 60, title: 'Supply chain and cloud', topics: ['supply-chain', 'cloud-security'] },
    { level: 70, title: 'Detection and incident response', topics: ['incident-response'] },
    { level: 80, title: 'Privacy and compliance', topics: ['privacy'] },
  ],
  'core-cs': [
    // A beginner-to-developer road: how a computer works first, then the three
    // placement pillars (networks, DBMS, OS) once in breadth and again in depth.
    { level: 0, title: 'How computers think', topics: ['number-systems', 'boolean-logic', 'computer-basics'] },
    { level: 2, title: 'Programming basics', topics: ['programming-basics'] },
    { level: 5, title: 'Objects and classes', topics: ['oop'] },
    { level: 8, title: 'Networks 101', topics: ['networks'] },
    { level: 12, title: 'Databases and SQL', topics: ['dbms', 'sql'] },
    { level: 16, title: 'Operating systems', topics: ['os'] },
    { level: 20, title: 'Language internals and memory', topics: ['java', 'memory'] },
    { level: 25, title: 'Networks in depth', topics: ['networks-advanced', 'subnetting'] },
    { level: 30, title: 'Databases in depth', topics: ['dbms-advanced'] },
    { level: 35, title: 'Scheduling, paging and deadlocks', topics: ['os-advanced', 'scheduling'] },
    { level: 40, title: 'Computer architecture', topics: ['architecture'] },
    { level: 50, title: 'Security fundamentals', topics: ['security'] },
    { level: 60, title: 'Distributed systems', topics: ['distributed'] },
    { level: 70, title: 'Compilers and runtimes', topics: ['compilers'] },
    { level: 80, title: 'Design principles', topics: ['design-principles'] },
  ],
});

/** The topic a question teaches: its first tag that isn't a bookkeeping tag. */
const BOOKKEEPING_TAGS = new Set(['sample', 'generated', 'concept', 'community']);
export function topicOf(question) {
  return question.tags?.find((t) => !BOOKKEEPING_TAGS.has(t)) ?? null;
}

/**
 * Topic matches: Modes → an arena → one chapter of its CURRICULUM (or the mix of
 * all of them, the default). A chapter's key (topicKeyOf) is its first topic. Every chapter
 * can be picked at any level: the player chose it. A chapter needs enough
 * questions for a full match to be offered (at the picked difficulty, when there
 * is one: enoughQuestions). Ranked always plays the mix at Auto.
 */
export const TOPIC_MIN_QUESTIONS = 12;
export const topicKeyOf = (chapter) => chapter.topics[0];
export function chapterByKey(arena, key) {
  return (CURRICULUM[arena] ?? []).find((c) => topicKeyOf(c) === key) ?? null;
}
/**
 * Whether a match can be played on these questions: `counts` is { easy, medium, hard }
 * for the mix or one topic; `difficulty` is the level picked on the arena page, or
 * null for Auto (the player's ramp, any difficulty may stand in).
 */
export function enoughQuestions(counts, difficulty = null) {
  const n = difficulty ? (counts?.[difficulty] ?? 0) : (counts?.easy ?? 0) + (counts?.medium ?? 0) + (counts?.hard ?? 0);
  return n >= TOPIC_MIN_QUESTIONS;
}

/** Whether a question belongs to a chapter (by its topic, the same rule the curriculum uses). */
export function inChapter(chapter, question) {
  return chapter.topics.includes(topicOf(question));
}

export function topicUnlockLevel(arena, topic) {
  for (const chapter of CURRICULUM[arena] ?? []) if (chapter.topics.includes(topic)) return chapter.level;
  return 0;
}

export function topicUnlocked(arena, topic, level) {
  return topicUnlockLevel(arena, topic) <= level;
}

/**
 * Placement test: a student who already knows the basics proves it instead of
 * grinding. Each correct answer climbs one chapter of the arena's curriculum,
 * with a question as hard as that chapter's tier plays; two misses end it. The
 * highest chapter passed becomes that arena's placement. It never gives XP,
 * coins or rank, and it opens chapters only up to MAX_LEVEL: beyond that, the
 * only way up is playing.
 */
export const PLACEMENT = Object.freeze({
  MAX_LEVEL: 40,
  STRIKES: 2,
  ANSWER_MS: 30_000,
  /** Answers this late (network delay) still count. */
  GRACE_MS: 1_500,
  /** A test left on a reveal this long is closed (progress kept). */
  IDLE_MS: 10 * 60_000,
  RETAKE_MS: 7 * 24 * 3600_000,
});

/** The chapters a placement test climbs: everything above level 0, up to the cap. */
export function placementLadder(arena) {
  return (CURRICULUM[arena] ?? []).filter((c) => c.level > 0 && c.level <= PLACEMENT.MAX_LEVEL);
}

/**
 * The level an arena's questions come from: the profile level, or the player's
 * placement in that arena when it is higher. Ranked play, characters and the
 * leaderboards keep using the real level.
 * @param {number} level
 * @param {Object<string, { level: number }> | undefined} placements
 */
export function learningLevel(level, placements, arena) {
  return Math.max(level ?? 0, placements?.[arena]?.level ?? 0);
}

/** Chapters split into open ones and the next one to open, for the home screen. */
export function learningPath(arena, level) {
  const chapters = CURRICULUM[arena] ?? [];
  return {
    open: chapters.filter((c) => c.level <= level),
    next: chapters.find((c) => c.level > level) ?? null,
  };
}
