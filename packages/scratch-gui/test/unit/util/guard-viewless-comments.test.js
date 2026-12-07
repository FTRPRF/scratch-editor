import guardViewlessComments from '../../../src/lib/guard-viewless-comments.js';
import log from '../../../src/lib/log.js';

describe('guardViewlessComments', () => {
    let Comment;

    beforeEach(() => {
        jest.spyOn(log, 'warn').mockImplementation(() => {});
        Comment = class {
            canBeFocused () {
                return true;
            }
            dispose () {
                this.view.dispose();
            }
        };
        guardViewlessComments(Comment);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('a comment without a view cannot be focused', () => {
        expect(new Comment().canBeFocused()).toBe(false);
        expect(Object.assign(new Comment(), {view: {}}).canBeFocused()).toBe(true);
    });

    test('disposing a comment without a view removes it from its workspace', () => {
        const workspace = {removeTopComment: jest.fn()};
        const comment = Object.assign(new Comment(), {workspace});

        expect(() => comment.dispose()).not.toThrow();
        expect(workspace.removeTopComment).toHaveBeenCalledWith(comment);
    });

    test('a comment with a view disposes as before', () => {
        const view = {dispose: jest.fn()};
        Object.assign(new Comment(), {view}).dispose();
        expect(view.dispose).toHaveBeenCalled();
    });
});
