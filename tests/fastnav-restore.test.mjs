import test from 'node:test';
import assert from 'node:assert/strict';

// The SDK core starts its render loop on import, so it needs a minimal browser.
globalThis.window = {location: {search: ''}, addEventListener() {}};
globalThis.requestAnimationFrame = () => {};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = () => 0; // the core also keeps a 100 ms timer that would never let the test exit
const {FastNavPlugin} = await import('../src/plugins/FastNavPlugin/FastNavPlugin.js');
globalThis.setTimeout = realSetTimeout;

function fakeViewer() {
    const handlers = {};
    const noop = () => {};
    const scene = {
        models: {}, canvas: {resolutionScale: 1}, glRedraw: noop,
        camera: {on: (name, fn) => (handlers.move = fn), off: noop},
        on: (name, fn) => (handlers.tick = fn), off: noop,
        _renderer: {setColorTextureEnabled: noop, setPBREnabled: noop, setSAOEnabled: noop, setTransparentEnabled: noop, setEdgesEnabled: noop},
    };
    const viewer = {scene, addPlugin: noop, removePlugin: noop, log: noop, error: noop};
    new FastNavPlugin(viewer, {scaleCanvasResolution: true});
    return {scene, move: () => handlers.move(), tick: deltaTime => handlers.tick({deltaTime})};
}

test('slow frames do not restore full quality while the camera keeps moving', () => {
    const {scene, move, tick} = fakeViewer();
    for (let i = 0; i < 3; i++) {
        move();
        tick(2000);
        assert.equal(scene._fastNavigation, true);
        assert.equal(scene.canvas.resolutionScale, 0.6);
    }
    tick(2000); // the last low quality frame was slow to render
    assert.equal(scene._fastNavigation, true);
});

test('full quality returns after half a second without movement', () => {
    const {scene, move, tick} = fakeViewer();
    move();
    tick(16);
    for (let i = 0; i < 31; i++) {
        tick(16);
    }
    assert.equal(scene._fastNavigation, true);
    tick(16);
    assert.equal(scene._fastNavigation, false);
    assert.equal(scene.canvas.resolutionScale, 1);
});
