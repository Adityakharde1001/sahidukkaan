CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    business_name VARCHAR(150) NOT NULL,

    business_type VARCHAR(30) NOT NULL,

    category_id UUID NOT NULL,

    description TEXT,

    phone VARCHAR(15) NOT NULL,

    whatsapp VARCHAR(15),

    email VARCHAR(255),

    website VARCHAR(255),

    address TEXT NOT NULL,

    city VARCHAR(100) NOT NULL,

    state VARCHAR(100) NOT NULL,

    country VARCHAR(100) DEFAULT 'India',

    pincode VARCHAR(10),

    latitude DECIMAL(10,8) NOT NULL,

    longitude DECIMAL(11,8) NOT NULL,

    opening_time TIME,

    closing_time TIME,

    is_verified BOOLEAN DEFAULT FALSE,

    is_featured BOOLEAN DEFAULT FALSE,

    average_rating DECIMAL(2,1) DEFAULT 0.0,

    review_count INT DEFAULT 0,

    status VARCHAR(20) DEFAULT 'PENDING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_business_category
        FOREIGN KEY(category_id)
        REFERENCES categories(id)
);