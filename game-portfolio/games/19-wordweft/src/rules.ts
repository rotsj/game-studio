// Public rule facade. The simulation itself is kept in src/sim so it remains
// headless and can be hosted by @nullbound/core without importing Vue or DOM APIs.
export * from './sim/rules';
