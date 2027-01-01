import { describe, expect, it } from 'vitest';
import { canonicalHash, href, parseRoute } from './router';

describe('routes', () => {
  it('reads the hash paths the screens use', () => {
    expect(parseRoute('')).toEqual({ name: 'home' });
    expect(parseRoute('#/recipes/new')).toEqual({ name: 'recipe', id: 'new' });
    expect(parseRoute('#/retreats/ret_1')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/edit')).toEqual({ name: 'retreat', id: 'ret_1', editing: true, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/kitchen')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: true, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/prep')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/groups/grp_1')).toEqual({ name: 'group', id: 'grp_1' });
    expect(parseRoute('#/retreats/ret_1/print/guest')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'guest' });
    expect(parseRoute('#/retreats/ret_1/print/wall')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'guest' });
    expect(parseRoute('#/retreats/ret_1/print/prep')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/calendar')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/retreats/ret_1/weeks')).toEqual({ name: 'weeks', id: 'ret_1' });
    expect(parseRoute('#/retreats/ret_1/board/rml_1')).toEqual({ name: 'popout', retreatId: 'ret_1', mealId: 'rml_1' });
    expect(parseRoute('#/retreats/ret_1/meals/rml_1')).toEqual({ name: 'meal-prep', retreatId: 'ret_1', mealId: 'rml_1' });
    expect(parseRoute('#/retreats/ret_1?popout=1')).toEqual({ name: 'retreat', id: 'ret_1', editing: false, kitchen: false, view: 'calendar' });
    expect(parseRoute('#/pantry')).toEqual({ name: 'inventory', tab: 'pantry' });
    expect(parseRoute('#/ingredients')).toEqual({ name: 'inventory', tab: 'ingredients' });
    expect(parseRoute('#/inventory?tab=pantry')).toEqual({ name: 'inventory', tab: 'pantry' });
    expect(parseRoute('#/meal-blocks')).toEqual({ name: 'templates' });
    expect(parseRoute('#/templates/tpl_1')).toEqual({ name: 'template', id: 'tpl_1' });
    expect(parseRoute('#/retreats/new')).toEqual({ name: 'retreat-new' });
  });

  it('sends old bookmarks to the new names', () => {
    expect(canonicalHash('#/templates')).toBe('#/meal-blocks');
    expect(canonicalHash('#/templates/tpl_1')).toBe('#/meal-blocks/tpl_1');
    expect(canonicalHash('#/ingredients')).toBe('#/inventory');
    expect(canonicalHash('#/pantry')).toBe('#/inventory?tab=pantry');
    expect(canonicalHash('#/retreats/ret_1/prep')).toBe('#/retreats/ret_1');
    expect(canonicalHash('#/retreats/ret_1?popout=1')).toBeNull();
  });

  it('builds a hash link', () => {
    expect(href('/retreats/ret_1')).toBe('#/retreats/ret_1');
  });
});
