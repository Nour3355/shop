const bcrypt = require('bcryptjs');
const pool = require('./database/db');

async function fixAdmin() {
    try {
        const hash = await bcrypt.hash('admin123', 10);
        await pool.query('UPDATE users SET password_hash = $1 WHERE username = $2', [hash, 'admin']);
        console.log('✅ Admin password updated successfully!');

        // Verify
        const r = await pool.query('SELECT password_hash FROM users WHERE username = $1', ['admin']);
        const valid = await bcrypt.compare('admin123', r.rows[0].password_hash);
        console.log('✅ Password verification:', valid);
        process.exit(0);
    } catch (e) {
        console.error('Error:', e.message);
        process.exit(1);
    }
}

fixAdmin();
