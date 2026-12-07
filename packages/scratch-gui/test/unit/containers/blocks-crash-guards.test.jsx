import VMScratchBlocks from '../../../src/lib/blocks';
import log from '../../../src/lib/log.js';
import {Blocks} from '../../../src/containers/blocks.jsx';

jest.mock('../../../src/lib/blocks', () => jest.fn());
jest.mock('@scratch/scratch-paint', () => ({__esModule: true, default: () => null}));
jest.mock('../../../src/generated/microbit-hex-url.cjs', () => 'microbit.hex');

// TR-5057: async VM callbacks that reach a disposed or out-of-date workspace.
describe('Blocks crash guards', () => {
    let workspace;
    let scratchBlocks;
    let resolveLocale;

    const makeInstance = () => {
        workspace = {
            // A disposed workspace has no flyout any more.
            getFlyout: jest.fn(() => null),
            dispose: jest.fn()
        };
        scratchBlocks = {
            ScratchMsgs: {setLocale: jest.fn()},
            WidgetDiv: {hide: jest.fn()},
            getFocusManager: () => ({focusNode: jest.fn()}),
            glowStack: jest.fn(() => {
                throw new Error('Tried to glow block that does not exist.');
            }),
            reportValue: jest.fn(() => {
                throw new Error('Tried to report value on block that does not exist.');
            })
        };
        VMScratchBlocks.mockReturnValue(scratchBlocks);
        return {
            props: {
                locale: 'nl',
                messages: {},
                vm: {
                    setLocale: jest.fn(() => new Promise(resolve => {
                        resolveLocale = resolve;
                    })),
                    refreshWorkspace: jest.fn(),
                    clearFlyoutBlocks: jest.fn()
                }
            },
            workspace,
            ScratchBlocks: scratchBlocks,
            detachVM: jest.fn(),
            requestToolboxUpdate: jest.fn(),
            withToolboxUpdates: jest.fn()
        };
    };

    beforeEach(() => {
        jest.spyOn(log, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('a locale change that resolves after unmount leaves the workspace alone (60M)', async () => {
        const instance = makeInstance();
        Blocks.prototype.setLocale.call(instance);
        Blocks.prototype.componentWillUnmount.call(instance);

        resolveLocale();
        await Promise.resolve();
        await Promise.resolve();

        expect(workspace.getFlyout).not.toHaveBeenCalled();
        expect(instance.props.vm.refreshWorkspace).not.toHaveBeenCalled();
    });

    test('a locale change for a workspace that was replaced meanwhile is skipped', async () => {
        const instance = makeInstance();
        Blocks.prototype.setLocale.call(instance);
        // A Strict Mode remount builds a new workspace on the same instance.
        instance.workspace = {getFlyout: jest.fn(() => null)};

        resolveLocale();
        await Promise.resolve();
        await Promise.resolve();

        expect(workspace.getFlyout).not.toHaveBeenCalled();
        expect(instance.workspace.getFlyout).not.toHaveBeenCalled();
        expect(instance.props.vm.refreshWorkspace).not.toHaveBeenCalled();
    });

    test('a glow for a block the workspace does not have is skipped (60R)', () => {
        const instance = makeInstance();
        expect(() => Blocks.prototype.onScriptGlowOn.call(instance, {id: 'gone'})).not.toThrow();
        expect(() => Blocks.prototype.onScriptGlowOff.call(instance, {id: 'gone'})).not.toThrow();
        expect(log.warn).toHaveBeenCalled();
    });

    test('a visual report for a block the workspace does not have is skipped', () => {
        const instance = makeInstance();
        expect(() => Blocks.prototype.onVisualReport.call(instance, {id: 'gone', value: 1})).not.toThrow();
    });

    test('glow and report events after unmount do nothing', () => {
        const instance = makeInstance();
        Blocks.prototype.componentWillUnmount.call(instance);
        Blocks.prototype.onScriptGlowOn.call(instance, {id: 'a'});
        Blocks.prototype.onVisualReport.call(instance, {id: 'a', value: 1});
        expect(scratchBlocks.glowStack).not.toHaveBeenCalled();
        expect(scratchBlocks.reportValue).not.toHaveBeenCalled();
    });
});
