# Kitchen spreadsheet schema

This is the live database in Scott's Google Sheet. One tab per table. Rows link by the `id` column, never by row number.

The app may **add a tab** or **add a column at the end** of a tab. It must not rename, reorder, or delete a column or tab that already exists. A column typed by hand is kept. Opening the app as the editor, or choosing **Create the spreadsheet tabs** in Settings, runs that check.

Blank cells mean "not set" unless a note below says otherwise. Counts are whole numbers. Dates are `YYYY-MM-DD`.

## Ingredients

One food, stored once.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `ing_`. | Text, required |
| name | Name on prep sheets | Text |
| category | Where it sits in the list | Produce, Dairy, Meat, Seafood, Bakery, Dry goods, Frozen, Beverage, Spice, Other |
| defaultUnit | Suggested unit on a new recipe line | Text, such as `lb` or `cup` |
| allergens | Comma-separated keys | gluten, dairy, egg, soy, peanut, tree-nut, fish, shellfish, sesame |
| notes | Free notes | Text |
| createdAt | When the row was first saved | ISO time |
| updatedAt | When the row was last saved | ISO time |
| altitudeRole | How an 8,300 ft flag treats this food. Does not change the scaled amount. | blank, `leavening`, `sugar`, `liquid`, `yeast`, `flour` |
| itemNumber | US Foods item number | Text |
| packSize | How much is in a pack or case | Text, such as `6` or `25 lb` |
| packUnit | Unit of the pack | Text, such as `lb`, `can`, `each` |
| casePrice | Price for one case, as typed | Text, such as `24.50` |
| vendor | Who it is bought from | blank, `US Foods`, `Local Vendor`, `Sam's Club`. A hand-typed name is kept. |
| storageLocation | Where it lives in the kitchen | `Dry-Storage`, `Fridge`, `Freezer`, `Waitress Cove`, `Cleaning Closet`, or any older text such as `Pantry`. The app does not rewrite a value it does not recognize. |
| foodRole | Portion factors and the back-to-back variety check. Blank uses 1.0. | blank, `protein`, `starch`, `veg`, `bread`, `dessert`, `drinks` |

## Recipes

One written recipe.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `rec_`. | Text, required |
| name | Recipe name | Text |
| category | Kind of dish | Breakfast, Main, Side, Salad, Bread, Dessert, Drink, Sauce, Other. Older rows may say Beverage. |
| servings | People the written recipe was tested for | Whole number, at least 1 |
| instructions | Steps. One step per line works best in Kitchen mode. | Text |
| dietaryTags | Diets this recipe already satisfies | Comma-separated: `gf`, `df`, `nut-free`, `vegetarian`, `vegan` |
| notes | Free notes | Text |
| createdAt | First save | ISO time |
| updatedAt | Last save | ISO time |
| bakedGood | Show 8,300 ft suggestions when scaling | `yes` or blank |
| panType | Pan used in the oven check | blank, `full-sheet`, `half-sheet`, `long-2`, `short-2`, `long-4`, `short-4`, `long-6` |
| pansPerBatch | How many of those pans the tested batch uses | Whole number. `0` or blank means it is not an oven dish |
| ovenTemp | Degrees Fahrenheit | Whole number. `0` or blank means not set |
| ovenFan | Fan setting for the oven check | blank, `high`, `low`, `proof` |
| cookMinutes | Written cook time | Whole number. `0` or blank means not set |
| ovenType | Where it is cooked. Griddle, combi, Alto-Shaam, and none are left out of the four-cavity check. | blank, `Blodgett`, `Montague`, `combi`, `Alto-Shaam`, `griddle/stovetop`, `none` |
| leadHours | How many hours before the meal to start this recipe. Home shows a reminder. | Whole number. `0` or blank means no reminder |
| leadNote | What that lead time is for | Text, such as `Thaw` |
| isPlanB | A backup recipe | `yes` or blank |

Pan sizes: a full sheet uses 4 rack slots, a half sheet 2, a long hotel pan 2, a short hotel pan 1. Sheet racks are the shortest, then 2", 4", and 6".

## RecipeIngredients

One ingredient line on one recipe. The amount is for **one person**.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `rli_`. | Text, required |
| recipeId | Recipe this line belongs to | Ingredients are not copied; this points at `Recipes.id` |
| ingredientId | The food | `Ingredients.id` |
| amountPerServing | Amount for one person | Number, may be a decimal |
| unit | Unit of that amount | Text, such as `tsp`, `tbsp`, `cup`, `oz`, `lb`, `each` |
| prepNote | Short prep note | Text |
| sortOrder | Order on the recipe | Whole number |
| yieldPercent | Percent of the scaled amount that is usable after peel or trim. The screen also shows the amount to buy. | Whole number from 1 to 100. Blank means 100, no loss |

## MealTemplates

A reusable meal name, such as Burger Bar.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `tpl_`. | Text, required |
| name | Template name | Text |
| description | Short description | Text |
| notes | Free notes | Text |
| createdAt | First save | ISO time |
| updatedAt | Last save | ISO time |
| drinks | Drinks that go with this meal | Text |
| dressings | Dressings and condiments | Text |
| pansAndUtensils | Pans and utensils to set out | Text |
| chaferCount | Old chafer note. The app ignores this column and leaves existing values alone. | Text or number, unused |
| prepTimeline | What to do ahead, in order | Text |

## MealTemplateItems

A live pointer from a template to a recipe. Not a copy of the recipe.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `tli_`. | Text, required |
| templateId | Template | `MealTemplates.id` |
| recipeId | Recipe | `Recipes.id` |
| role | Place in the meal | `main`, `side`, `bread`, `dessert`, `beverage`, `other` |
| sortOrder | Order in the template | Whole number |
| notes | Free notes | Text |
| dietaryTag | Who this dish is cooked for. Blank means the full headcount. | blank, `gf`, `df`, `gf-df`, `nut-free`, `vegetarian`, `vegan` |
| servedIn | Serving dish on the meal block. Added at the end. Older rows without this column still open. | Text |
| temp | Holding temperature. Suggested: `Sterno`, `Iced`, `Room`, or free text. | Text |
| utensil | Serving utensil | Text |
| utensilQty | How many of that utensil | Text |
| panSize | Pan size for chafer counting | blank, `Full`, `Half` |
| chafer | Hot, Cold, or None. Blank uses the default from Temp: Sterno is Hot, Iced is Cold, otherwise None. | blank, `Hot`, `Cold`, `None` |

## Retreats

One group visit.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `ret_`. | Text, required |
| name | Retreat name | Text |
| startDate | First day | `YYYY-MM-DD` |
| endDate | Last day | `YYYY-MM-DD` |
| season | Season, tied to the year | `Spring`, `Summer`, `Fall`, `Winter` |
| year | Four-digit year | Such as `2027` |
| guestCount | Guests | Whole number, 0 or more |
| staffCount | Staff, kept separate from guests | Whole number, 0 or more |
| gfCount | Gluten-free people, already inside the guest count | Whole number |
| dfCount | Dairy-free people, already inside the guest count | Whole number |
| nutFreeCount | Nut-free people, already inside the guest count | Whole number |
| vegetarianCount | Vegetarian people, already inside the guest count | Whole number |
| veganCount | Vegan people, already inside the guest count | Whole number |
| otherDietaryCount | Any other diet count, already inside the guest count | Whole number |
| otherDietaryLabel | Name for that other diet | Text |
| notes | Free notes | Text |
| createdAt | First save | ISO time |
| updatedAt | Last save | ISO time |
| archivedAt | When the retreat was frozen. Blank means it still follows live recipes. | ISO time or blank |
| gfDfCount | Guests who are both gluten-free and dairy-free. Already inside the guest count. Added to both the GF and DF prep counts. | Whole number |
| groupProfileId | Group this retreat belongs to | `GroupProfiles.id` or blank |
| eventType | What kind of visit this is | Text, such as `Youth camp` |
| allDayDrinks | Drinks available all day | `yes`, `no`, or blank (shown as No) |
| volunteerCount | Volunteers on site | Whole number |
| bridgeStudentCount | Bridge students | Whole number |
| summerStaffCount | Summer staff | Whole number |
| fullTimeStaffCount | Full-time staff | Whole number |
| fullTimerKidsCount | Kids of full-time staff | Whole number |
| adultCount | Adults inside the guest count. Blank means the calendar counts every guest as an adult. | Whole number |
| youthCount | Youth inside the guest count | Whole number |
| groupProfileId | Group this retreat belongs to | `GroupProfiles.id` or blank |
| breakfastTime | Usual breakfast serve time | Text, such as `8:00 AM` |
| lunchTime | Usual lunch serve time | Text, such as `12:00 PM` |
| dinnerTime | Usual dinner serve time | Text, such as `6:00 PM` |
| snackTime | Usual snack serve time | Text, such as `3:00 PM` |

Headcount for a meal is guests + staff. Dietary counts are never subtracted.

## RetreatMeals

One meal slot on one day of a retreat.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `rml_`. | Text, required |
| retreatId | Retreat | `Retreats.id` |
| date | Calendar day | `YYYY-MM-DD` |
| mealSlot | Which service | `breakfast`, `lunch`, `dinner`, `snack` |
| templateId | Template this meal was placed from | `MealTemplates.id` or blank |
| name | Name shown on the menu | Text |
| guestOverride | Guests for this meal only | Blank uses the retreat guest count. `0` means zero guests. |
| staffOverride | Staff for this meal only | Blank uses the retreat staff count. `0` means zero staff. |
| notes | Free notes | Text |
| sortOrder | Order inside the day | Whole number |
| serveTime | Serve time. Blank uses the retreat time for that slot. `HH:MM` also drives the cook clock. | Text |
| drinks | Drinks under this meal. Blank uses the template drinks. | Text |

## RetreatMealItems

One dish on one retreat meal. A side swap changes this row only.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `rmi_`. | Text, required |
| retreatMealId | Meal | `RetreatMeals.id` |
| recipeId | Live recipe, or the recipe id frozen in a snapshot | `Recipes.id` |
| role | Place in the meal | `main`, `side`, `bread`, `dessert`, `beverage`, `other` |
| sortOrder | Order on the meal | Whole number |
| sourceTemplateId | Template the dish came from | `MealTemplates.id` or blank |
| sourceTemplateItemId | Template line the dish came from | `MealTemplateItems.id` or blank |
| swappedFromRecipeId | Recipe this slot had before a swap | `Recipes.id` or blank |
| notes | Free notes. If this text contains Estimated, the dish shows an Estimated badge. | Text |
| dietaryTag | Who this dish is cooked for. Blank means the full headcount. A recipe that is only a substitute is treated as dietary-only even when this is blank. | blank, `gf`, `df`, `gf-df`, `nut-free`, `vegetarian`, `vegan` |
| isCustom | A one-off note that is not a recipe and is not scaled | `yes` or blank |
| customLabel | Words for that one-off item | Text, such as `Birthday cake` |

## RecipeSwaps

A substitute cooked **in addition to** the main recipe.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `swp_`. | Text, required |
| recipeId | Main recipe | `Recipes.id` |
| dietaryTag | Which diet gets the substitute | `gf`, `df`, `nut-free`, `vegetarian`, `vegan` |
| swapRecipeId | Substitute recipe | `Recipes.id` |
| guestLabel | Short guest-menu label, such as `GF Noodles`. Blank uses the substitute recipe name. Added at the end. Older rows without this column still open. | Text |

The retreat's matching count (for example `gfCount`) is how many people the substitute is cooked for. The main recipe is still scaled to the full headcount.

## SnapshotRecipes

Frozen recipe text, written when a retreat is archived.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `snp_`. | Text, required |
| retreatId | Archived retreat | `Retreats.id` |
| sourceRecipeId | The live recipe this copy was taken from | `Recipes.id` |
| name | Name at archive time | Text |
| category | Category at archive time | Same list as Recipes |
| servings | Tested servings at archive time | Whole number |
| instructions | Steps at archive time | Text |
| dietaryTags | Tags at archive time | Same as Recipes |
| notes | Notes at archive time | Text |
| bakedGood | Baked flag at archive time | `yes` or blank |
| panType | Pan at archive time | Same as Recipes |
| pansPerBatch | Pans at archive time | Whole number |
| ovenTemp | Temperature at archive time | Whole number |
| ovenFan | Fan at archive time | blank, `high`, `low`, `proof` |
| cookMinutes | Time at archive time | Whole number |
| ovenType | Oven at archive time | Same as Recipes |
| leadHours | Lead time at archive time | Whole number |
| leadNote | Lead note at archive time | Text |
| isPlanB | Plan B flag at archive time | `yes` or blank |

## SnapshotRecipeIngredients

Frozen ingredient lines for a snapshot recipe. Names are stored as text so a later rename does not change the archive.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `snl_`. | Text, required |
| snapshotRecipeId | Snapshot recipe | `SnapshotRecipes.id` |
| ingredientName | Name at archive time | Text |
| amountPerServing | Amount for one person at archive time | Number |
| unit | Unit at archive time | Text |
| prepNote | Prep note at archive time | Text |
| sortOrder | Order | Whole number |
| altitudeRole | Altitude role at archive time | blank, `leavening`, `sugar`, `liquid`, `yeast`, `flour` |
| foodRole | Food role at archive time | blank, `protein`, `starch` |
| yieldPercent | Usable percent at archive time | Whole number. Blank means 100 |

## SnapshotSwaps

Frozen dietary substitutes for an archived retreat.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `sns_`. | Text, required |
| retreatId | Archived retreat | `Retreats.id` |
| sourceRecipeId | Main recipe id at archive time | `Recipes.id` |
| dietaryTag | Diet | `gf`, `df`, `nut-free`, `vegetarian`, `vegan` |
| swapSourceRecipeId | Substitute recipe id at archive time | `Recipes.id` |
| guestLabel | Short guest-menu label copied at archive time. Blank on older snapshots. | Text |

The substitute's text is in `SnapshotRecipes` under the same `retreatId` and `sourceRecipeId`.

## RecipeNotes

A tweak log for one recipe. New notes are added. Old notes stay.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `note_`. | Text, required |
| recipeId | Recipe | `Recipes.id` |
| note | What changed | Text |
| createdAt | When it was written | ISO time |

## GroupProfiles

One returning group. The first four columns are the original shape. Everything after `notes` was added at the end.

A blank portion factor means 1.0. The factor applies when an ingredient's `foodRole` matches. Protein is one of those roles, so a protein factor still cooks more protein.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `grp_`. | Text, required |
| name | Group name | Text |
| proteinFactor | Protein multiplier | Number, such as `1.25`. Blank means 1.0 |
| notes | Free notes | Text |
| ageMix | Who is in the group | Kids, Youth, Adults, Seniors, Mixed, or blank |
| genderMix | The group makeup | Men's, Women's, Mixed, or blank |
| eventType | Usual kind of visit | Text |
| starchFactor | Starch multiplier | Number. Blank means 1.0 |
| vegFactor | Vegetable multiplier | Number. Blank means 1.0 |
| breadFactor | Bread multiplier | Number. Blank means 1.0 |
| dessertFactor | Dessert multiplier | Number. Blank means 1.0 |
| drinksFactor | Drinks multiplier | Number. Blank means 1.0 |
| drinkHabits | How they drink | Coffee-heavy, Juice-heavy, Coffee and juice, Light drinks, or blank |
| allDayDrinks | Default for a new retreat | `yes`, `no`, or blank |
| spiceTolerance | How hot they like food | Mild, Medium, Hot, Mixed, or blank |
| kidFriendly | Keep the menu kid-friendly | `yes`, `no`, or blank |
| favoriteMeals | Meals they ask for | Text |
| thingsToAvoid | Foods to leave off | Text |
| serviceStyle | How the meal is served | Buffet, Family style, Plated, or blank |
| breakfastTime | Default breakfast time | Text |
| lunchTime | Default lunch time | Text |
| dinnerTime | Default dinner time | Text |
| snackTime | Default snack time | Text |
| leftoverNotes | What came back after the retreat | Text |
| portionAdjustments | What to cook more or less of next time | Text |

A retreat points at a profile with `Retreats.groupProfileId`. That link is how last year's menu, headcount, and notes show up on the profile.

## MealTasks

Helper jobs for one retreat meal. Kitchen mode can check them off on that phone. The checks themselves stay in the browser.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `tsk_`. | Text, required |
| retreatMealId | Meal | `RetreatMeals.id` |
| task | What the helper does | Text |
| sortOrder | Order | Whole number |

## Pantry

What is on hand, and where it sits. Demeter can read and write this tab directly. One row is one pile.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `pan_`. | Text, required |
| ingredientId | The food | `Ingredients.id` |
| storageLocation | Where this pile sits | Text, such as `Walk-in` or `Freezer` |
| quantity | How much is there | Number |
| unit | Unit of that quantity | Text, such as `lb` or `can` |
| notes | Free notes | Text |
| updatedAt | When the row was last saved | ISO time |

## Orders

One grocery order for one retreat. The open order is the newest Draft or Submitted row. Received orders stay as history.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `ord_`. | Text, required |
| retreatId | Retreat | `Retreats.id` |
| poNumber | Purchase-order number | Text, such as `400` |
| status | Where the order stands | `Draft`, `Submitted`, `Received` |
| deliveryDate | Delivery day. Blank means not set. | `YYYY-MM-DD` or blank |
| bufferPercent | Extra percent added before rounding | Number, default `12` |
| createdAt | First save | ISO time |
| updatedAt | Last save | ISO time |
| notes | Free notes | Text |

## OrderLines

One ingredient on one order.

| Column | Meaning | Allowed values |
| --- | --- | --- |
| id | Stable id. Prefix `orl_`. | Text, required |
| orderId | Order | `Orders.id` |
| ingredientId | The food | `Ingredients.id` |
| productNumber | US Foods item number, when known | Text |
| quantity | How many to buy | Number |
| unit | Case or each for US Foods. Other sources may keep the kitchen unit. | `CS`, `EA`, or a kitchen unit |
| source | Who it is bought from | `US Foods`, `Local`, `Sam's Club`, `Needs a source` |
| note | Free notes | Text |

The master database also uses these names on Orders: `orderDate`, `vendor`, `poCategory`, `poCode`, `vendorOrderNumber`, `updatedBy`. The app reads `poCode` when `poNumber` is blank.

The master database also uses these names on OrderLines: `itemName`, `qtyNeeded`, `onHandAtOrder`, `qtyOrdered`, `packSize`, `unitPrice`, `qtyReceived`, `receivedMatch`, `notes`, `updatedAt`, `orderUnit`, `itemTable`. The app reads `qtyOrdered` as quantity, `orderUnit` as unit, and `notes` as note.

## RecipeSteps

One numbered cooking step. The prep page and recipe page show these in `stepNumber` order. `Recipes.instructions` is only the fallback when a recipe has no step rows.

| Column | Meaning |
| --- | --- |
| id | Stable id. Prefix `rst_`. |
| recipeId | Recipe this step belongs to |
| stepNumber | Order, starting at 1 |
| label | Short title |
| text | Full step |
| minutes, station, canRunParallel, dependsOnStepId, ingredientIds, updatedAt, donenessCue, targetTempF, activeMinutes, warning, altitudeNote, parallelNote | Extra cook notes. Blank is fine. |

## MealTemplatePrepSteps

One backwards prep task for a meal block. The per-meal prep clock uses these when they exist. `MealTemplates.prepTimeline` is the fallback.

## Other master tabs

`ReceivingLog`, `Backups`, `Users`, `MealUsage`, and `Supplies` are part of the master book. The app creates them if they are missing and leaves their rows alone until a later screen uses them.

New columns on older tabs are appended only: inventory fields on Ingredients, holding notes and `active` on Recipes, `defaultMealSlot` / `updatedBy` / `active` on MealTemplates, `lineType` / `portionTool` on MealTemplateItems, `status` / `updatedBy` / `active` on Retreats, `updatedAt` on RetreatMeals, `author` on RecipeNotes.

OrderReports is named for later. It is not created yet.
