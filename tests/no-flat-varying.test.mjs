import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';

// Chrome on macOS holds gigabytes of GPU memory when a shader that draws the model interpolates anything "flat".
// See the note in DTXLayer's clippableTest.
test('layer shaders declare no flat varyings', () => {
    const root = new URL('../src/viewer/scene/model/', import.meta.url);
    const offenders = readdirSync(root, {recursive: true})
        .filter(file => file.endsWith('.js'))
        .filter(file => /(["'`])flat\1|\bflat\s+(in|out)\b/.test(readFileSync(new URL(file, root), 'utf8')
            .replace(/\/\/.*$/gm, '')));
    assert.deepEqual(offenders, []);
});
