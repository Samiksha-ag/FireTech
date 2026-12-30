// A topic tag as people read it: 'linked-lists' → 'linked lists', 'dbms-advanced' → 'DBMS advanced'.
const ACRONYMS = new Set(['oop', 'dbms', 'sql', 'os', 'ai', 'ml', 'api', 'cdn', 'xss', 'ci', 'cd', 'http', 'html', 'css', 'js', 'dns', 'tcp', 'udp', 'ip', 'llm', 'rag', 'mst', 'cap', 'jwt', 'cors', 'csrf']);

export const topicName = (tag) =>
  String(tag)
    .split('-')
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w))
    .join(' ');
