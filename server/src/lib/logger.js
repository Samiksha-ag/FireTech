// Minimal structured logger. Swap for pino when there is somewhere to ship logs.

function line(level, msg, fields) {
  const entry = { t: new Date().toISOString(), level, msg, ...fields };
  if (fields?.err instanceof Error) entry.err = { message: fields.err.message, stack: fields.err.stack };
  return JSON.stringify(entry);
}

export const consoleLogger = Object.freeze({
  info: (msg, fields) => console.log(line('info', msg, fields)),
  warn: (msg, fields) => console.warn(line('warn', msg, fields)),
  error: (msg, fields) => console.error(line('error', msg, fields)),
});

export const silentLogger = Object.freeze({ info() {}, warn() {}, error() {} });
