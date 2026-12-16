# supercrafter-guides
Interactive Path of Exile 2 guides and tools.


## Currency prices
The Currency and Crafting Comparators share editable prices in browser storage.
"Actualizar precios" imports the latest available hourly Exalted-denominated
PoE2Scout reference snapshot. It also updates the six exchange-rate fields with
symmetric reference ratios (not live bid/ask quotes), replaces the updated
currencies' previous alternative quotes, and retains prices missing from the
snapshot and the manual Omen. The data hour and any missing/edited prices are
displayed next to the button.

The GitHub Actions workflow `market-prices.yml` checks the source every 20 minutes
(on a best-effort schedule) and publishes only changed data to the `market-data`
branch, without rebuilding the site. PoE2Scout and poe.ninja receive hourly
exchange aggregates; this is not the live in-game order book. The separate branch
also avoids price-update commits on `main`. See the [API documentation](https://api.poe2scout.com/swagger/index.html).
