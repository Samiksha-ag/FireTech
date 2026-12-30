// Core CS by subject, the way placement prep and college courses split it:
// DBMS, Computer Networks, Operating Systems, OOP and the rest. Training shows
// these as subject cards; the Learn path tags each Core CS chapter with its subject.
// A topic is a key in the arena's notes file (lessons/coreCs*.js).

export const SUBJECTS = Object.freeze({
  'core-cs': Object.freeze([
    {
      key: 'dbms',
      short: 'DBMS',
      name: 'Database Management Systems',
      icon: '🗃',
      hue: '#14e0c8',
      blurb: 'ER model, keys, normalization, SQL and joins, transactions, locks and indexes.',
      topics: ['dbms-intro', 'er-model', 'db-keys', 'normalization', 'sql', 'sql-joins', 'transactions', 'concurrency-control', 'indexing', 'sql-vs-nosql'],
    },
    {
      key: 'cn',
      short: 'CN',
      name: 'Computer Networks',
      icon: '🌐',
      hue: '#38bdf8',
      blurb: 'OSI and TCP/IP, devices, MAC and IP addressing, routing, TCP vs UDP, DNS and HTTP.',
      topics: ['networks', 'osi-model', 'network-devices', 'data-link-layer', 'subnetting', 'routing', 'tcp-udp', 'dns', 'http'],
    },
    {
      key: 'os',
      short: 'OS',
      name: 'Operating Systems',
      icon: '🖥',
      hue: '#ff5a1f',
      blurb: 'Processes, threads, CPU scheduling, synchronization, deadlocks, paging and file systems.',
      topics: ['os', 'process-management', 'threads', 'scheduling', 'synchronization', 'deadlocks', 'memory-management', 'virtual-memory', 'file-systems'],
    },
    {
      key: 'oop',
      short: 'OOP',
      name: 'Object-Oriented Programming',
      icon: '🧱',
      hue: '#b06cff',
      blurb: 'Classes and objects, encapsulation, abstraction, inheritance, polymorphism and SOLID.',
      topics: ['oop', 'classes-objects', 'encapsulation-abstraction', 'inheritance', 'polymorphism', 'design-principles'],
    },
    {
      key: 'coa',
      short: 'COA',
      name: 'Computer Organisation',
      icon: '🔲',
      hue: '#ffb400',
      blurb: 'Number systems, logic gates, how a computer works, caches and pipelining.',
      topics: ['number-systems', 'boolean-logic', 'computer-basics', 'architecture'],
    },
    {
      key: 'programming',
      short: 'Programming',
      name: 'Programming and languages',
      icon: '⌨',
      hue: '#4ade80',
      blurb: 'Programming basics, stack and heap memory, Java internals and compilers.',
      topics: ['programming-basics', 'memory', 'java', 'compilers'],
    },
    {
      key: 'systems',
      short: 'Security',
      name: 'Security and distributed systems',
      icon: '🛡',
      hue: '#f472b6',
      blurb: 'Encryption and common attacks, and what changes when one computer becomes many.',
      topics: ['security', 'distributed'],
    },
  ]),
});

// Older, wider notes whose ground the subject topics now cover in more depth.
const ALSO = Object.freeze({ 'core-cs': { dbms: 'dbms', 'dbms-advanced': 'dbms', 'networks-advanced': 'cn', 'os-advanced': 'os' } });

/** An arena's subjects, or null when it is organised by chapters only. */
export const subjectsOf = (arena) => SUBJECTS[arena] ?? null;

/** The subject a topic belongs to, or null. */
export function subjectOf(arena, topic) {
  const list = SUBJECTS[arena];
  if (!list) return null;
  const key = list.find((s) => s.topics.includes(topic))?.key ?? ALSO[arena]?.[topic];
  return list.find((s) => s.key === key) ?? null;
}
