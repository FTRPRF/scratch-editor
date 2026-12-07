import guardRevertDrag from '../../../src/lib/guard-revert-drag.js';
import log from '../../../src/lib/log.js';

const makeBlock = id => {
    const block = {id, children: []};
    block.getDescendants = () => [block, ...block.children.flatMap(child => child.getDescendants())];
    return block;
};
const connectionOf = block => ({getSourceBlock: () => block});

describe('guardRevertDrag', () => {
    let Strategy;
    let seen;

    beforeEach(() => {
        jest.spyOn(log, 'warn').mockImplementation(() => {});
        seen = null;
        Strategy = class {
            revertDrag () {
                seen = {parent: this.startParentConn, child: this.startChildConn};
            }
        };
        guardRevertDrag(Strategy);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('a start parent inside the dragged stack is not reconnected', () => {
        const dragged = makeBlock('dragged');
        const inner = makeBlock('inner');
        dragged.children.push(inner);
        const strategy = Object.assign(new Strategy(), {block: dragged, startParentConn: connectionOf(inner)});

        strategy.revertDrag();

        expect(seen.parent).toBeNull();
        expect(log.warn).toHaveBeenCalled();
    });

    test('a start child inside the dragged stack is not healed', () => {
        const dragged = makeBlock('dragged');
        const strategy = Object.assign(new Strategy(), {block: dragged, startChildConn: connectionOf(dragged)});

        strategy.revertDrag();

        expect(seen.child).toBeNull();
    });

    test('an ordinary revert keeps both connections', () => {
        const parent = connectionOf(makeBlock('parent'));
        const child = connectionOf(makeBlock('child'));
        const strategy = Object.assign(new Strategy(), {
            block: makeBlock('dragged'), startParentConn: parent, startChildConn: child
        });

        strategy.revertDrag();

        expect(seen).toEqual({parent, child});
        expect(log.warn).not.toHaveBeenCalled();
    });

    test('guarding twice wraps once', () => {
        const wrapped = Strategy.prototype.revertDrag;
        guardRevertDrag(Strategy);
        expect(Strategy.prototype.revertDrag).toBe(wrapped);
    });
});
