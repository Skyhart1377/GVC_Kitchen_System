import { describe, expect, it } from 'vitest';
import { parseRoute } from './router';

describe('routes', () => {
  it('reads the hash paths the screens use', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/recipes/new')).toEqual({ name: 'recipe', id: 'new' });
    expect(parseRoute('#/retreats/ret_1')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/edit')).toEqual({ name: 'retreat', id: 'ret_1', editing: true, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/kitchen')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: true, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/prep')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'prep' });
    expect(parseRoute('#/groups/grp_1')).toEqual({ name: 'group', id: 'grp_1' });
    expect(parseRoute('#/retreats/ret_1/print/guest')).toEqual({ name: 'print', id: 'ret_1', kind: 'guest' });
    expect(parseRoute('#/retreats/new')).toEqual({ name: 'retreat-new' });
  });
});
