# Harvest Hub — Farm-to-Customer Agricultural Marketplace

A clean, full-stack agricultural marketplace connecting farmers directly with buyers. Rebuilt from the ground up with straightforward, readable JavaScript aligned with **Front End Engineering-II (`25CSE0203`)**.

---

## Project Structure

```text
harvesthub-rebuilt/
├── database/
│   ├── schema.sql          # MySQL tables: users, categories, products, orders
│   └── seed.sql            # Sample categories, users, 8 crops, and 3 orders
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
    │   ├── components/     # Navbar, ProduceCard, CartDrawer, Modal, ProtectedRoute, Toast
    │   ├── pages/          # Login, Signup, BuyerDashboard, ProductDetail, BuyerOrders, FarmerDashboard, NotFound
    │   ├── utils/          # formatters.js & formatters.test.js
    │   └── __tests__/      # React Testing Library + Jest example (Marketplace.test.jsx)
```

---

## Quick Setup Guide

### 1. Database (MySQL)
Run the schema and seed scripts in MySQL Workbench or the MySQL CLI:
```sql
SOURCE database/schema.sql;
SOURCE database/seed.sql;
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
| **CLO03** | React + Vite, JSX, props, state, lists, conditional rendering, hooks (`useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`), React Router v6 (dynamic `/product/:id`, protected routes, 404) | `App.jsx`, `BuyerDashboard.jsx`, `ProductDetail.jsx`, `ProtectedRoute.jsx`, `NotFound.jsx` |
| **CLO04** | Context API, loading skeletons, error/empty states, form validation, reusable UI (Modal, Tabs, Cart Drawer, Toast), debounced search, filter, sort, pagination | `AuthContext.jsx`, `CartContext.jsx`, `Modal.jsx`, `CartDrawer.jsx`, `FarmerDashboard.jsx`, `BuyerDashboard.jsx` |
| **CLO05** | Full REST API CRUD (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) with MySQL transactions and stock updates | `backend/server.js`, `frontend/src/api.js`, `FarmerDashboard.jsx` |
| **CLO06** | Unit & UI testing (`node:test` + React Testing Library), environment variables (`.env`), production build (`npm run build`) | `backend/tests/api.test.js`, `src/utils/formatters.test.js`, `src/__tests__/Marketplace.test.jsx`, `.env.example` |
