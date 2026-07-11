# Swiftbill implementation notes

## Fixed

- App startup no longer drops the `Items` table.
- Existing databases are migrated using `PRAGMA table_info` and `ALTER TABLE`.
- The missing `unit` column is added automatically with `Piece` as its default.
- Older rows with an empty unit are normalized to `Piece`.
- Update and delete now have a working inventory selector.
- The undefined `loadItems()` issue in `EditItems.tsx` is fixed.
- Item operations now return success/failure and validate update column names.
- The duplicate purchase-price field on the billing screen was removed.

## Implemented

- Cart with duplicate-item merging.
- Stock validation while adding items.
- Quantity increment, decrement, and removal controls.
- Bill line totals, total quantity, and grand total.
- Transactional checkout.
- Automatic stock deduction only after the whole sale succeeds.
- Persistent `Sales` and `SaleItems` tables.
- Unique invoice numbers.
- Invoice/receipt modal.
- Recent sales history and reopening previous invoices.
- Decimal quantities and prices.
- Search tags in create/update forms.

## Important

Use `setupDatabase()` during normal startup. `clearDatabase()` remains only as an explicit development reset and must not be called when the application opens.
