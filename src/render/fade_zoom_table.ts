/** Entries per zoom level in the fade zoom table. Shaders round a fade zoom to the nearest entry. */
export const FADE_ZOOM_STEPS_PER_ZOOM = 16;

/** Entries in the fade zoom table, from zoom 0 to 26 (the largest zoom a tile can have, plus one). */
export const FADE_ZOOM_TABLE_SIZE = 26 * FADE_ZOOM_STEPS_PER_ZOOM;

/** A camera brought to a whole zoom, for example by a double tap, may land a hair below it. */
const ZOOM_EPSILON = 1e-5;

/**
 * @internal
 * Opacities for the `line-fade-zoom` and `fill-fade-zoom` paint properties.
 *
 * A feature with fade zoom `z` is drawn while the map's zoom is at or above `z`. When the map's zoom crosses `z`,
 * the feature fades in or out over the fade duration, as symbols do when their placement changes. The opacity
 * therefore depends only on the fade zoom and on how the map's zoom moved, not on the feature or its tile: one
 * table, indexed by the fade zoom rounded to `1 / FADE_ZOOM_STEPS_PER_ZOOM`, serves every line and fill layer.
 */
export class FadeZoomTable {
    readonly values: Float32Array;
    /** Incremented whenever an entry changes, so that the table is uploaded only when needed. */
    version: number;
    fading: boolean;
    private _lastUpdate: number | undefined;

    constructor() {
        this.values = new Float32Array(FADE_ZOOM_TABLE_SIZE);
        this.version = 0;
        this.fading = false;
        this._lastUpdate = undefined;
    }

    /** Index of the entry used for features with fade zoom `fadeZoom`, as the shaders compute it. */
    static index(fadeZoom: number): number {
        // Half steps round up, as `floor(x + 0.5)` does in the shaders.
        const steps = Math.floor(Math.fround(fadeZoom) * FADE_ZOOM_STEPS_PER_ZOOM + 0.5);
        return Math.min(Math.max(steps, 0), FADE_ZOOM_TABLE_SIZE - 1);
    }

    /** Current opacity for features with fade zoom `fadeZoom`. */
    opacity(fadeZoom: number): number {
        return this.values[FadeZoomTable.index(fadeZoom)];
    }

    /**
     * Moves every entry towards its target for the map's `zoom` at time `now` (milliseconds). With a zero
     * `duration`, or on the first update, entries take their target at once. A fade starts in the update that
     * sees the zoom cross an entry and advances with the time between later updates. Returns true while an
     * entry is still fading.
     */
    update(zoom: number, now: number, duration: number): boolean {
        // Time passes for the table only while it fades. A map that stops rendering when nothing moves would
        // otherwise count its idle time, and a fade started after a pause would end in its first frame.
        const snap = this._lastUpdate === undefined || !(duration > 0);
        const step = snap ? 1 : this.fading ? (now - this._lastUpdate) / duration : 0;
        this._lastUpdate = now;

        let changed = false;
        let fading = false;
        const values = this.values;
        for (let i = 0; i < values.length; i++) {
            const target = zoom + ZOOM_EPSILON >= i / FADE_ZOOM_STEPS_PER_ZOOM ? 1 : 0;
            const value = values[i];
            if (value === target) continue;
            const next = Math.fround(target > value ? Math.min(target, value + step) : Math.max(target, value - step));
            if (next !== value) changed = true;
            values[i] = next;
            if (next !== target) fading = true;
        }
        this.fading = fading;
        if (changed) this.version++;
        return fading;
    }
}
