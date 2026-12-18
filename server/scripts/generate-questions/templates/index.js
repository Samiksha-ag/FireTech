import { pythonDsa } from './pythonDsa.js';
import { jsDev } from './jsDev.js';
import { pythonAi } from './pythonAi.js';
import { jsDsa } from './jsDsa.js';
import { cppDsa } from './cppDsa.js';
import { javaDsa } from './javaDsa.js';

// Order matters: the generator draws from one seeded stream, group by group, so
// new sets go at the end and earlier questions stay byte-identical.
export const TEMPLATES = Object.freeze([...pythonDsa, ...jsDev, ...pythonAi, ...jsDsa, ...cppDsa, ...javaDsa]);
