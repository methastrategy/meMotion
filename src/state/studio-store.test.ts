import { describe, expect, it } from 'vitest';
import { StudioStore } from './studio-store.js';

describe('StudioStore pub/sub, undo/redo, and Shot CRUD', () => {
  it('tracks undo/redo history and dirty flag across project edits', () => {
    const store = new StudioStore(undefined, false);
    const initialTitle = store.getState().project.title;
    expect(store.getState().dirty).toBe(false);
    expect(store.getState().canUndo).toBe(false);

    store.updateProject((draft) => {
      draft.title = 'Edited Cutscene';
    });
    expect(store.getState().project.title).toBe('Edited Cutscene');
    expect(store.getState().dirty).toBe(true);
    expect(store.getState().canUndo).toBe(true);

    expect(store.undo()).toBe(true);
    expect(store.getState().project.title).toBe(initialTitle);
    expect(store.getState().canRedo).toBe(true);

    expect(store.redo()).toBe(true);
    expect(store.getState().project.title).toBe('Edited Cutscene');

    store.markSaved();
    expect(store.getState().dirty).toBe(false);
  });

  it('supports duplicate, reorder, rename, and safe delete (never removes last shot)', () => {
    const store = new StudioStore(undefined, false);
    const originalCount = store.getState().project.shots.length;
    expect(originalCount).toBe(3);

    const dupId = store.duplicateShot('shot-01');
    expect(dupId).toBe('shot-04');
    expect(store.getState().project.shots).toHaveLength(4);
    expect(store.getState().project.shots[1].id).toBe('shot-04');

    expect(store.renameShot('shot-04', 'Phone Close-Up v2')).toBe(true);
    expect(store.getState().project.shots[1].label).toBe('Phone Close-Up v2');

    expect(store.moveShot('shot-04', -1)).toBe(true);
    expect(store.getState().project.shots[0].id).toBe('shot-04');

    expect(store.deleteShot('shot-04')).toBe(true);
    expect(store.deleteShot('shot-02')).toBe(true);
    expect(store.deleteShot('shot-03')).toBe(true);
    // Must refuse deleting the final remaining shot
    expect(store.deleteShot('shot-01')).toBe(false);
    expect(store.getState().project.shots).toHaveLength(1);
  });

  it('notifies subscribers cleanly on topic changes and supports unsubscribe', () => {
    const store = new StudioStore(undefined, false);
    const topics: string[] = [];
    const off = store.subscribe((_s, topic) => topics.push(topic));
    store.patch({ mode: 'cutscene' }, 'mode');
    store.patch({ safeZoneVisible: false }, 'guides');
    off();
    store.patch({ playing: true }, 'transport');
    expect(topics).toEqual(['mode', 'guides']);
  });
});
