# Splitwell: group expense splitter (MERN)

Friends, roommates and trip groups lose track of who owes whom. Splitwell lets a group log shared expenses, see live balances, and settle up with the fewest possible payments.

## Features
- Sign up / log in (JWT, bcrypt-hashed passwords)
- Create groups and add members by email
- Add, edit and delete expenses; split **equally** or by **exact amounts**
- Search expenses; per-person "you owe / you lent" summary
- Balances view (diverging bars) and **minimum-payment settle-up** suggestions
- Record payments ("Mark as paid") so balances update
- Validation on client and server, consistent JSON errors, group-level authorization

## Tech stack
MongoDB + Mongoose, Express 4, React 18 (Vite, React Router, Axios), Node.js, Zod (validation), Jest + Supertest (tests).

## Architecture
```
client/ (React)  --/api, JWT-->  server/ (Express)  -->  MongoDB
  pages/ components/ context/       routes -> middleware (auth, group membership, zod validate)
  services/api.js                   -> controllers -> models
                                    utils/: splitCalculator, balances, settleUp (pure, unit-tested)
```
Key design decisions
- **Money is stored as integer paise**, never floats, so shares always add up exactly. Equal splits give leftover paise to the first participants (1000 / 3 -> 334, 333, 333).
- **Balance** = paid - own shares + settlements paid - settlements received. Balances in a group always sum to 0.
- **Settle-up** is greedy: match the biggest debtor with the biggest creditor repeatedly -> at most n-1 payments.
- Only group members can read or write a group's data; only an expense's creator can edit or delete it.

## Setup
Requirements: Node 18+, a MongoDB instance (local or Atlas).
```bash
git clone <this repo> && cd expense-splitter

cd server
cp .env.example .env        # set MONGO_URI and JWT_SECRET
npm install

cd ../client
npm install
```

## Run
```bash
# terminal 1
cd server && npm run dev     # http://localhost:5000

# terminal 2
cd client && npm run dev     # http://localhost:5173
```
Sign up with two accounts (use two browsers or a private window) so you can add one to the other's group.

## Tests
```bash
cd server
npm run test:unit   # fast: split, balance and settle-up logic
npm test            # + API integration tests (in-memory MongoDB, downloads a binary on first run)
```

## API
| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Auth |
| GET | /api/auth/me | Current user |
| POST/GET | /api/groups | Create / list my groups |
| GET | /api/groups/:groupId | Group details |
| POST | /api/groups/:groupId/members | Add member by email |
| GET/POST | /api/groups/:groupId/expenses | List (`?q=`, `?member=`) / add |
| PUT/DELETE | /api/groups/:groupId/expenses/:expenseId | Edit / delete (creator only) |
| GET | /api/groups/:groupId/balances | Balances + settle-up suggestions |
| GET/POST | /api/groups/:groupId/settlements | History / record a payment |

## Known limitations
- Single currency (INR); no multi-currency or receipts.
- Members can only be added if they already have an account; there is no member removal.
- Percentage/share-based splits are not implemented (equal and exact only).
- No refresh tokens (JWT lasts 7 days, stored in localStorage).
- No pagination on the expense list.

## AI development experience (Code0)

I tried the **Code0 (CodeZero)** VS Code extension (Copilot provider) on 3 tasks in this project:

| Task | What I asked Code0 | What it produced | What I verified myself | Outcome |
|---|---|---|---|---|
| 1. Show settlement history | In `client/src/pages/GroupDetail.jsx`, fetch `GET /api/groups/:groupId/settlements` in `load()` and render a "Past payments" list under the **Settle up** tab using `fmt()` and the date. | Could not edit the file (`55s · 27k tokens · 12 tools`). Reported that the session was pointing to a different repo (a Python chatbot repo) without `client/src/pages/GroupDetail.jsx`. | Confirmed `client/src/pages/GroupDetail.jsx` is open and present in the VS Code Explorer on the left. | Blocked by wrong repository context |
| 2. Add member filter on Expenses | Add a member dropdown next to the search input in `client/src/pages/GroupDetail.jsx` passing `?member=` to `GET /api/groups/:groupId/expenses` (already supported by `server/src/controllers/expenseController.js`). | Searched `C:\Users\User` (`rg Expenses\|expense\|search` returned no result) and ran `git status` / `git diff` against the home directory; still running when captured. | Verified `expenseController.js` already supports `?member=`, and confirmed `git status` in this folder walks up to a `.git` directory in `C:\Users\User`. | Blocked by wrong checkout root |
| 3. Expand edge-case unit tests | Review `server/src/utils/splitCalculator.js` and `server/src/utils/settleUp.js`, add edge-case tests to `server/tests/utils.test.js`, and run `npm --prefix server run test:unit`. | Could not proceed (`30s · 4.7k tokens · 2 tools`). Checked `Get-Location` / `git rev-parse`, resolved the checkout root to `C:\Users\User`, found no `server/` or `package.json`, and asked to open the checkout containing `server`. | Confirmed this project did not have its own `.git` folder, so Git and Code0 resolved the parent repo at `C:\Users\User` instead of `expense-splitter`. | Blocked — needs `git init` in this project folder |

### What needed fixing
All three Code0 runs failed before modifying any files because Code0 resolved the active repository from an ancestor `.git` directory at `C:\Users\User` (and in task 1, an earlier session repo context) instead of the `expense-splitter` workspace folder. To make Code0 work properly on this project, initialize a Git repo directly inside `expense-splitter` (`git init`) and start a fresh Code0 session after reopening the folder (and verify `C:\Users\User\.git` isn't unintentionally tracking the home directory).

### Screenshots

**1. Settlement history task — wrong repo context in Code0**
![Code0 task 1: wrong repository context](docs/screenshots/code0-1-settlement-history.jpg)

**2. Member filter task — Code0 searching `C:\Users\User` instead of the project**
![Code0 task 2: searching wrong checkout root](docs/screenshots/code0-2-member-filter.png)

**3. Edge-case unit tests task — checkout resolved to `C:\Users\User`**
![Code0 task 3: missing package.json and server directory at C:\Users\User](docs/screenshots/code0-3-edge-case-tests.png)
