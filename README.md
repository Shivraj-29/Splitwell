# Splitwell: group expense splitter (MERN)

Friends, roommates and trip groups lose track of who owes whom. Splitwell lets a group log shared expenses, see live balances, and settle up with the fewest possible payments.

## Features
- Sign up / log in (JWT, bcrypt-hashed passwords) and **Sign in with Google** (Google Identity Services + server-verified ID tokens)
- Create groups (with client/server validation feedback) and add members by email
- Add, edit and delete expenses; split **equally** or by **exact amounts**
- Search expenses; per-person "you owe / you lent" summary
- Balances view (diverging bars) and **minimum-payment settle-up** suggestions
- Record payments ("Mark as paid") so balances update
- Validation on client and server, consistent JSON errors, group-level authorization
- **Single-server deployment**: Express serves both `/api/*` and the built React app (`client/dist`) from one URL

## Tech stack
MongoDB + Mongoose, Express 4, React 18 (Vite, React Router, Axios), Node.js, Google Identity Services + `google-auth-library`, Zod (validation), Jest + Supertest (tests).

## Architecture

Splitwell runs as a **single Node/Express server** serving both the React frontend and the REST API on one URL.

```mermaid
flowchart LR
    U["Browser (React SPA)"] -->|"GET /, /login, /groups/:id"| S["Express Server (:5000)"]
    U -->|"POST / GET / PUT / DELETE /api/*"| S
    U -.->|"Google Sign-In popup"| G["Google Identity Services"]
    S -->|"verifyIdToken"| G

    subgraph Server["server/src"]
      R["routes/ (auth, groups)"]
      M["middleware/ (JWT auth, group member check, Zod validate)"]
      C["controllers/ (auth, group, expense, balance)"]
      UT["utils/ (splitCalculator, balances, settleUp)"]
      MD["models/ (User, Group, Expense, Settlement)"]
      ST["express.static (client/dist)"]
    end

    S --> ST
    S --> R --> M --> C
    C --> UT
    C --> MD --> DB[("MongoDB")]
```

### How a request flows
1. **Page load:** The browser opens `http://localhost:5000` (or your deployed URL). Express serves the built React app from `client/dist/` and falls back to `index.html` for client-side routes like `/login` or `/groups/:id`.
2. **API call:** React sends requests to `/api/*` using Axios (`client/src/services/api.js`), automatically attaching the saved JWT (`Authorization: Bearer <token>`).
3. **Middleware:** Express checks the JWT (`auth`), verifies the user belongs to the group (`requireMember`), and validates the request body with Zod (`validate`).
4. **Logic & database:** Controllers run pure money math helpers (`splitCalculator`, `balances`, `settleUp`), read/write MongoDB via Mongoose models, and return consistent JSON responses (or `{ message, details? }` on error).
5. **Google Sign-In:** The frontend gets the public `googleClientId` from `GET /api/auth/config` (or `VITE_GOOGLE_CLIENT_ID`), receives a Google ID token from the popup, and sends it to `POST /api/auth/google`, where the server verifies it with `google-auth-library` and issues a Splitwell JWT.

### Project structure
| Path | Responsibility |
|---|---|
| `package.json` | Root build & start scripts for single-server deployment |
| `client/src/pages/` | Screens: `AuthPage`, `Dashboard`, `GroupDetail` |
| `client/src/components/` | Reusable UI: `Avatar`, `ExpenseForm`, `Modal`, `GoogleSignInButton` |
| `client/src/context/` | App state: `AuthContext` (session/JWT), `ToastContext` (notifications) |
| `client/src/services/api.js` | Axios instance with base URL `/api`, auth header, and error formatter |
| `server/src/app.js` | Express app: `/api/*` routes, `/api` 404 handler, static `client/dist` serving |
| `server/src/routes/` | Route definitions (`auth.js`, `groups.js`) |
| `server/src/middleware/` | Auth check, group membership guard, Zod validator, central error handler |
| `server/src/controllers/` | Request handlers for auth, groups, expenses, balances, and settlements |
| `server/src/models/` | Mongoose schemas: `User`, `Group`, `Expense`, `Settlement` |
| `server/src/utils/` | Pure, unit-tested money logic (`splitCalculator`, `balances`, `settleUp`) |
| `server/tests/` | Unit tests (`utils.test.js`, `googleAuth.test.js`) and API tests (`api.test.js`) |

### Key design decisions
- **Money is stored as integer paise**, never floats, so shares always add up exactly. Equal splits give leftover paise to the first participants (1000 / 3 -> 334, 333, 333).
- **Balance** = paid - own shares + settlements paid - settlements received. Balances in a group always sum to 0.
- **Settle-up** is greedy: match the biggest debtor with the biggest creditor repeatedly -> at most n-1 payments.
- Only group members can read or write a group's data; only an expense's creator can edit or delete it.
- **Google Sign-In** verifies the Google ID token and `email_verified` on the server; links unlinked accounts with the same email, rejects conflicts (`409`), and allows Google-only accounts without a password.

## Setup
Requirements: Node 18+, a MongoDB instance (local or Atlas).
```bash
git clone <this repo> && cd expense-splitter

cd server
cp .env.example .env        # set MONGO_URI, JWT_SECRET, and optional GOOGLE_CLIENT_ID
```

### Google Sign-In setup (optional)
1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** (type: **Web application**).
2. Add your app origin(s) under **Authorized JavaScript origins**:
   - `http://localhost:5000` (single-server local run)
   - `http://localhost:5173` (separate Vite dev server, if used)
   - Your deployed `https://...` URL
3. Set `GOOGLE_CLIENT_ID=<your-client-id>` in `server/.env` (the frontend reads it automatically from `GET /api/auth/config`, or you can also set `VITE_GOOGLE_CLIENT_ID` in `client/.env` for Vite dev).

## Run

### Single link / production mode (recommended)
From the repo root (`expense-splitter/`):
```bash
npm run build   # installs client (with devDeps for Vite), builds client/dist, installs server
npm start       # serves both frontend and /api on http://localhost:5000
```
Open **http://localhost:5000**. Re-run `npm run build` after changing files in `client/`.

### Development mode (two servers with hot reload)
```bash
# terminal 1
cd server && npm install && npm run dev     # http://localhost:5000

# terminal 2
cd client && npm install && npm run dev     # http://localhost:5173 (proxies /api to :5000)
```
Sign up with two accounts (use two browsers or a private window) so you can add one to the other's group.

## Deploy (single service)
Works on Render, Railway, or any Node host using the root `package.json`:
- **Root directory:** repo root (`expense-splitter`)
- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Environment variables:**
  - `MONGO_URI`
  - `JWT_SECRET`
  - `GOOGLE_CLIENT_ID` *(optional, for Google Sign-In)*
  - *(No `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`, or `CLIENT_ORIGIN` needed.)*

## Tests
```bash
cd server
npm run test:unit   # fast: split, balance and settle-up logic
npx jest tests/utils.test.js tests/googleAuth.test.js   # + mocked Google auth tests
npm test            # all tests including API integration (in-memory MongoDB, downloads a binary on first run)
```

## API
| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Health check |
| POST | /api/auth/register, /api/auth/login | Email/password auth |
| POST | /api/auth/google | Sign in / sign up with Google ID token |
| GET | /api/auth/config | Public client config (`googleClientId`) |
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
