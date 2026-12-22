import {test, expect} from '@playwright/test';

test('destroy or HTTP error cancels the entire IFC window and releases metadata', async ({page}) => {
    await page.goto('http://127.0.0.1:8080/dist/');
    const results = await page.evaluate(async () => {
        const {Viewer, XKTLoaderPlugin} = await import('/dist/xeokit-sdk.es.js');
        const canvasElement = document.body.appendChild(document.createElement('canvas'));
        const viewer = new Viewer({canvasElement});
        const spinner = viewer.scene.canvas.spinner;
        const initial = spinner.processes;
        const results = [];
        for (const mode of ['cancel','error']) {
            let requests = 0, aborts = 0, errors = 0;
            const loader = new XKTLoaderPlugin(viewer, {dataSource: {
                getXKT(src, ok, fail) {
                    requests++;
                    if (mode === 'error' && src === 'a') queueMicrotask(() => fail('HTTP 404'));
                    return {abort: () => aborts++};
                }
            }});
            const model = loader.load({id:mode, manifest:{converterApplication:'convert-ifc-batched', xktFiles:['a','b','c','d','e']}});
            model.on('error', () => errors++);
            if (mode === 'cancel') model.destroy();
            await new Promise(resolve => setTimeout(resolve, 10));
            results.push([requests, aborts, errors, spinner.processes - initial, !!viewer.metaScene.metaModels[mode], model.destroyed]);
            loader.destroy();
        }
        viewer.destroy();
        return results;
    });
    expect(results).toEqual([[4,4,0,0,false,true],[4,3,1,0,false,true]]);
});
