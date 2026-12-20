# Study guide: be able to explain every part

Read in this order, and try to answer each question out loud without looking.

1. `server/src/utils/splitCalculator.js` - Why integer paise? Why do leftover paise go to the first people? What happens with custom shares that don't add up?
2. `server/src/utils/balances.js` - Why must balances always sum to 0? How does a settlement change two people's balances?
3. `server/src/utils/settleUp.js` - Walk through { a: +500, b: -200, c: -300 } by hand. Why at most n-1 payments? (It is greedy: is it always the true minimum? Not always; it is a good heuristic.)
4. `server/src/middleware/auth.js` and `group.js` - What does the JWT contain? What is the difference between 401 and 403 here?
5. `server/src/middleware/validate.js` + `validators/schemas.js` - What does validation catch before the controller runs? What does the controller still need to check (membership)?
6. `server/src/controllers/expenseController.js` - Why `buildExpenseData` is shared by create and update.
7. `server/src/middleware/errorHandler.js` - Why one central handler? Which Mongo errors map to which status?
8. `client/src/context/AuthContext.jsx` + `services/api.js` - How is the session restored on reload? How is the token attached?
9. `client/src/components/ExpenseForm.jsx` - How is the custom-split total checked? Why convert rupees to paise before sending?
10. `client/src/pages/GroupDetail.jsx` - How does the debounced search work? What re-fetches after an action?

Break things on purpose: change a share so it's off by 1 paise, send a request without a token, add a non-member to an expense, and watch what the API returns.
