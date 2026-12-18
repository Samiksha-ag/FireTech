import { pythonDsa } from './pythonDsa.js';
import { jsDev } from './jsDev.js';
import { pythonAi } from './pythonAi.js';
import { jsDsa } from './jsDsa.js';
import { cppDsa } from './cppDsa.js';
import { javaDsa } from './javaDsa.js';
import { coreCs, CORE_CS_QUOTA } from './coreCs.js';
import { jsDev2, DEV_SET2_QUOTA } from './jsDev2.js';
import { jsDev3, DEV_SET3_QUOTA } from './jsDev3.js';

// Order matters: the generator draws from one seeded stream, group by group, so
// new sets go at the end and earlier questions stay byte-identical.
export const TEMPLATES = Object.freeze([...pythonDsa, ...jsDev, ...pythonAi, ...jsDsa, ...cppDsa, ...javaDsa, ...coreCs, ...jsDev2, ...jsDev3]);

/** Questions per difficulty for a group (`arena/language`, plus `#set` for a later set); groups not listed use --per. */
export const QUOTAS = Object.freeze({
  'core-cs/any': CORE_CS_QUOTA,
  'development/javascript#b2': DEV_SET2_QUOTA,
  'development/javascript#b3': DEV_SET3_QUOTA,
});
