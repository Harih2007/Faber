import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import {cleanShapes,clamp,safeColor} from '../server/shapeValidation.js';
import {wrappedLines} from '../src/canvasText.js';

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
