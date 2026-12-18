import {Component} from '../Component.js';
import {WEBGL_INFO} from '../webglInfo.js';

const EDL_DEFAULTS = Object.freeze({
    enabled: false,
    edlStrength: 1.0,
    edlRadius: 1.0
});

const EDL_LIMITS = Object.freeze({
    edlStrength: {min: 0.0, max: 5.0},
    edlRadius: {min: 0.5, max: 10.0}
});

function clampNumber(value, fallback, min, max) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return fallback;
    }
    return Math.min(max, Math.max(min, value));
}

/**
 * @desc Configures Eye-Dome Lighting (EDL) post-processing for a {@link Scene}.
 *
 * EDL enhances depth perception and silhouette contrast, especially for dense point cloud models.
 * Located at {@link Scene#edl}.
 */
class EDL extends Component {

    /** @private */
    constructor(owner, cfg = {}) {
        super(owner, cfg);

        const gl = this.scene && this.scene.canvas && this.scene.canvas.gl;
        const isWebGL2 = (typeof WebGL2RenderingContext !== "undefined") && (gl instanceof WebGL2RenderingContext);
        this._supported = Boolean(isWebGL2 || WEBGL_INFO.SUPPORTED_EXTENSIONS["WEBGL_depth_texture"]);

        this._enabled = false;
        this._edlStrength = EDL_DEFAULTS.edlStrength;
        this._edlRadius = EDL_DEFAULTS.edlRadius;

        this.enabled = cfg.enabled;
        this.edlStrength = cfg.edlStrength;
        this.edlRadius = cfg.edlRadius;
    }

    /**
     * Gets whether EDL is supported by the current WebGL context.
     *
     * @type {Boolean}
     */
    get supported() {
        return this._supported;
    }

    /**
     * Sets whether EDL is enabled for the {@link Scene}.
     *
     * Default value is ````false````.
     *
     * @type {Boolean}
     */
    set enabled(value) {
        value = !!value;
        if (this._enabled === value) {
            return;
        }
        this._enabled = value;
        this.glRedraw();
        this.fire("enabled", this._enabled);
    }

    /**
     * Gets whether EDL is enabled for the {@link Scene}.
     *
     * @type {Boolean}
     */
    get enabled() {
        return this._enabled;
    }

    /**
     * Sets the EDL shading strength.
     *
     * Clamped to ````[0.0, 5.0]````. Default value is ````1.0````.
     *
     * @type {Number}
     */
    set edlStrength(value) {
        const next = clampNumber(
            value,
            EDL_DEFAULTS.edlStrength,
            EDL_LIMITS.edlStrength.min,
            EDL_LIMITS.edlStrength.max
        );
        if (this._edlStrength === next) {
            return;
        }
        this._edlStrength = next;
        this.glRedraw();
        this.fire("edlStrength", this._edlStrength);
    }

    /**
     * Gets the EDL shading strength.
     *
     * @type {Number}
     */
    get edlStrength() {
        return this._edlStrength;
    }

    /**
     * Sets the EDL sampling radius in pixels.
     *
     * Clamped to ````[0.5, 10.0]````. Default value is ````1.0````.
     *
     * @type {Number}
     */
    set edlRadius(value) {
        const next = clampNumber(
            value,
            EDL_DEFAULTS.edlRadius,
            EDL_LIMITS.edlRadius.min,
            EDL_LIMITS.edlRadius.max
        );
        if (this._edlRadius === next) {
            return;
        }
        this._edlRadius = next;
        this.glRedraw();
        this.fire("edlRadius", this._edlRadius);
    }

    /**
     * Gets the EDL sampling radius in pixels.
     *
     * @type {Number}
     */
    get edlRadius() {
        return this._edlRadius;
    }

    /**
     * Returns true if EDL can currently be applied in the renderer.
     *
     * @private
     * @returns {Boolean}
     */
    get possible() {
        if (!this._supported || !this._enabled) {
            return false;
        }
        const projection = this.scene && this.scene.camera && this.scene.camera.projection;
        if (projection === "customProjection" || projection === "frustum") {
            return false;
        }
        return true;
    }

    /**
     * Resets EDL strength and radius (and optionally enabled state) to defaults.
     *
     * @param {Boolean} [resetEnabled=false] Also reset ````enabled```` to ````false```` when ````true````.
     */
    reset(resetEnabled = false) {
        this.edlStrength = EDL_DEFAULTS.edlStrength;
        this.edlRadius = EDL_DEFAULTS.edlRadius;
        if (resetEnabled) {
            this.enabled = EDL_DEFAULTS.enabled;
        }
    }
}

export {EDL, EDL_DEFAULTS, EDL_LIMITS};
