CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID UNIQUE NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,

    plan_name VARCHAR(50) NOT NULL,

    amount DECIMAL(10,2) NOT NULL,

    start_date DATE NOT NULL,

    expiry_date DATE NOT NULL,

    payment_status VARCHAR(20) DEFAULT 'PENDING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);