import {readFileSync} from 'node:fs';
import {CspParser} from 'csp_evaluator/dist/parser.js';
import {CspEvaluator} from 'csp_evaluator/dist/evaluator.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const match=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
if(!match)throw Error('Missing CSP');
const findings=new CspEvaluator(new CspParser(match[1]).csp).evaluate();
console.log(JSON.stringify(findings,null,2));
if(findings.some(f=>f.severity===10))process.exitCode=1;
