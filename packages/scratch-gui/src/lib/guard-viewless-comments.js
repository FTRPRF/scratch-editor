import log from './log.js';

const GUARDED = Symbol('guardViewlessComments');

/**
 * A RenderedWorkspaceComment is registered on its workspace before its view
 * exists, so a constructor that throws midway leaves a comment without a view.
 * Every later focus change then threw on it, and so did clearing or disposing
 * the workspace (TR-5057). Keep such a comment out of focus and drop it on
 * dispose.
 * @param {Function} RenderedWorkspaceComment - Blockly's comments.RenderedWorkspaceComment.
 */
const guardViewlessComments = RenderedWorkspaceComment => {
    const proto = RenderedWorkspaceComment && RenderedWorkspaceComment.prototype;
    if (!proto || typeof proto.canBeFocused !== 'function' || typeof proto.dispose !== 'function' ||
        proto[GUARDED]) return;
    const canBeFocused = proto.canBeFocused;
    const dispose = proto.dispose;
    proto.canBeFocused = function () {
        return Boolean(this.view) && canBeFocused.call(this);
    };
    proto.dispose = function () {
        if (this.view) return dispose.call(this);
        log.warn('dispose: dropping a workspace comment that has no view', this.id);
        this.workspace.removeTopComment(this);
    };
    proto[GUARDED] = true;
};

export default guardViewlessComments;
