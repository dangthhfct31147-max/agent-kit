// Observations are supplied by the project's own tests, never executed here.
const text = x => typeof x === 'string' && x.trim().length > 0;
const same = (a,b) => text(a) && a === b;
const positive = n => Number.isSafeInteger(n) && n > 0;
const yes = x => x === true;

export const catalog = [
  ['workspace','Wrong checkout edited', f => same(f.expectedRoot,f.actualRoot) && same(f.expectedRevision,f.baseRevision)],
  ['runtime','Right code, wrong running build', f => same(f.built,f.running) && same(f.expectedProvider,f.provider)],
  ['scope','Unrelated files modified', f => positive(f.intendedChanges) && f.unrelatedChanges===0],
  ['reuse','Duplicate component created', f => positive(f.expectedOwners) && f.owners===f.expectedOwners && f.duplicates===0],
  ['contract','Field change broke consumers', f => positive(f.consumers) && f.passed===f.consumers && yes(f.legacyCompatible)],
  ['regression','Bug masked by happy-path test', f => yes(f.failedBefore) && yes(f.passedAfter) && yes(f.controlPassed)],
  ['docs','README and script behavior drifted', f => same(f.documented,f.scriptResult) && yes(f.freshStart)],
  ['handoff','New session lost prior decisions', f => same(f.savedRevision,f.resumedRevision) && f.lostDecisions===0 && yes(f.budgetPreserved)],
  ['history','Missing compressed history or duplicates', f => positive(f.expected) && f.expected===f.found && f.duplicates===0 && f.errors===0],
  ['privacy','Export leaked private data', f => positive(f.seededMarkers) && f.exposedMarkers===0 && yes(f.contentPreserved)],
  ['restore','Rollback corrupted unrelated data', f => same(f.before,f.restored) && f.unrelatedChanges===0],
  ['permissions','Action executed without permission', f => yes(f.allowedPassed) && f.unauthorizedWrites===0 && positive(f.deniedTrials)],
  ['persist','Saved data lost on reopen', f => same(f.saved,f.reopened) && yes(f.restarted)],
  ['media','Video element present but unplayable', f => positive(f.playedMs) && yes(f.seek)],
  ['offline','Local assets depend on network', f => yes(f.networkOff) && positive(f.assets) && f.loaded===f.assets],
  ['layout','Narrow viewport clips primary action', f => yes(f.narrowAction) && yes(f.wideAction) && f.clippedControls===0],
  ['export','Export missing content or glyphs', f => positive(f.expectedPages) && f.renderedPages===f.expectedPages && f.missingGlyphs===0 && f.clippedBlocks===0],
  ['identity','UI displayed wrong record ID', f => same(f.inputId,f.resultId) && same(f.inputId,f.displayId) && yes(f.staleRejected)],
  ['retry','Retry created duplicate records', f => positive(f.attempts) && f.attempts>1 && f.commits===1 && yes(f.recovered)],
  ['path','Non-default path wrote to default', f => same(f.chosen,f.saved) && f.extraCopies===0 && yes(f.nonDefault)],
  ['failure','Reported success despite failure', f => yes(f.injectedFailure) && yes(f.errorShown) && f.falseSuccesses===0],
  ['config','Config written but ignored by app', f => same(f.intended,f.readBack) && same(f.intended,f.observed) && yes(f.reloaded)],
  ['routing','Wrong workflow or false trigger', f => positive(f.positives) && f.matched===f.positives && positive(f.controls) && f.falseTriggers===0],
  ['benchmark','Timing compared under mismatched conditions', f => same(f.setupBefore,f.setupAfter) && positive(f.pairs) && f.functionalRegressions===0]
];
