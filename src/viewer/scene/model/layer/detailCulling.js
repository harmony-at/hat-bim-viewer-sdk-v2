// Objects that would cover only a few pixels are left out of the color pass: more of them while the camera moves,
// only the tiniest ones while it rests.

/** Size of an object, as the diagonal of its box. */
export const detailSize = aabb => Math.hypot(aabb[3] - aabb[0], aabb[4] - aabb[1], aabb[5] - aabb[2]);

/**
 * The smallest size worth drawing for things inside the given box, or 0 to draw everything.
 * Uses the nearest point of the box, so nothing is dropped that could be close to the camera.
 */
export function minDetailSize(camera, canvas, pixels, aabb) {
    const {clientWidth, clientHeight} = canvas;
    if (!pixels || !clientWidth || !clientHeight) {
        return 0;
    }
    if (camera.projection === "ortho") {
        return pixels * camera.ortho.scale / Math.max(clientWidth, clientHeight);
    }
    if (camera.projection !== "perspective") {
        return 0;
    }
    const eye = camera.eye;
    const distance = Math.hypot(
        Math.max(aabb[0] - eye[0], 0, eye[0] - aabb[3]),
        Math.max(aabb[1] - eye[1], 0, eye[1] - aabb[4]),
        Math.max(aabb[2] - eye[2], 0, eye[2] - aabb[5]));
    return pixels * 2 * distance * Math.tan(camera.perspective.fov * Math.PI / 360) / Math.min(clientWidth, clientHeight);
}

// A function of its own, so that the closure cannot keep the index arrays alive after they are uploaded
function prefixCounter(sortedSizes, ends) {
    return minSize => {
        let low = 0, high = sortedSizes.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (sortedSizes[mid] >= minSize) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }
        return low ? ends[low - 1] : 0;
    };
}

/**
 * Reorders the per-object blocks of an index array, biggest objects first, so that drawing a prefix of it leaves
 * out the smallest ones.
 *
 * @param indices All the blocks, concatenated in object order.
 * @param {number[]} sizes Size of each object.
 * @param {number[]} counts Number of indices of each object.
 * @returns {{indices, offsets: Uint32Array, countAbove: function(number): number}} The reordered array, where each
 * object's block now starts, and how many leading indices belong to objects at least as big as a given size.
 */
export function sortByDetailSize(indices, sizes, counts) {
    const starts = new Uint32Array(sizes.length);
    for (let i = 1; i < sizes.length; i++) {
        starts[i] = starts[i - 1] + counts[i - 1];
    }
    const order = Array.from(sizes.keys()).sort((a, b) => sizes[b] - sizes[a]);
    const sorted = new indices.constructor(indices.length);
    const sortedSizes = new Float32Array(sizes.length);
    const ends = new Uint32Array(sizes.length);
    const offsets = new Uint32Array(sizes.length);
    let end = 0;
    for (let i = 0; i < order.length; i++) {
        const object = order[i];
        sorted.set(indices.subarray(starts[object], starts[object] + counts[object]), end);
        offsets[object] = end;
        end += counts[object];
        sortedSizes[i] = sizes[object];
        ends[i] = end;
    }
    return {indices: sorted, offsets, countAbove: prefixCounter(sortedSizes, ends)};
}
