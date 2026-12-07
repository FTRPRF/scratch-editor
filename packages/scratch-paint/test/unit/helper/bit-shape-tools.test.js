import paper from '@scratch/paper';
import OvalTool from '../../../src/helper/bit-tools/oval-tool';
import RectTool from '../../../src/helper/bit-tools/rect-tool';
import {commitOvalToBitmap, commitRectToBitmap} from '../../../src/helper/bitmap';

jest.mock('../../../src/helper/bitmap', () => ({
    commitOvalToBitmap: jest.fn(),
    commitRectToBitmap: jest.fn()
}));
jest.mock('../../../src/helper/layer', () => ({
    ...jest.requireActual('../../../src/helper/layer'),
    getRaster: jest.fn(() => ({}))
}));

const mouseEvent = (downPoint, point) => ({
    event: {button: 0},
    downPoint: new paper.Point(downPoint),
    point: new paper.Point(point),
    modifiers: {}
});

// TR-5057: React 18 delivers the selection clear from mousedown after the new
// shape exists, so the tool saw its own unselected shape as "deselected" and
// committed it mid-drag. The oval tool then threw on the null oval (616).
describe('bitmap shape tools keep the shape they are drawing', () => {
    beforeEach(() => {
        paper.setup(document.createElement('canvas'));
        jest.clearAllMocks();
    });

    test('oval tool: a selection change during a drag does not commit the oval', () => {
        const tool = new OvalTool(jest.fn(), jest.fn(), jest.fn(), jest.fn());
        tool.handleMouseDown(mouseEvent([10, 10], [10, 10]));

        tool.onSelectionChanged([]);

        expect(commitOvalToBitmap).not.toHaveBeenCalled();
        expect(() => tool.handleMouseDrag(mouseEvent([10, 10], [40, 30]))).not.toThrow();
        expect(tool.oval.isInserted()).toBe(true);
    });

    test('oval tool: a deselected oval is still committed once the drag ended', () => {
        const tool = new OvalTool(jest.fn(), jest.fn(), jest.fn(), jest.fn());
        tool.handleMouseDown(mouseEvent([10, 10], [10, 10]));
        tool.handleMouseDrag(mouseEvent([10, 10], [40, 30]));
        tool.handleMouseUp(mouseEvent([10, 10], [40, 30]));
        tool.oval.selected = false;

        tool.onSelectionChanged([]);

        expect(commitOvalToBitmap).toHaveBeenCalledTimes(1);
    });

    test('rect tool: a selection change during a drag does not commit the rectangle', () => {
        const tool = new RectTool(jest.fn(), jest.fn(), jest.fn(), jest.fn());
        tool.handleMouseDown(mouseEvent([10, 10], [10, 10]));
        tool.handleMouseDrag(mouseEvent([10, 10], [20, 20]));

        tool.onSelectionChanged([]);

        expect(commitRectToBitmap).not.toHaveBeenCalled();
    });

    // A move or resize ends in the bounding-box branch of mouseup, which used to
    // leave `active` set, so deselecting the shape afterwards never committed it.
    test.each([
        ['oval', OvalTool, 'oval', commitOvalToBitmap],
        ['rect', RectTool, 'rect', commitRectToBitmap]
    ])('%s tool: a shape moved with its bounding box is committed on deselect', (_, Tool, key, commit) => {
        const tool = new Tool(jest.fn(), jest.fn(), jest.fn(), jest.fn());
        tool.handleMouseDown(mouseEvent([10, 10], [10, 10]));
        tool.handleMouseDrag(mouseEvent([10, 10], [40, 30]));
        tool.handleMouseUp(mouseEvent([10, 10], [40, 30]));
        jest.spyOn(tool.boundingBoxTool, 'onMouseDown').mockReturnValue(true);
        jest.spyOn(tool.boundingBoxTool, 'onMouseUp').mockImplementation(() => {});
        tool.handleMouseDown(mouseEvent([20, 20], [20, 20]));
        tool.handleMouseUp(mouseEvent([20, 20], [25, 25]));
        tool[key].selected = false;

        tool.onSelectionChanged([]);

        expect(commit).toHaveBeenCalledTimes(1);
    });

    // Escape during a move or resize deselects the shape while the mouse is down.
    test.each([
        ['oval', OvalTool, 'oval', commitOvalToBitmap],
        ['rect', RectTool, 'rect', commitRectToBitmap]
    ])('%s tool: a shape deselected during a move is committed', (_, Tool, key, commit) => {
        const tool = new Tool(jest.fn(), jest.fn(), jest.fn(), jest.fn());
        tool.handleMouseDown(mouseEvent([10, 10], [10, 10]));
        tool.handleMouseDrag(mouseEvent([10, 10], [40, 30]));
        tool.handleMouseUp(mouseEvent([10, 10], [40, 30]));
        jest.spyOn(tool.boundingBoxTool, 'onMouseDown').mockReturnValue(true);
        tool.handleMouseDown(mouseEvent([20, 20], [20, 20]));
        tool[key].selected = false;

        tool.onSelectionChanged([]);

        expect(commit).toHaveBeenCalledTimes(1);
    });
});
