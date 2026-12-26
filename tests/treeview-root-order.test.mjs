import test from 'node:test';
import assert from 'node:assert/strict';

// The SDK core starts its render loop on import, so it needs a minimal browser.
globalThis.window = {location: {search: ''}, addEventListener() {}};
globalThis.requestAnimationFrame = () => {};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = () => 0; // the core also keeps a 100 ms timer that would never let the test exit
const {TreeViewPlugin} = await import('../src/plugins/TreeViewPlugin/TreeViewPlugin.js');
globalThis.setTimeout = realSetTimeout;

test('roots follow the order of the models in the tree, not the order their metadata arrived', () => {
    const root = (id, modelId) => ({id, metaModels: [{id: modelId}]});
    const tree = Object.assign(Object.create(TreeViewPlugin.prototype), {
        _metaModels: {first: {}, second: {}},
        // as left in the MetaScene when "second" finished before "first"
        _viewer: {metaScene: {rootMetaObjects: {
            b1: root('b1', 'second'), x: root('x', 'not in this tree'), a1: root('a1', 'first'), a2: root('a2', 'first'),
        }}},
    });
    assert.deepEqual(tree._getRootMetaObjects().map(metaObject => metaObject.id), ['a1', 'a2', 'b1', 'x']);
});
