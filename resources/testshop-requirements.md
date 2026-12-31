# TestShop: requirements

**Application:** TestShop, a small web shop with four products (static web app in [`TestShop_buggy/`](TestShop_buggy/))

This document describes how the application must behave.

## 1. In scope

The requirement texts are also in [`projects/testshop.json`](../projects/testshop.json), from which the testing agent gets them. Change both together.

### 1.1 Login

| ID | Requirement |
|---|---|
| LOG-1 | Only a registered user with the correct password can sign in. The login page lists the test accounts and their password. |
| LOG-2 | Signing in with an empty username shows "Username is required". With a username but an empty password it shows "Password is required". |
| LOG-3 | A wrong username or a wrong password shows "Username and password do not match any user in this service". |
| LOG-4 | The account locked_user is blocked. Signing in with it shows "Sorry, this user has been locked out." |
| LOG-5 | The typed password is masked. |
| LOG-6 | The products, cart and checkout pages are available only to a signed-in user. A visitor who opens their address directly, or returns to them after logging out, gets the login page. |
| LOG-7 | The login page shows no navigation menu and no cart. |
| LOG-8 | The browser tab title is "TestShop - Online Store". |

Test accounts, both with the password `demo_pass`:

| Username | Account |
|---|---|
| `demo_user` | Active |
| `locked_user` | Blocked |

A successful sign-in opens the products page.

### 1.2 Products

| ID | Requirement |
|---|---|
| PRD-1 | The products page shows four products, each with a picture, name, description, price and an "Add to cart" button: Trail Backpack $29.99, Bike Light $9.99, Cotton T-Shirt $15.99, Fleece Jacket $49.99. |
| PRD-2 | Every product picture loads and has the product name as its alternative text. |
| PRD-3 | The list can be sorted by name (A to Z, Z to A) and by price (low to high, high to low). The default is name, A to Z. |
| PRD-4 | Sorting by price compares the prices as numbers. |
| PRD-5 | "Add to cart" puts the product in the cart once, and the button of that product changes to "Remove". "Remove" takes it out again. |

Product descriptions:

| Product | Description |
|---|---|
| Trail Backpack | Roomy 25 litre backpack with a padded laptop sleeve and rain cover. |
| Bike Light | Rechargeable LED light with three modes. Fits any handlebar. |
| Cotton T-Shirt | Soft 100% cotton t-shirt with a small printed logo on the chest. |
| Fleece Jacket | Warm half-zip fleece jacket for cool evenings and autumn hikes. |

### 1.3 Cart

| ID | Requirement |
|---|---|
| CRT-1 | The cart badge shows the number of products in the cart and follows every change. It is hidden when the cart is empty. |
| CRT-2 | The cart page lists each added product with its name, description and price. An empty cart shows "Your cart is empty." |
| CRT-3 | "Remove" on the cart page removes the chosen product and no other. |
| CRT-4 | "Continue Shopping" opens the products page. "Checkout" opens the information form and is disabled when the cart is empty. |
| CRT-5 | With an empty cart, the checkout information and overview pages cannot be opened. The cart page is shown instead. |

### 1.4 Checkout

| ID | Requirement |
|---|---|
| CHK-1 | First Name, Last Name and Zip/Postal Code are required. A missing value shows "First Name is required", "Last Name is required" or "Postal Code is required", checked in this order. Spaces alone do not count as a value. |
| CHK-2 | "Continue" with a complete form opens the overview. "Cancel" on the form returns to the cart. |
| CHK-3 | The overview shows each product with its price, the payment method "Test card ending 4242", the first and last name under "Shipping to", and the delivery "Standard (free)". |
| CHK-4 | Item total is the sum of the product prices. Tax is 8% of the item total, rounded to cents. Total is item total plus tax. |
| CHK-5 | "Finish" shows "Thank you for your order!" and the cart becomes empty. "Back Home" opens the products page. |
| CHK-6 | "Cancel" on the overview returns to the products page and keeps the cart. |

### 1.5 Navigation

| ID | Requirement |
|---|---|
| NAV-1 | Every page after sign-in has a menu button, the TestShop logo and a cart icon. The logo opens the products page and the cart icon opens the cart. |
| NAV-2 | The menu offers "All Items", "Logout" and "Reset App State". "All Items" opens the products page. |
| NAV-3 | "Logout" returns to the login page and clears the cart, the sort order and the checkout data. |
| NAV-4 | "Reset App State" empties the cart and restores the default sort order. The user stays signed in. |
| NAV-5 | Reloading the page keeps the signed-in user and the cart. |

## 2. Out of scope

Real payments, user registration and password reset, account pages, stock levels, order history, e-mail confirmations, multiple currencies, search and filtering.

## 3. Technical context

- Static web app: `index.html`, `style.css` and `app.js`. All data is inside the application.
- The state is kept in the browser session storage.
- To serve it in Docker, see [Test TestShop](../docs/setup.md#test-testshop).
