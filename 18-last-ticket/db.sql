DROP TABLE IF EXISTS orders, shows, payments, coupon_uses_before, coupon_uses_after, users_before, users_after;

CREATE TABLE shows (id int PRIMARY KEY, name text NOT NULL, tickets_left int NOT NULL);
CREATE TABLE orders (id serial PRIMARY KEY, show_id int NOT NULL, buyer text NOT NULL, ticket_no int);
CREATE TABLE payments (id serial PRIMARY KEY, buyer text NOT NULL, status text NOT NULL);

-- before: nothing stops the same coupon or name twice
CREATE TABLE coupon_uses_before (code text NOT NULL, buyer text NOT NULL);
CREATE TABLE users_before (username text NOT NULL, email text NOT NULL);

-- after: the database itself says no
CREATE TABLE coupon_uses_after (code text PRIMARY KEY, buyer text NOT NULL);
CREATE TABLE users_after (username text PRIMARY KEY, email text NOT NULL);

INSERT INTO shows VALUES (1, 'The Paper Lanterns', 1);
