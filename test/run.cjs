const fs = require('node:fs');
const { describe, it } = require('node:test');

// The upstream suite uses Mocha's callback-style tests.
global.describe = describe;
global.it = (name, run) => it(name, run.length ? (_, done) => run(done) : run);
for (const file of fs.readdirSync(__dirname).sort()) {
  if (/^test_.*\.js$/.test(file)) require('./' + file);
}
