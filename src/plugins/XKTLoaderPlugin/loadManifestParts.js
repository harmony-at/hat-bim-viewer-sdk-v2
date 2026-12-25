// Keep downloads bounded and ordered, even when the first response is the slowest.
export async function loadManifestParts({files, parts, ifc, request, metadata, decode, parse, model, signal}) {
    const pending = [];
    const limit = ifc ? 4 : 1;
    const budget = 16 * 1024 * 1024;
    let reserved = 0;
    let next = 0;
    function fill() {
        while (!signal.aborted && pending.length < limit && next < files.length) {
            const part = parts?.[next];
            const size = part?.src === files[next] && Number.isSafeInteger(part.bytes) && part.bytes > 0 ? part.bytes : budget / limit;
            if (pending.length && reserved + size > budget) break;
            const index = next++;
            reserved += size;
            // A later request can fail before its turn. Observe it immediately.
            const entry = {size, ready: false};
            entry.response = request(files[index]).then(async buffer => {
                // Decoding runs ahead of parsing, alongside the other prefetched parts.
                const decoded = decode && !signal.aborted ? await decode(buffer) : null;
                entry.ready = true;
                return {buffer, decoded};
            }).catch(error => ({error}));
            pending.push(entry);
        }
    }
    if (ifc) fill();
    await metadata;
    if (!ifc) fill();
    let count = 0;
    let bytes = 0;
    let start = performance.now();
    while (pending.length && !signal.aborted) {
        const {response, size} = pending.shift();
        const result = await response;
        if (signal.aborted) return;
        if ('error' in result) throw result.error;
        reserved -= size;
        if (ifc) fill();
        await parse(result.buffer, result.decoded);
        if (signal.aborted) return;
        bytes += result.buffer.byteLength;
        count++;
        // A network wait can span a frame. Never expose unfinalized layers to the renderer.
        if (!ifc || !pending[0]?.ready || count >= 4 || bytes >= 512 * 1024 || performance.now() - start >= 8) {
            model.preFinalize();
            count = bytes = 0;
            if (pending.length || next < files.length) {
                await new Promise(resolve => setTimeout(resolve, 0));
                if (!ifc) fill();
            }
            start = performance.now();
        }
    }
}
