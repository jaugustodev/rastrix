// Must be loaded before otel.ts (via --import) so the ESM hooks are in place
// before any instrumented module is imported. Uses module.registerHooks(),
// which replaces the deprecated --experimental-loader flag (removed in Node 27).
// Requires Node >= 26 (or 22.22.3+, 24.11.1+, 25.1.0+).
import { register } from "import-in-the-middle/register-hooks.mjs";

register();
