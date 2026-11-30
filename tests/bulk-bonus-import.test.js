import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../public/bulk-bonus-import.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('59 supplied static IDs are available as a zero-dollar draft',()=>{
 const ids=JSON.parse(script.match(/const STATIC_IDS=(\[[^;]+\]);/)[1]);
 assert.equal(ids.length,59);
 assert.equal(new Set(ids).size,59);
 assert.equal(ids[0],'535');assert.equal(ids.at(-1),'15205');
 assert.match(script,/map\(id=>id\+';0;'\)/);
});
test('bulk importer is read-only and only shown alongside authorized finance controls',()=>{
 assert.match(html,/src="\/bulk-bonus-import\.js"/);
 assert.match(script,/button\[data-action="new-ledger"\]/);
 assert.match(script,/data-bulk-results/);
 assert.match(script,/!Number\.isSafeInteger/);
 assert.match(script,/seen\.has\(id\)/);
 assert.doesNotMatch(script,/fetch\(|\/api\/ledger|method:\s*['"]POST|\bdb\.prepare/);
});
