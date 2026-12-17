/**
 * Where getNationalGroupsForBuild leaves its reason for svelte.config.js's handleHttpError, which
 * runs in the same process and is told only a status and a path.
 */
export const BUILD_FAILURE = Symbol.for('pauseai.buildFailure')
