CREATE TABLE IF NOT EXISTS waste_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    food_name VARCHAR(100) NOT NULL CHECK (btrim(food_name) <> ''),
    category VARCHAR(50) NOT NULL CHECK (btrim(category) <> ''),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    estimated_value_cents INTEGER NOT NULL CHECK (estimated_value_cents >= 0),
    reason VARCHAR(200) NOT NULL CHECK (btrim(reason) <> ''),
    discarded_on DATE NOT NULL
);
