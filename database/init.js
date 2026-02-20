const pool = require('./db');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

async function initDatabase() {
    try {
        console.log('🔄 Initializing database...');

        // Run schema
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await pool.query(schema);
        console.log('✅ Schema created successfully');

        // Create or fix default admin user
        const hash = await bcrypt.hash('admin123', 10);
        const adminExists = await pool.query("SELECT id FROM users WHERE username = 'admin'");
        if (adminExists.rows.length === 0) {
            await pool.query(
                "INSERT INTO users (username, password_hash, full_name, role) VALUES ($1, $2, $3, $4)",
                ['admin', hash, 'مدير النظام', 'admin']
            );
            console.log('✅ Default admin user created (admin / admin123)');
        } else {
            // Ensure password hash is valid
            await pool.query("UPDATE users SET password_hash = $1 WHERE username = 'admin'", [hash]);
            console.log('✅ Admin user verified');
        }

        // Seed categories
        const catCount = await pool.query("SELECT COUNT(*) FROM categories");
        if (parseInt(catCount.rows[0].count) === 0) {
            await pool.query(`
                INSERT INTO categories (name) VALUES
                ('أطعمة'), ('مشروبات'), ('منظفات'), ('أدوات منزلية'), ('إلكترونيات')
            `);
            console.log('✅ Default categories created');
        }

        console.log('🎉 Database initialization complete!');
    } catch (err) {
        console.error('❌ Database initialization failed:', err.message);
        throw err;
    }
}

module.exports = initDatabase;

// Run directly
if (require.main === module) {
    initDatabase().then(() => process.exit(0)).catch(() => process.exit(1));
}
