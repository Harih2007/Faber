import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const [server,client]=await Promise.all([
 readFile(new URL('../server/index.js',import.meta.url),'utf8'),
 readFile(new URL('../src/App.jsx',import.meta.url),'utf8'),
]);

test('server applies security headers and rate limits every API route',()=>{
 assert.match(server,/X-Content-Type-Options','nosniff/);
 assert.match(server,/Content-Security-Policy/);
 assert.match(server,/app\.use\('\/api',createRateLimiter/);
});

test('room token is server-only and WebSocket upgrades require the HttpOnly cookie',()=>{
 assert.match(server,/process\.env\.FABER_ROOM_TOKEN/);
 assert.match(server,/HttpOnly; SameSite=Strict/);
 assert.match(server,/equalSecret\(cookies\.faber_room\|\|'',roomToken\)/);
 assert.doesNotMatch(server,/legacyAuth/);
 assert.doesNotMatch(client,/FABER_ROOM_TOKEN|GEMINI_API_KEY/);
});
