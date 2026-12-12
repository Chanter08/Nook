# Utility forecast dashboard

The existing readings remain the source of truth. Select one billable electricity meter and one water meter (Main preferred). The monthly graphs cover the latest 12 calendar months. Consumption between two readings is allocated proportionally by elapsed days; monthly coverage and unknown periods are explicit. Duplicate dates use the latest ID; negative meter deltas are skipped. The forecast uses the latest distinct-date interval, not a long-term average, and warns if the reading is older than 30 days. Manual usage assumptions override that rate. Billing length and account assumptions are saved on this browser, not shared across devices.

Planning defaults are 60 days, 2 registered people, single phase electricity (€65 annual fee), and €59 annual water fee; verify these against the account. Domestic (0 registered persons) and residential tariff bands are prorated using days/365. Rates checked 2026-12-12:
- https://www.rews.org.mt/consumer-information/electricity/
- https://www.rews.org.mt/consumer-information/water/
- https://www.wsc.com.mt/Information/Tariffs/

The estimate includes standard service charges and published consumption rates; it does not calculate eco-reduction, annual cumulative reconciliation, demand tariffs, solar export credits, other bill adjustments or outstanding balances. This is a comparable period forecast, not an actual next invoice balance. Verify against https://arms.com.mt/en/services/bills/bill-calculator and actual bills. No automatic financial entries or schema change. Regression tests run with Node 22 using native TS stripping.