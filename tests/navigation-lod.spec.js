import {test, expect} from '@playwright/test';

for (const hasLOD of [false, true]) {
test(hasLOD ? 'FastNav reduces only moving colour passes' : 'FastNav preserves legacy geometry', async ({page}) => {
    await page.goto('http://127.0.0.1:8080/dist/');
    const frames = await page.evaluate(async hasLOD => {
        const {Viewer, SceneModel, FastNavPlugin, buildSphereGeometry} = await import('/dist/xeokit-sdk.es.js');
        const canvasElement = document.body.appendChild(document.createElement('canvas'));
        const viewer = new Viewer({canvasElement, dtxEnabled: true});
        const scene = viewer.scene;
        new FastNavPlugin(viewer, {scaleCanvasResolution: 'auto'});
        const model = new SceneModel(scene, {isModel: true});
        model._navigationLOD = true;
        const {positions, indices} = buildSphereGeometry({});
        const navigationIndices = hasLOD ? Uint32Array.from(indices.slice(0, 36)) : undefined;
        model.createGeometry({id: 'sphere', primitive: 'triangles', positions, indices, navigationIndices});
        model.createMesh({id: 'mesh', geometryId: 'sphere', position: [0, 0, 0]});
        model.createEntity({id: 'object', meshIds: ['mesh']});
        model.finalize();
        scene.fire('tick', {deltaTime: 1000});
        viewer.cameraFlight.jumpTo(model);
        const gl = scene.canvas.gl;
        const draw = gl.drawElementsInstanced.bind(gl);
        let count;
        const buffers = new Set();
        gl.drawElementsInstanced = (mode, n, ...args) => {
            if (mode === gl.TRIANGLES) {
                count = n;
                buffers.add(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING));
            }
            draw(mode, n, ...args);
        };
        const frame = () => {
            count = 0;
            scene.render(true);
            return [count, scene.canvas.resolutionScale, gl.getError()];
        };
        scene.camera.zoom(-0.5);
        const zoomIn = frame();
        scene.camera.zoom(0.5);
        const zoomOut = frame();
        scene._measuring = true;
        const measured = frame();
        scene._measuring = false;
        scene.fire('tick', {deltaTime: 1000});
        const still = frame();
        viewer.destroy();
        return {zoomIn, zoomOut, measured, still, full: indices.length, buffers: buffers.size};
    }, hasLOD);
    expect(frames.buffers).toBe(hasLOD ? 2 : 1);
    expect(frames.zoomIn).toEqual([hasLOD ? 36 : frames.full, 0.6, 0]);
    expect(frames.zoomOut).toEqual(frames.zoomIn);
    expect(frames.measured).toEqual([frames.full, 0.6, 0]);
    expect(frames.still).toEqual([frames.full, 1, 0]);
});
}
