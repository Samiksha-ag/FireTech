import { pythonDsa } from './pythonDsa.js';
import { jsDev } from './jsDev.js';
import { pythonAi } from './pythonAi.js';
import { jsDsa } from './jsDsa.js';
import { cppDsa } from './cppDsa.js';
import { javaDsa } from './javaDsa.js';
import { coreCs, CORE_CS_QUOTA } from './coreCs.js';
import { jsDev2, DEV_SET2_QUOTA } from './jsDev2.js';
import { jsDev3, DEV_SET3_QUOTA } from './jsDev3.js';
import { pythonAi2, AI_SET2_QUOTA, AI_CODEFREE_QUOTA } from './pythonAi2.js';
import { pythonAi3, AI_SET3_QUOTA, AI_CODEFREE3_QUOTA } from './pythonAi3.js';
import { dsaShared, DSA_SHARED_QUOTA } from './dsaShared.js';
import { pythonDsa2, PY_DSA2_QUOTA } from './pythonDsa2.js';
import { jsDsa2, JS_DSA2_QUOTA } from './jsDsa2.js';
import { cppDsa2, CPP_DSA2_QUOTA } from './cppDsa2.js';
import { javaDsa2, JAVA_DSA2_QUOTA } from './javaDsa2.js';
import { pythonDebug, PY_DEBUG_QUOTA } from './pythonDebug.js';
import { jsDebug, JS_DEBUG_QUOTA } from './jsDebug.js';

// Order matters: the generator draws from one seeded stream, group by group, so
// new sets go at the end and earlier questions stay byte-identical.
export const TEMPLATES = Object.freeze([...pythonDsa, ...jsDev, ...pythonAi, ...jsDsa, ...cppDsa, ...javaDsa, ...coreCs, ...jsDev2, ...jsDev3, ...pythonAi2, ...pythonAi3, ...dsaShared, ...pythonDsa2, ...jsDsa2, ...cppDsa2, ...javaDsa2, ...pythonDebug, ...jsDebug]);

/** Questions per difficulty for a group (`arena/language`, plus `#set` for a later set); groups not listed use --per. */
export const QUOTAS = Object.freeze({
  'core-cs/any': CORE_CS_QUOTA,
  'development/javascript#b2': DEV_SET2_QUOTA,
  'development/javascript#b3': DEV_SET3_QUOTA,
  'ai/python#b2': AI_SET2_QUOTA,
  'ai/any': AI_CODEFREE_QUOTA,
  'ai/python#b3': AI_SET3_QUOTA,
  'ai/any#b3': AI_CODEFREE3_QUOTA,
  'dsa/any': DSA_SHARED_QUOTA,
  'dsa/python#b2': PY_DSA2_QUOTA,
  'dsa/javascript#b2': JS_DSA2_QUOTA,
  'dsa/cpp#b2': CPP_DSA2_QUOTA,
  'dsa/java#b2': JAVA_DSA2_QUOTA,
  'debugging/python#b1': PY_DEBUG_QUOTA,
  'debugging/javascript#b1': JS_DEBUG_QUOTA,
});
