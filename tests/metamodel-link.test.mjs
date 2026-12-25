import test from 'node:test';
import assert from 'node:assert/strict';
import {MetaScene} from '../src/viewer/metadata/MetaScene.js';

const newScene = () => new MetaScene({on: () => {}}, {});
const load = (scene, id, data) => scene.createMetaModel(id, JSON.parse(JSON.stringify(data)));
const snapshot = scene => Object.keys(scene.metaObjects).sort().map(id => {
    const o = scene.metaObjects[id];
    return [id, o.parent ? o.parent.id : null, (o.children || []).map(c => c.id).sort(),
        o.metaModels.map(m => m.id).sort(), o.propertySets.map(p => p && p.id), scene.metaObjectsByType[o.type][id] === o];
});

// "project" and "storey" are shared, "orphan" gets its parent and property set from a later model
const a = {metaObjects: [{id: 'project', type: 'IfcProject'}, {id: 'storey', type: 'IfcBuildingStorey', parent: 'project'},
    {id: 'wall', type: 'IfcWall', parent: 'storey', propertySetIds: ['p1']}, {id: 'orphan', type: 'IfcWall', parent: 'late', propertySetIds: ['p2']}],
    propertySets: [{id: 'p1', properties: []}]};
const b = {metaObjects: [{id: 'project', type: 'IfcProject'}, {id: 'storey', type: 'IfcBuildingStorey', parent: 'project'},
    {id: 'late', type: 'IfcSlab', parent: 'storey'}, {id: 'late', type: 'IfcSlab', parent: 'storey'}],
    propertySets: [{id: 'p2', properties: []}]};

test('incremental linking matches a full relink', () => {
    const fast = newScene();
    load(fast, 'a', a);
    load(fast, 'b', b);
    const full = newScene();
    load(full, 'a', a);
    full._relinkAll = true;
    load(full, 'b', b);
    assert.deepEqual(snapshot(fast), snapshot(full));
    assert.equal(fast.metaObjects.orphan.parent, fast.metaObjects.late);
    assert.deepEqual(fast.metaObjects.orphan.propertySets.map(p => p.id), ['p2']);
    assert.equal(fast.metaObjects.storey.children.length, 2);
    assert.equal(fast._unresolved.size, 0);
});

test('destroy then reload restores the hierarchy', () => {
    const scene = newScene();
    load(scene, 'a', a);
    load(scene, 'b', b);
    const before = snapshot(scene);
    scene.destroyMetaModel('b');
    assert.equal(scene.metaObjects.late, undefined);
    load(scene, 'b', b);
    assert.deepEqual(snapshot(scene), before);
});
