import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagnosticError,diagnosticReport} from '../src/sync-diagnostic.ts';
test('diagnostic excludes arbitrary messages, names and phases',()=>{
 const secret='private-family-token-123';
 const e=new TypeError(secret);e.stack=secret;
 assert.equal(diagnosticError('journal-read',e),'journal-read: TypeError');
 e.name=secret;
 assert.equal(diagnosticError(secret,e),'unknown: UNKNOWN');
 assert.equal(diagnosticError('remote-pull',new Error('PHOTO_ACCESS_DENIED')),'remote-pull: PHOTO_ACCESS_DENIED');
 assert.ok(!diagnosticReport('V1.3.11','abcdef0',diagnosticError('sync',e)).includes(secret));
});
