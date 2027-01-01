# ST0525 DBS CA1

The application uses Node.js, npm, and PostgreSQL. Use pgAdmin or another PostgreSQL client to set up and inspect the database.

## Set up the database

1. Create a local PostgreSQL database named `ecommerce`.
2. Connect to `ecommerce` and run [`ecommerce/CreateDbTable.sql`](ecommerce/CreateDbTable.sql). Use a new database because this script drops and recreates the application tables.
3. Run [`ecommerce/SeedData.sql`](ecommerce/SeedData.sql) in the same database to load the demo accounts, products, and orders.
4. Run [`ecommerce/functions_&_stored_procedures.sql`](ecommerce/functions_%26_stored_procedures.sql) in the same database to install the functions.
5. In pgAdmin, refresh **Schemas → public → Tables** to inspect the schema and data. The `review` and `review_comment` tables start empty.

For an existing database that already has `review`, run the `CREATE TABLE public.review_comment` statement at the end of `CreateDbTable.sql` if that table is missing. Then rerun the functions file. This keeps the existing data.

## Run the application

1. Copy `ecommerce/.env.example` to `ecommerce/.env`.
2. Set `DB_USER` and `DB_PASSWORD` to your local PostgreSQL credentials. Adjust the host and port if needed, and set `JWT_SECRET` to a random value for your local setup.
3. From the repository root, run the following commands.

   ```sh
   cd ecommerce
   npm ci
   npm start
   ```

4. Open `http://localhost:3000`. Choose **Sign in** on the HydroMax homepage and use a demo account shown on the login page.

To try checkout, add products from the catalog and open **Checkout**. Placing an order saves it with status `PACKING` and deducts the ordered quantities from stock. Checkout uses the local database and requires no payment details.

## Review API

Send `Authorization: Bearer <token>` with each request. Sign in using `POST /api/auth/login` to get a token. The token identifies the member.

| Method and path | JSON body | Result |
| --- | --- | --- |
| `POST /api/review/create` | `productId`, `rating`, `reviewText` | `201` with the new `review` |
| `GET /api/review/retrieve/all` | | `200` with the member's `reviews` |
| `PUT /api/review/update/:id` | `rating`, `reviewText` | `200` with the updated `review` |
| `DELETE /api/review/delete/:id` | | `200` with the deleted review `id` |

For a demo with the seed data, sign in as `johnsmith` and create a review with `{"productId": 1, "rating": 5, "reviewText": "Keeps my water cold."}`.

## Review design

A member can leave one review per product. Any completed order containing the product qualifies. This lets a repeat buyer update their existing review and gives each member one rating per product.

Each comment belongs to a review. Replies reference another comment in the same review. A review author can reply to other members on their review. Deleting your own comment leaves a placeholder for its replies. Removing a review deletes its whole comment thread through the review foreign key.

## Sales dashboard

Sign in with the demo admin account to open **Sales Order Summary**. Leave the dates blank to include the seeded orders. Use the filters together to narrow the orders and category results. Revenue and average order value use completed orders. Export CSV downloads the matching order rows.
