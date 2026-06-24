# food-bazaar

A simple ecommerce website demo using Node.js, Express, EJS, Bootstrap, MongoDB, and SQL.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and update values.

3. Start MongoDB locally or use a hosted MongoDB URI.

4. Run the app:
   ```bash
   npm start
   ```

5. Open `http://localhost:3000` in your browser.

## Features

- User registration and login
- Session-based authentication
- Product catalog
- Add to cart and checkout demo pages

## Notes

- Sessions are stored in MongoDB.
- Users and products are stored in SQL via Sequelize.
- Customize the database connection strings in `.env`.
