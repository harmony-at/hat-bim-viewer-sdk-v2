import test from 'node:test';
import assert from 'node:assert/strict';
import {SceneModelMesh} from '../src/viewer/scene/model/SceneModelMesh.js';
import {math} from '../src/viewer/scene/math/math.js';

function newMesh(origin) {
    const colors = [];
    const model = {worldMatrix: math.identityMat4(), glRedraw() {}};
    const mesh = new SceneModelMesh(model, 'm', [10, 20, 30], 255, null, null);
    mesh.layer = {setColor: (id, color) => colors.push(Array.from(color)), setTransparent() {}, aabbChanged() {}};
    mesh.origin = origin;
    return {mesh, colors};
}

test('the world box includes the origin and leaves the shared inputs untouched', () => {
    const origin = math.vec3([100, 200, 300]), local = math.AABB3([0, 0, 0, 1, 2, 3]);
    const {mesh} = newMesh(origin);
    mesh.aabb = local;
    assert.deepEqual(Array.from(mesh.aabb), [100, 200, 300, 101, 202, 303]);
    assert.deepEqual(Array.from(mesh.aabb), [100, 200, 300, 101, 202, 303]);
    assert.deepEqual(Array.from(local), [0, 0, 0, 1, 2, 3]);
    assert.deepEqual(Array.from(origin), [100, 200, 300]);
    mesh.model.worldMatrix = math.translationMat4v([0, 0, 1000]);
    mesh._sceneModelDirty();
    assert.deepEqual(Array.from(mesh.aabb), [100, 200, 1300, 101, 202, 1303]);
});

test('colorize and color stay independent once either changes', () => {
    const {mesh, colors} = newMesh(null);
    mesh._setColor([1, 2, 3]);
    assert.deepEqual(Array.from(mesh._colorize), [10, 20, 30, 255]);

    const other = newMesh(null);
    other.mesh._setColorize([200, 0, 0]);
    other.mesh._setColorize(null);
    assert.deepEqual(other.colors, [[200, 0, 0, 255], [10, 20, 30, 255]]);
    assert.deepEqual(colors, [[1, 2, 3, 255]]);
});

test('opacity applies to both colors', () => {
    const {mesh} = newMesh(null);
    mesh._setOpacity(100, 0);
    mesh._setColorize([200, 0, 0]);
    assert.deepEqual(Array.from(mesh._color), [10, 20, 30, 100]);
    assert.deepEqual(Array.from(mesh._colorize), [200, 0, 0, 100]);
});
