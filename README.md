# Pingint3 — Backend API

Node.js · Express · Sequelize ORM · MySQL

---

## Quick Start

### 1. Create the MySQL database

```sql
CREATE DATABASE pingint3 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set your MySQL credentials:

```
DB_HOST=localhost
DB_PORT=3306
DB_NAME=pingint3
DB_USER=root
DB_PASS=your_mysql_password
```

### 3. Install dependencies

```bash
npm install
```

### 4. Seed the database

```bash
npm run seed
```

This creates all tables and fills them with:
- 1 admin user (`admin@pingint3.com` / `Admin@123456`)
- 6 categories, 3 collections
- 12 products with images
- 8 reviews
- Full page content for every page (home, about, craftsmanship, faq, contact, shop)

### 5. Start the server

```bash
npm run dev      # development (nodemon auto-reload)
npm start        # production
```

API runs on **http://localhost:4000**

---

## API Reference

### Auth
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/auth/register` | Register customer |
| POST | `/api/auth/login` | Login → JWT |
| GET  | `/api/auth/me` | Get own profile (auth required) |
| PUT  | `/api/auth/me` | Update profile + avatar upload |

### Products (public)
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/products` | List all (filter: `?category=&collection=&badge=&featured=&sort=&max=&q=`) |
| GET | `/api/products/:slug` | Single product by slug |
| GET | `/api/products/:id/related` | Related products |
| GET | `/api/products/:productId/reviews` | Reviews for product |
| POST | `/api/products/:productId/reviews` | Submit review |

### Categories / Collections
| Method | URL |
|--------|-----|
| GET | `/api/categories` |
| GET | `/api/collections` |
| GET | `/api/collections/:slug` (includes products) |

### Cart (device-id header: `x-device-id`)
| Method | URL | Description |
|--------|-----|-------------|
| GET    | `/api/cart` | Get cart items |
| POST   | `/api/cart` | Add item `{ productId, variant?, quantity? }` |
| PUT    | `/api/cart/:itemId` | Update quantity `{ quantity }` |
| DELETE | `/api/cart/:itemId` | Remove item |
| DELETE | `/api/cart` | Clear cart |

### Wishlist (device-id header: `x-device-id`)
| Method | URL |
|--------|-----|
| GET    | `/api/wishlist` | Product IDs only |
| GET    | `/api/wishlist/full` | Full product objects |
| POST   | `/api/wishlist` `{ productId }` | Add |
| DELETE | `/api/wishlist/:productId` | Remove |

### Orders
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/orders` | Place order (from cart or body items) |
| GET  | `/api/orders` | My order history (auth required) |

### Newsletter / Contact / Content
| Method | URL |
|--------|-----|
| POST | `/api/newsletter` `{ email }` |
| POST | `/api/contact` `{ name, email, subject, message }` |
| GET  | `/api/content/:page` | Page texts & images |

---

## Admin API (all require: `Authorization: Bearer <admin-token>`)

### Dashboard
`GET /api/admin/dashboard` — stats + recent orders

### Products
| Method | URL | Body / Notes |
|--------|-----|-------------|
| GET    | `/api/admin/products` | `?q=&status=&page=&limit=` |
| POST   | `/api/admin/products` | `multipart/form-data` — field `images[]` for files |
| PUT    | `/api/admin/products/:id` | Same as POST |
| DELETE | `/api/admin/products/:id` | |
| DELETE | `/api/admin/products/:id/images/:imageId` | Remove single image |
| PUT    | `/api/admin/products/:id/images/:imageId` | Set primary, reorder |

### Categories / Collections
Same pattern: GET / POST / PUT / DELETE  
Image upload: field name `image` (single file)

### Orders
`GET /api/admin/orders?status=&q=`  
`PUT /api/admin/orders/:id` — `{ status, notes }`

### Reviews
`GET /api/admin/reviews?approved=`  
`PUT /api/admin/reviews/:id` — `{ approved, title, body }`  
`DELETE /api/admin/reviews/:id`

### Users
`GET /api/admin/users?role=&q=`  
`PUT /api/admin/users/:id`  
`DELETE /api/admin/users/:id`

### Newsletter / Contact
`GET /api/admin/newsletter`  
`GET /api/admin/contact`  
`PUT /api/admin/contact/:id` — `{ handled: true }`

### Page Content (texts + images for every page)
| Method | URL | Description |
|--------|-----|-------------|
| GET    | `/api/admin/content?page=home` | List all content items |
| POST   | `/api/admin/content` | Create — `{ page, section, key, value, type }` or `image` file |
| PUT    | `/api/admin/content/:id` | Update text value or upload image |
| DELETE | `/api/admin/content/:id` | Delete item |

> Public read: `GET /api/content/:page` returns `{ section: { key: { value, type } } }`

---

## Image Uploads

- Send images as `multipart/form-data`
- Field `image` = single image, `images` = multiple (up to 10)
- All images are auto-converted to **WebP** and resized to max 1200×1200
- Served statically at `http://localhost:4000/uploads/...`

---

## Database Schema

| Table | Description |
|-------|-------------|
| `users` | Admin + customer accounts |
| `categories` | Product categories (with image) |
| `collections` | Named collections (Nordlys, Hearth, Terra) |
| `products` | Products with pricing, specs, stock |
| `product_images` | Multiple images per product |
| `reviews` | Customer reviews (admin-moderated) |
| `carts` | Guest carts (device-id based) |
| `cart_items` | Items in carts |
| `wishlist_items` | Saved products (device-id) |
| `orders` | Customer orders |
| `order_items` | Line items per order |
| `newsletter_subscribers` | Email list |
| `page_contents` | All editable texts + images for every page |
| `contact_messages` | Contact form submissions |

---

## Connecting the Frontend

Replace Supabase calls in `src/lib/supabase.ts` with calls to this API.  
Set in the frontend `.env`:

```
VITE_API_URL=http://localhost:4000/api
```
