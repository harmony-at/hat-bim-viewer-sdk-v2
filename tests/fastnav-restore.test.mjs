import test from 'node:test';
import assert from 'node:assert/strict';

// The SDK core starts its render loop on import, so it needs a minimal browser.
globalThis.window = {location: {search: ''}, addEventListener() {}};
globalThis.requestAnimationFrame = () => {};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = () => 0; // the core also keeps a 100 ms timer that would never let the test exit
const {FastNavPlugin} = await import('../src/plugins/FastNavPlugin/FastNavPlugin.js');
globalThis.setTimeout = realSetTimeout;

function fakeViewer(cfg = {scaleCanvasResolution: true}, restScale = 1) {
    const handlers = {};
    const noop = () => {};
    const scene = {
        models: {}, canvas: {resolutionScale: restScale}, glRedraw: noop,
        camera: {on: (name, fn) => (handlers.move = fn), off: noop},
        on: (name, fn) => (handlers.tick = fn), off: noop,
        _renderer: {setColorTextureEnabled: noop, setPBREnabled: noop, setSAOEnabled: noop, setTransparentEnabled: noop, setEdgesEnabled: noop},
    };
    const viewer = {scene, addPlugin: noop, removePlugin: noop, log: noop, error: noop};
    new FastNavPlugin(viewer, cfg);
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

test('a sharp canvas drops to the moving cap while the camera moves and comes back at rest', () => {
    for (const [scaleCanvasResolution, moving] of [[true, 0.6], [false, 1]]) {
        const {scene, move, tick} = fakeViewer({scaleCanvasResolution, maxMovingResolutionScale: 1}, 2);
        move();
        assert.equal(scene.canvas.resolutionScale, moving);
        tick(16);
        for (let i = 0; i < 40; i++) {
            tick(16);
        }
        assert.equal(scene.canvas.resolutionScale, 2);
    }
});

test('with a minimum frame rate the canvas stays sharp in motion until frames come too slowly', () => {
    const {scene, move, tick} = fakeViewer({scaleCanvasResolution: true, minMovingFps: 40}, 2);
    const frames = (count, ms) => {
        for (let i = 0; i < count; i++) {
            move();
            tick(ms);
        }
    };
    const rest = ms => {
        for (let t = 0; t <= ms; t += 100) {
            tick(100);
        }
    };
    frames(60, 16);
    assert.equal(scene.canvas.resolutionScale, 2); // fast enough: never downscaled
    frames(17, 50);
    assert.equal(scene.canvas.resolutionScale, 1);
    frames(17, 50);
    assert.equal(scene.canvas.resolutionScale, 0.6);
    rest(600);
    assert.equal(scene.canvas.resolutionScale, 2);
    move();
    assert.equal(scene.canvas.resolutionScale, 0.6); // remembered for the next movement
    rest(30000);
    move();
    assert.equal(scene.canvas.resolutionScale, 1); // and retried after a while
});
