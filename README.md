# Harvest Hub — Farm-to-Customer Agricultural Marketplace

A clean, full-stack agricultural marketplace connecting farmers directly with buyers. Rebuilt from the ground up with straightforward, readable JavaScript aligned with **Front End Engineering-II (`25CSE0203`)**.

---

## Project Structure

```text
harvesthub-rebuilt/
├── database/
│   ├── schema.sql          # MySQL tables: users, categories, products, orders
│   └── sample_data.sql     # Sample categories, users, crops, and orders
├── backend/
│   ├── .env.example        # Environment variable template (PORT, DB_*)
│   ├── db.js               # MySQL connection pool (mysql2/promise)
│   ├── server.js           # Express REST API (Auth, Products CRUD, Orders, Stats)
│   └── tests/api.test.js   # Unit tests using Node's built-in test runner
└── frontend/
    ├── .env.example        # Vite API URL template (VITE_API_URL)
    ├── index.html          # Semantic HTML5 entry point + Google Fonts
    ├── src/
    │   ├── api.js          # Fetch + async/await API client
    │   ├── context/        # AuthContext & CartContext (localStorage persistence)
    │   ├── hooks/          # useDebounce, useThrottle, useInfiniteScroll
    │   ├── components/     # Navbar, ProduceCard, CartDrawer, Modal, ProtectedRoute, Toast
    │   ├── pages/          # Login, Signup, dashboards, profile, orders and product details
    │   ├── utils/          # formatters.js & formatters.test.js
    │   └── __tests__/      # React Testing Library + Jest example (Marketplace.test.jsx)
```

---

## Quick Setup Guide

### 1. Database (MySQL)
Run the schema and seed scripts in MySQL Workbench or the MySQL CLI:
```sql
SOURCE database/schema.sql;
SOURCE database/sample_data.sql;
```

### 2. Backend (`http://localhost:5000`)
```bash
cd backend
cp .env.example .env      # Update DB_PASSWORD with your MySQL password
npm install
npm test                  # Runs unit tests
npm run dev               # Starts Express server
```

### 3. Frontend (`http://localhost:5173`)
```bash
cd frontend
cp .env.example .env
npm install
npm test                  # Runs formatter unit tests
npm run dev               # Starts Vite dev server
```

> **Tip:** On the Login page, click **Demo Buyer** or **Demo Farmer** for 1-click access without typing credentials.

---

## Course Concept Mapping — Front End Engineering-II (`25CSE0203`)

| Course Outcome | Concepts Demonstrated | Where to Find It |
| :--- | :--- | :--- |
| **CLO01** | Semantic HTML5 (`<header>`, `<nav>`, `<main>`, `<article>`, `<aside>`), CSS3 Box Model, Flexbox, CSS Grid, responsive mobile menu, accessible focus outlines | `frontend/index.html`, `src/index.css`, `Navbar.jsx`, `BuyerDashboard.jsx` |
| **CLO02** | ES6+ (`const`/`let`, arrow functions, destructuring, spread), `async`/`await`, Fetch API, `localStorage`, JSON, form handling | `src/api.js`, `AuthContext.jsx`, `CartContext.jsx` |
| **CLO03** | React + Vite, JSX, props, state, lists, conditional rendering, built-in/custom hooks, React Router v6, protected routes, route-based lazy loading | `App.jsx`, `hooks/`, `BuyerDashboard.jsx`, `ProtectedRoute.jsx` |
| **CLO04** | Context API, loading skeletons, error/empty states, form validation, reusable UI, debounced search, throttled infinite scrolling, server-side filtering and pagination, role-based profiles | `AuthContext.jsx`, `hooks/`, `FarmerDashboard.jsx`, `BuyerDashboard.jsx`, `Profile.jsx` |
| **CLO05** | Full REST API CRUD (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) with MySQL transactions and stock updates | `backend/server.js`, `frontend/src/api.js`, `FarmerDashboard.jsx` |
| **CLO06** | Unit & UI testing (`node:test` + React Testing Library), environment variables (`.env`), production build (`npm run build`) | `backend/tests/api.test.js`, `src/utils/formatters.test.js`, `src/__tests__/Marketplace.test.jsx`, `.env.example` |


## Added Frontend Features

- **Custom hooks:** `useDebounce` delays marketplace searches until typing pauses; `useThrottle` limits repeated load-more calls; `useInfiniteScroll` observes the list's bottom sentinel with `IntersectionObserver`.
- **Infinite scrolling:** the marketplace requests six products at a time. Search, category, farmer, month, price, stock and sort filters are applied by the backend before each batch is returned.
- **Lazy loading:** route pages use `React.lazy` and `Suspense`, so each page's JavaScript is loaded when the route is visited. Product photos are not currently part of the database schema, so image lazy-loading is not added to a page that has no product images.
- **Farmer dashboard:** total and monthly pre-discount order value, order count, pending orders, active listings, units ordered, customer rating, status breakdown, low-stock alerts, best sellers and orders needing attention.
- **Role-based profiles:** buyers see their order count, non-cancelled spending and wishlist count. Farmers see listing, order, order-value and rating summaries. Both can update their name and contact/location details; email remains read-only.

The additions reuse the existing MySQL tables. No schema reset or new database table is required. Restart the backend after updating the code. Existing frontend and backend install/run commands remain unchanged.
