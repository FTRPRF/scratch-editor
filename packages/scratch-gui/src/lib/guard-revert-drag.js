import log from './log.js';

const GUARDED = Symbol('guardRevertDrag');

/**
 * Keep BlockDragStrategy.revertDrag from reconnecting a block into its own
 * subtree. When the start parent (or start child) ended up inside the dragged
 * stack, the reconnect throws a HierarchyRequestError in the middle of the
 * pointerup: the gesture never ends, and every later click throws "the gesture
 * had already been started" (TR-5057). Return the block to its start location
 * instead.
 * @param {Function} BlockDragStrategy - Blockly's dragging.BlockDragStrategy.
 */
const guardRevertDrag = BlockDragStrategy => {
    const proto = BlockDragStrategy && BlockDragStrategy.prototype;
    if (!proto || typeof proto.revertDrag !== 'function' || proto[GUARDED]) return;
    const revertDrag = proto.revertDrag;
    proto.revertDrag = function () {
        const block = this.block;
        const inStack = connection => {
            const source = connection && connection.getSourceBlock();
            return Boolean(source && block && block.getDescendants(false).includes(source));
        };
        if (inStack(this.startParentConn)) {
            log.warn('revertDrag: start parent is inside the dragged stack; returning it to its start',
                block.id, this.startParentConn.getSourceBlock().id);
            this.startParentConn = null;
        }
        if (inStack(this.startChildConn)) {
            log.warn('revertDrag: start child is inside the dragged stack; not healing',
                block.id, this.startChildConn.getSourceBlock().id);
            this.startChildConn = null;
        }
        return revertDrag.call(this);
    };
    proto[GUARDED] = true;
};

export default guardRevertDrag;
