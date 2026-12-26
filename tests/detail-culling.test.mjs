import test from 'node:test';
import assert from 'node:assert/strict';
import {detailSize, minDetailSize, sortByDetailSize} from '../src/viewer/scene/model/layer/detailCulling.js';

const canvas = {clientWidth: 1600, clientHeight: 800};
const camera = {projection: 'perspective', eye: [0, 0, 100], perspective: {fov: 90}};

test('the threshold grows with the distance to the nearest point of the box', () => {
    assert.equal(detailSize([0, 0, 0, 3, 4, 12]), 13);
    // 90 degrees over 800 px at distance 100: one pixel is 0.25
    assert.ok(Math.abs(minDetailSize(camera, canvas, 2, [-1, -1, -50, 1, 1, 0]) - 0.5) < 1e-9);
    assert.equal(minDetailSize(camera, canvas, 2, [-1, -1, 90, 1, 1, 110]), 0); // the camera is inside the box
    assert.equal(minDetailSize(camera, canvas, 0, [-1, -1, -50, 1, 1, 0]), 0);
    assert.equal(minDetailSize({projection: 'ortho', ortho: {scale: 160}}, canvas, 2, []), 0.2);
});

test('a prefix of the reordered indices holds the biggest objects', () => {
    // three objects with 2, 4 and 1 indices
    const {indices, offsets, countAbove} = sortByDetailSize(new Uint16Array([10, 11, 20, 21, 22, 23, 30]), [1, 0.2, 5], [2, 4, 1]);
    assert.deepEqual(Array.from(offsets), [1, 3, 0]); // where each object's indices went, in object order
    assert.deepEqual(Array.from(indices), [30, 10, 11, 20, 21, 22, 23]);
    assert.ok(indices instanceof Uint16Array);
    assert.equal(countAbove(10), 0);
    assert.equal(countAbove(5), 1);
    assert.equal(countAbove(0.5), 3);
    assert.equal(countAbove(0), 7);
});
