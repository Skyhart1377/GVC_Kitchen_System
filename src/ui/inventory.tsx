/**
 * Inventory is one page with two jobs: the ingredient catalog, and what is on hand.
 * Old Ingredients and Pantry links land here. The ingredient editor still has its own page.
 */

import { href } from './router';
import { IngredientList } from './ingredients';
import { PantryScreen } from './pantry';
import { Page, PageHead } from './widgets';

export function InventoryScreen({ tab }: { tab: 'ingredients' | 'pantry' }) {
  return (
    <Page>
      <PageHead title="Inventory" lede="Foods the recipes use, and what is on hand in the kitchen." />
      <div className="view-nav inventory-tabs" role="tablist" aria-label="Inventory sections">
        <a className={tab === 'ingredients' ? 'btn small primary' : 'btn small'} href={href('/inventory')} role="tab" aria-selected={tab === 'ingredients'}>
          Ingredients
        </a>
        <a className={tab === 'pantry' ? 'btn small primary' : 'btn small'} href={href('/inventory?tab=pantry')} role="tab" aria-selected={tab === 'pantry'}>
          Pantry
        </a>
      </div>
      {tab === 'pantry' ? <PantryScreen embedded /> : <IngredientList embedded />}
    </Page>
  );
}
