import test from 'node:test';
import assert from 'node:assert/strict';
import {loadManifestParts} from '../src/plugins/XKTLoaderPlugin/loadManifestParts.js';

const files = ['a', 'b', 'c', 'd', 'e'];

test('prefetch four, wait for metadata, consume in order and finalize groups', async () => {
    const pending = new Map(), parsed = [], groups = [];
    let release;
    const metadata = new Promise(resolve => { release = resolve; });
    const run = loadManifestParts({files, ifc: true, signal: new AbortController().signal,
        request: file => new Promise(resolve => pending.set(file, resolve)), metadata,
        parse: buffer => parsed.push(buffer.file), model: {preFinalize: () => groups.push(parsed.length)}});
    assert.deepEqual([...pending.keys()], files.slice(0, 4));
    for (const file of ['d','b','c','a']) pending.get(file)({file,byteLength:1});
    await Promise.resolve();
    assert.deepEqual(parsed, []);
    release();
    await new Promise(resolve => setTimeout(resolve, 1));
    pending.get('e')({file:'e',byteLength:1});
    await run;
    assert.deepEqual(parsed, files);
    assert.equal(groups.at(-1), 5);
});

test('stop on abort, and do not prefetch past a 16 MiB part', async () => {
    const c = new AbortController();
    const seen = [];
    const run = loadManifestParts({files, ifc:true, signal:c.signal, parts:[{src:'a',bytes:16777216}],
        request: async file => { seen.push(file); return new ArrayBuffer(0); },
        parse: () => assert.fail('parsed after abort')});
    assert.deepEqual(seen, ['a']);
    c.abort();
    await run;
});

test('failed part stops parsing and non-IFC stays sequential', async () => {
    const seen = [];
    await assert.rejects(loadManifestParts({files, ifc:false, signal:new AbortController().signal,
        request: async file => { seen.push(file); throw new Error('bad part'); }}), /bad part/);
    assert.deepEqual(seen, ['a']);
});

test('decode each part as it arrives and hand the result to parse in order', async () => {
    const decodedFiles = [], parsed = [];
    await loadManifestParts({files, ifc: true, signal: new AbortController().signal, metadata: Promise.resolve(),
        request: async file => ({file, byteLength: 1}),
        decode: async buffer => { decodedFiles.push(buffer.file); return buffer.file === 'c' ? null : buffer.file.toUpperCase(); },
        parse: (buffer, decoded) => parsed.push([buffer.file, decoded]), model: {preFinalize() {}}});
    assert.deepEqual(decodedFiles, files);
    assert.deepEqual(parsed, [['a', 'A'], ['b', 'B'], ['c', null], ['d', 'D'], ['e', 'E']]);
});
