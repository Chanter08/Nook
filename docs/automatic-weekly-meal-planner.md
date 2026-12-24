# Automatic weekly meal planner

Meals → Meal plan → Auto-plan a week. Choose any seven-day window starting today through 84 days ahead; the initial suggestion starts tomorrow, with dinner only selected. Choose breakfast, lunch, dinner or snack, exclude dates, and optionally set maximum total cooking time, calories per serving, minimum protein per serving and missing/unverified ingredient limits. Known duty days use the existing calendar markers and a configurable time limit (default 30 minutes). Calendar data covers approximately 30 days; dates beyond that may not have duty information. Optional nutrition and time filters exclude recipes lacking usable metadata.

The draft uses saved, active recipes and the existing MealSuggestionService recipe retrieval and pantry evaluator. It reserves stock for already planned uncooked meals through the end of the draft, then simulates allocations across the seven days in chronological meal order. No real inventory is deducted. It favours expiring stock, available ingredients and less recently cooked recipes, avoids repeated recipe IDs by default, and uses a small seeded variation on regeneration. This is a greedy heuristic, not a globally optimal meal or nutrition plan. When no recipe meets the filters, the slot remains unfilled. Missing ingredient lists are names, not purchase quantities; a deselected draft meal can free stock for other days, so the preview is conservative. The planner uses saved recipe serving sizes and recorded nutrition values. It does not import online recipes, calculate a daily diet, or add ingredients to shopping automatically.

Review the draft and uncheck unwanted meals, or regenerate. Saving is atomic, verifies the active recipe and correct meal type, and refuses the entire request if another user filled a selected slot. Existing meal slots, including two dinners, are never overwritten. Actual inventory is updated only by the existing cooking flow. The calendar navigates forward/back through seven-day windows without changing the upcoming meal card's current-day basis.

## Checks
- Generate with only one portion of chicken and confirm two meals cannot both claim it.
- Create a manual dinner before drafting; ensure the planner leaves it untouched.
- Check duty date, skip date, nutrition and missing-ingredient constraints.
- Generate again; review the variety and deselect unwanted items.
- Save and confirm that the selected dates are visible and the pantry remains unchanged.
- Have a second device fill a selected slot before save; confirm no partial additions.
- Run weekly planner and existing suggestion/recurrence regression tests and EF snapshot validation. No database migration is needed.


## Iterative draft regeneration

Tick meals to keep them in their original date and slot; untick unwanted suggestions and choose Regenerate remaining. Existing saved meals and all kept draft meals reserve pantry stock before replacements are evaluated. Their selected serving counts and stable saved/online identities are preserved. Coverage is recalculated from current stock; no pantry deduction occurs.

Each successful partial regeneration remembers rejected recipe names across the whole draft. The normalised names are excluded from replacement candidates even if repeats are allowed. New suggestions are checked by default. If no eligible alternative exists, the slot remains unfilled rather than resurfacing a rejected recipe. Regenerate all clears the exclusions and draft selections (the previous draft receives only the existing soft variety penalty). Saved calendar entries remain untouched. Rejections are session-local and reset when a fresh draft is generated under changed settings, on save, or on page reload. A kept recipe that becomes unavailable, or a concurrent saved meal occupying a kept slot, returns a conflict and leaves the current draft unchanged. No database migration is needed.
