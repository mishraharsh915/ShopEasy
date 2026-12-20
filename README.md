# ShopEasy – E-Commerce Application

A beginner-friendly full-stack e-commerce MVP built with HTML, CSS, vanilla JavaScript, Node.js, Express and SQLite, following the supplied project scope.

## Features
- Customer registration, login and logout using bcrypt password hashing and JWT.
- Public product catalogue, search, category filter, pagination, sorting and product detail.
- Authenticated shopping cart with quantity and stock validation.
- Checkout with shipping details and Cash on Delivery (COD).
- Order history and order details.
- Admin dashboard, product create/edit/deactivate, category API management and order status management.
- SQLite transaction for order creation, stock reduction and cart clearing.

## Requirements
- Node.js 18 or later
- npm

## Run locally
1. Extract the ZIP and open the `ShopEasy` folder in VS Code.
2. Open terminal in that folder.
3. Install packages:
   ```bash
   npm install
   ```
4. Create `.env` by copying `.env.example`. Change `JWT_SECRET` and the admin password for any real deployment.
5. Start the application:
   ```bash
   npm start
   ```
6. Open `http://localhost:3000`.

The database file is automatically created at `server/data/shopeasy.db` and seeded on first start with 3 categories, 15 products and one admin account.

## Demo admin login
- Email: `admin@shopeasy.local`
- Password: `Admin@123`

Change these values in `.env` before sharing or deploying the project. Do not use demo credentials in a public deployment.

## Main folders
- `server/app.js`: Express server and REST API routes.
- `server/db.js`: SQLite connection and schema.
- `server/seed.js`: sample categories, products and admin user.
- `server/middleware/auth.js`: JWT authentication and admin authorization.
- `public/`: frontend HTML, CSS and JavaScript.

## API overview
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| GET | `/api/products` | Public |
| GET | `/api/products/:id` | Public |
| GET | `/api/categories` | Public |
| POST/PUT/DELETE | `/api/categories/:id` and `/api/categories` | Admin |
| POST/PUT/DELETE | `/api/products` and `/api/products/:id` | Admin |
| GET/POST | `/api/cart` | Customer |
| PUT/DELETE | `/api/cart/:itemId` | Customer |
| POST/GET | `/api/orders` | Customer |
| GET | `/api/orders/:id` | Owner or admin |
| GET | `/api/admin/orders` | Admin |
| PATCH | `/api/admin/orders/:id/status` | Admin |
| GET | `/api/admin/stats` | Admin |

## Test flow
1. Register a customer account.
2. Browse, search and filter products.
3. Add products to cart, update quantity and remove an item.
4. Checkout using a 10-digit phone number and 6-digit PIN code.
5. Open My Orders and view order details.
6. Log out and sign in with the demo admin.
7. Open Admin Dashboard, manage products and update order statuses.

## Notes / learning points
- Product prices are stored as whole rupees in this learning MVP. For a production application, store money in the smallest currency unit (paise) and add stronger validation.
- JWT is stored in browser localStorage for simplicity in this educational project. A production system should consider secure, HttpOnly cookies and additional security controls.
- The admin can manage categories through the REST API; a category-management screen can be added as an extension.
- Payment gateway, invoices, coupons, email/SMS and shipping integration are intentionally not included, matching the scope document.
- Understand and be prepared to explain each module. The scope document specifically expects interns to build and explain the project rather than submit unexplained copy-paste code.
