import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import {cleanShapes,clamp,safeColor} from '../server/shapeValidation.js';
import {wrappedLines} from '../src/canvasText.js';
import {mergeOfflineTextSnapshots} from '../src/offlineTextMerge.js';
import {hasPositionConflict} from '../src/positionConflict.js';
import {makeLocalReview} from '../src/reviewFallback.js';
import {createRateLimiter} from '../server/rateLimit.js';
import {createProject,deleteProject,readProjects,renameProject,saveProjects,upsertProject} from '../src/projectStore.js';

test('clamp bounds numbers and handles invalid input',()=>{
 assert.equal(clamp(12,0,10),10);
 assert.equal(clamp(-2,0,10),0);
 assert.equal(clamp('4',0,10),4);
 assert.equal(clamp('nope',3,10),3);
});

test('safeColor accepts hex colors and rejects unsafe values',()=>{
 assert.equal(safeColor('#0d99ff'),'#0d99ff');
 assert.equal(safeColor('#abc'),'#abc');
 assert.equal(safeColor('red'),'#ffffff');
 assert.equal(safeColor('url(javascript:alert(1))'),'#ffffff');
 assert.equal(safeColor('#abcd'),'#abcd');
 assert.equal(safeColor('#12345'),'#ffffff');
 assert.equal(safeColor(''),'#ffffff');
});

test('cleanShapes normalizes fields and caps the request size',()=>{
 const [shape]=cleanShapes([{type:'unknown',name:'x'.repeat(90),x:-2,y:12000,w:0,h:5000,fill:'not-css',text:'hello'}]);
 assert.equal(shape.type,'rect');
 assert.equal(shape.name.length,80);
 assert.equal(shape.x,0);
 assert.equal(shape.y,10000);
 assert.equal(shape.w,1);
 assert.equal(shape.h,4000);
 assert.equal(shape.fill,'#ffffff');
 assert.equal(shape.text,'hello');
 assert.deepEqual(cleanShapes(null),[]);
 assert.equal(cleanShapes([{}])[0].type,'rect');
 assert.throws(()=>cleanShapes(Array(201).fill({type:'rect'})),{status:400});
});

test('wrappedLines wraps words, preserves paragraphs and tolerates empty text',()=>{
 const ctx={measureText:value=>({width:value.length})};
 assert.deepEqual(wrappedLines(ctx,'one two three',7),['one two','three']);
 assert.deepEqual(wrappedLines(ctx,'a\n\nb',20),['a','','b']);
 assert.deepEqual(wrappedLines(ctx,'',20),['']);
});

test('undo manager reverses local edits without undoing a teammate change',()=>{
 const doc=new Y.Doc(),shapes=doc.getMap('shapes'),shape=new Y.Map();
 doc.transact(()=>{shape.set('x',0);shape.set('y',0);shapes.set('shape-1',shape);},'seed');
 const undo=new Y.UndoManager(shapes,{trackedOrigins:new Set(['local']),captureTimeout:0});
 doc.transact(()=>shape.set('x',20),'local');
 doc.transact(()=>shape.set('y',40),'teammate');
 undo.undo();
 assert.equal(shape.get('x'),0);
 assert.equal(shape.get('y'),40);
 doc.destroy();
});

test('offline text snapshots merge both additions against one shared base exactly once',()=>{
 const base='Love this direction ✨\nSpacing feels really clear.';
 const merged=mergeOfflineTextSnapshots(base,[{client:'peer-a',value:`${base} hi`},{client:'peer-b',value:`${base} hello`}]);
 assert.equal(merged,`${base} hi hello`);
 assert.equal((merged.match(/Love this direction/g)||[]).length,1);
});

test('offline text merge handles unspaced concurrent inserts, replacements, and overlapping edits',()=>{
 const base='abcdef';
 assert.equal(mergeOfflineTextSnapshots(base,[{client:'a',value:`${base}one`},{client:'b',value:`${base}two` }]),`${base}one\ntwo`);
 assert.equal(mergeOfflineTextSnapshots(base,[{client:'a',value:'aXcdef'},{client:'b',value:'aYcdef'}]),'aX\nYcdef');
 assert.equal(mergeOfflineTextSnapshots(base,[{client:'a',value:'aXYef'},{client:'b',value:'abZf'}]),'aXY\nZf');
 assert.equal(mergeOfflineTextSnapshots(base,[{client:'a',value:base}]),base);
});

test('offline position conflicts require distinct clients, distinct positions, and a shared base',()=>{
 const move=(client,x,baseX=0)=>({client,value:{x,y:10,baseX,baseY:10}});
 assert.equal(hasPositionConflict([move('a',20),move('b',40)]),true);
 assert.equal(hasPositionConflict([move('a',20),move('a',40)]),false);
 assert.equal(hasPositionConflict([move('a',20),move('b',20)]),false);
 assert.equal(hasPositionConflict([move('a',20),move('b',40,5)]),false);
});

test('project CRUD creates, opens, renames, persists, and deletes boards',()=>{
 const storage={value:null,getItem(){return this.value;},setItem(_key,value){this.value=value;}};
 const first=createProject('  Research  ',{id:'board-1',now:()=>100});
 assert.deepEqual(first,{id:'board-1',name:'Research',updated:100});
 let projects=upsertProject([],first);
 projects=upsertProject(projects,{...first,name:'Renamed'});
 assert.equal(projects.length,1);
 projects=renameProject(projects,'board-1','Final name',()=>200);
 assert.equal(projects[0].name,'Final name');
 assert.equal(projects[0].updated,200);
 saveProjects(projects,storage);
 assert.deepEqual(readProjects(storage),projects);
 assert.deepEqual(deleteProject(projects,'board-1'),[]);
 assert.equal(createProject('   ',{id:'empty'}).name,'Untitled');
 assert.equal(createProject('x'.repeat(100),{id:'long'}).name.length,80);
 assert.equal(createProject('Default ID').name,'Default ID');
 assert.equal(renameProject(projects,'board-1','   ')[0].name,projects[0].name);
 assert.equal(renameProject(projects,'missing','ignored')[0],projects[0]);
});

test('project storage failures fall back safely and save failures are ignored',()=>{
 const throwing={getItem(){throw new Error('blocked storage');},setItem(){throw new Error('blocked storage');}};
 assert.equal(readProjects(throwing,()=>123)[0].updated,123);
 assert.deepEqual(saveProjects([{id:'a'}],throwing),[{id:'a'}]);
 assert.equal(readProjects({getItem:()=> '[]'},()=>321)[0].updated,321);
});

test('local review fallback returns complete scores for a board and for an empty board',()=>{
 const review=makeLocalReview([{type:'frame'},{type:'text'},{type:'sticky'}]);
 assert.equal(review.local,true);
 assert.equal(review.layout.score,7);
 assert.match(review.consistency.reason,/2 text elements/);
 assert.match(review.summary,/1 frames/);
 const empty=makeLocalReview([]);
 assert.match(empty.summary,/ready for a new design/);
 assert.equal(empty.hierarchy.score,5);
 const spacious=makeLocalReview(Array.from({length:4},()=>({type:'frame'})));
 assert.equal(spacious.layout.score,8);
 assert.match(spacious.consistency.reason,/4 total objects/);
});

test('rate limiter allows the limit, blocks the next request, and resets its window',()=>{
 let now=0,allowed=0,blocked=0;
 const limit=createRateLimiter({limit:2,windowMs:1000,now:()=>now,keyFromRequest:req=>req.ip});
 const run=ip=>limit({ip},{status(code){assert.equal(code,429);return this;},json(){blocked++;}},()=>allowed++);
 run('a');run('a');run('a');run('b');
 assert.equal(allowed,3);assert.equal(blocked,1);
 now=1000;run('a');assert.equal(allowed,4);
});

test('rate limiter defaults to request IP and prunes expired client buckets',()=>{
 let now=0,allowed=0;
 const limit=createRateLimiter({limit:2000,windowMs:100,now:()=>now});
 const run=ip=>limit({ip},{status(){throw new Error('unexpected rate limit');},json(){}},()=>allowed++);
 for(let i=0;i<1001;i++)run(`client-${i}`);
 now=100;
 run(undefined);
 assert.equal(allowed,1002);
});

test('local UndoManager supports redo and preserves a teammate update that arrived before undo',()=>{
 const a=new Y.Doc(),b=new Y.Doc();let shapeA=new Y.Map(),shapeB=new Y.Map();
 a.transact(()=>{shapeA.set('x',0);shapeA.set('comment','base');a.getMap('shapes').set('one',shapeA);},'seed');
 Y.applyUpdate(b,Y.encodeStateAsUpdate(a));shapeB=b.getMap('shapes').get('one');
 const undo=new Y.UndoManager(a.getMap('shapes'),{trackedOrigins:new Set(['local']),captureTimeout:0});
 a.transact(()=>shapeA.set('x',12),'local');
 b.transact(()=>shapeB.set('teammateNote','kept'),'local');
 Y.applyUpdate(a,Y.encodeStateAsUpdate(b), 'remote');
 undo.undo();assert.equal(shapeA.get('x'),0);assert.equal(shapeA.get('teammateNote'),'kept');
 undo.redo();assert.equal(shapeA.get('x'),12);assert.equal(shapeA.get('teammateNote'),'kept');
 undo.destroy();a.destroy();b.destroy();
});

test('undo stacks are document-local and ignore teammate-origin transactions',()=>{
 const a=new Y.Doc(),b=new Y.Doc();
 a.getMap('shape').set('x',0);Y.applyUpdate(b,Y.encodeStateAsUpdate(a));
 const localA=new Y.UndoManager(a.getMap('shape'),{trackedOrigins:new Set(['local']),captureTimeout:0});
 const localB=new Y.UndoManager(b.getMap('shape'),{trackedOrigins:new Set(['local']),captureTimeout:0});
 a.transact(()=>a.getMap('shape').set('x',1),'local');
 b.transact(()=>b.getMap('shape').set('y',2),'local');
 Y.applyUpdate(a,Y.encodeStateAsUpdate(b), 'remote');
 localA.undo();
 assert.equal(a.getMap('shape').get('x'),0);assert.equal(a.getMap('shape').get('y'),2);
 assert.equal(localB.undoStack.length,1);
 localA.destroy();localB.destroy();a.destroy();b.destroy();
});

