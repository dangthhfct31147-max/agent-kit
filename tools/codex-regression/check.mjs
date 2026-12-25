import { readFileSync } from 'node:fs';
import { catalog } from './catalog.mjs';
const rules = new Map(catalog.map(([id,label,check])=>[id,check]));
const record = x => x !== null && typeof x==='object' && !Array.isArray(x);
const ref = x => typeof x==='string' && x.trim().length>0;
const passed = x => record(x) && x.pass===true && ref(x.ref);
function improved(m) {
  if (!record(m) || !ref(m.ref) || !ref(m.name) || m.sameConditions!==true ||
      m.representative!==true || !Number.isFinite(m.before) || !Number.isFinite(m.after)) return false;
  return (m.direction==='lower' && m.after<m.before) || (m.direction==='higher' && m.after>m.before);
}
function grade({id,target,facts,evidence:e}) {
  const checks = [
    ['change',ref(e.change)],
    ['test',passed(e.test) && rules.get(id)(facts)],
    ['live',passed(e.live) && e.live.kind==='real'],
    ['metric',improved(e.metric)]
  ];
  const missing = checks.filter(([,ok])=>!ok).map(([key])=>key);
  const level = missing.length ? checks.findIndex(([,ok])=>!ok) : checks.length;
  const failure = e.test?.pass===false || e.live?.pass===false || (passed(e.test) && !rules.get(id)(facts));
  return {id,target,level,missing,pass:level>=target && !failure};
}
function run() {
  const args = process.argv.slice(2);
  if (args.length===1 && args[0]==='--list') {
    return {catalog:catalog.map(([id,label])=>({id,label}))};
  }
  if (args.length) throw Error();
  const {cases} = JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''));
  if (!Array.isArray(cases) || !cases.length || cases.some(c =>
    !record(c) || !rules.has(c.id) || ![1,2,3,4].includes(c.target) ||
    !record(c.facts) || !record(c.evidence)) || new Set(cases.map(c=>c.id)).size!==cases.length) throw Error();
  const results = cases.map(grade);
  const pass = results.every(r=>r.pass);
  if (!pass) process.exitCode=1;
  return {pass,results};
}
try { console.log(JSON.stringify(run(),null,2)); }
catch { console.log(JSON.stringify({error:'INVALID_INPUT'})); process.exitCode=2; }
