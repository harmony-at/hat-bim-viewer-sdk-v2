import {test, expect} from '@playwright/test';

test('FastNav preserves the same mesh on zoom in, zoom out and restore', async ({page}) => {
    await page.goto('http://127.0.0.1:8080/dist/');
    const frames = await page.evaluate(async () => {
        const {Viewer, SceneModel, FastNavPlugin, buildSphereGeometry} = await import('/dist/xeokit-sdk.es.js');
        const canvasElement = document.body.appendChild(document.createElement('canvas'));
        const viewer = new Viewer({canvasElement, dtxEnabled: true});
        const scene = viewer.scene;
        new FastNavPlugin(viewer, {scaleCanvasResolution: 'auto'});
        const model = new SceneModel(scene, {isModel: true});
        model._navigationLOD = true;
        const {positions, indices} = buildSphereGeometry({});
        model.createGeometry({id: 'sphere', primitive: 'triangles', positions, indices});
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
        scene.fire('tick', {deltaTime: 1000});
        const still = frame();
        viewer.destroy();
        return {zoomIn, zoomOut, still, full: indices.length, buffers: buffers.size};
    });
    expect(frames.buffers).toBe(1);
    expect(frames.zoomIn).toEqual([frames.full, 0.6, 0]);
    expect(frames.zoomOut).toEqual([frames.full, 0.6, 0]);
    expect(frames.still).toEqual([frames.full, 1, 0]);
});
