import {UBO_BINDINGS, UniformBuffer} from './uniform_buffer.ts';
import {FADE_ZOOM_TABLE_SIZE} from '../render/fade_zoom_table.ts';

import type {Context} from './context.ts';
import type {FadeZoomTable} from '../render/fade_zoom_table.ts';

/**
 * @internal
 * The buffer behind the `FadeZoomUBO` block in the vertex shader prelude: the fade zoom table, packed four entries
 * to a `vec4` as std140 requires of arrays. `Painter.render` fills it at the start of a frame.
 */
export function createFadeZoomUniformBuffer(context: Context): UniformBuffer {
    return new UniformBuffer(context, UBO_BINDINGS.FadeZoomUBO,
        {offsets: {}, contentWords: FADE_ZOOM_TABLE_SIZE, sizeWords: FADE_ZOOM_TABLE_SIZE});
}

export function updateFadeZoomUniformBuffer(buffer: UniformBuffer, table: FadeZoomTable): void {
    buffer.pending.set(table.values);
    buffer.upload();
}
