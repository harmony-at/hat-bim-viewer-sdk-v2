// Giải nén XKT v12 (zipped) trong Web Worker bằng DecompressionStream của trình duyệt, để luồng
// chính không bị chặn và nhiều part được giải nén song song. Trả về null khi môi trường không hỗ
// trợ hoặc giải nén lỗi; bên gọi khi đó dùng lại pako như cũ.

const IDLE_TIMEOUT = 10000;

// Chạy trong Worker: tách các phần tử theo header XKT rồi giải nén từng phần.
const workerSource = `
const inflate = bytes => bytes.length === 0
    ? Promise.resolve(new ArrayBuffer(0))
    : new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
self.onmessage = async ({data: {id, buffer}}) => {
    try {
        const view = new DataView(buffer);
        const count = view.getUint32(4, true);
        const elements = [];
        let offset = (count + 2) * 4;
        for (let i = 0; i < count; i++) {
            const size = view.getUint32((i + 2) * 4, true);
            elements.push(inflate(new Uint8Array(buffer, offset, size)));
            offset += size;
        }
        const buffers = await Promise.all(elements);
        self.postMessage({id, buffers}, buffers);
    } catch (e) {
        self.postMessage({id, error: String(e && e.message || e)});
    }
};
`;

const jobs = new Map();
let workers = [];
let nextJob = 0;
let nextWorker = 0;
let idleTimer = null;
let broken = false;

function supported() {
    return !broken && typeof Worker === "function" && typeof DecompressionStream === "function" && typeof Blob === "function";
}

function terminate() {
    workers.forEach(worker => worker.terminate());
    workers = [];
    jobs.forEach(resolve => resolve(null));
    jobs.clear();
}

function createWorkers() {
    const count = Math.min(4, Math.max(1, (globalThis.navigator?.hardwareConcurrency || 4) - 2));
    const url = URL.createObjectURL(new Blob([workerSource], {type: "text/javascript"}));
    for (let i = 0; i < count; i++) {
        const worker = new Worker(url);
        worker.onmessage = ({data}) => {
            const resolve = jobs.get(data.id);
            if (!resolve) return;
            jobs.delete(data.id);
            resolve(data.error ? null : data.buffers);
            scheduleIdle();
        };
        worker.onerror = () => { // Ví dụ CSP chặn worker dạng blob
            broken = true;
            terminate();
        };
        workers.push(worker);
    }
}

function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!jobs.size) idleTimer = setTimeout(terminate, IDLE_TIMEOUT);
}

function isZippedV12(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 8) return false;
    const first = new DataView(buffer).getUint32(0, true);
    return (first >>> 31) === 1 && (first & 0x7fffffff) === 12;
}

/**
 * Giải nén một file XKT v12 ngoài luồng chính.
 *
 * @param {ArrayBuffer} buffer Nội dung file XKT.
 * @returns {Promise<ArrayBuffer[]|null>} Các phần tử đã giải nén theo đúng thứ tự trong file, hoặc null.
 */
export function inflateXKT(buffer) {
    if (!supported() || !isZippedV12(buffer)) return Promise.resolve(null);
    clearTimeout(idleTimer);
    try {
        if (!workers.length) createWorkers();
        return new Promise(resolve => {
            const id = nextJob++;
            jobs.set(id, resolve);
            workers[nextWorker++ % workers.length].postMessage({id, buffer});
        });
    } catch (e) {
        broken = true;
        terminate();
        return Promise.resolve(null);
    }
}
