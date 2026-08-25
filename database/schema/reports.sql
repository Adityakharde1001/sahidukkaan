CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    reporter_id UUID NOT NULL REFERENCES users(id),

    business_id UUID REFERENCES businesses(id),

    review_id UUID REFERENCES reviews(id),

    reason TEXT NOT NULL,

    status VARCHAR(20) DEFAULT 'OPEN',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);