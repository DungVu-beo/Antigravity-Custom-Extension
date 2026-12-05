#!/usr/bin/env node
/**
 * CLI entrypoint delegating to lumina-theme/compiler.js (single source of truth).
 */
const compiler = require("../lumina-theme/compiler");

if (require.main === module) {
  compiler.main();
}

module.exports = compiler;
