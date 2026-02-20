const express = require('express');
const pool = require('../database/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all products (with search & filter)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { search, category_id, low_stock } = req.query;
        let query = `
            SELECT p.*, c.name as category_name
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE 1=1
        `;
        const params = [];
        let paramIndex = 1;

        if (search) {
            query += ` AND (p.name ILIKE $${paramIndex} OR p.barcode ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }
        if (category_id) {
            query += ` AND p.category_id = $${paramIndex}`;
            params.push(category_id);
            paramIndex++;
        }
        if (low_stock === 'true') {
            query += ` AND p.stock <= 5`;
        }

        query += ' ORDER BY p.name';
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error('Products error:', err);
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Lookup by barcode (must be before /:id)
router.get('/barcode/:barcode', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM products WHERE barcode = $1', [req.params.barcode]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'المنتج غير موجود' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Get single product
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.*, c.name as category_name
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.id = $1
        `, [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'المنتج غير موجود' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Create product
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, category_id, barcode, price, cost, stock } = req.body;
        if (!name || price === undefined) {
            return res.status(400).json({ error: 'اسم المنتج والسعر مطلوبين' });
        }
        const result = await pool.query(
            `INSERT INTO products (name, category_id, barcode, price, cost, stock)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [name, category_id || null, barcode || null, price, cost || 0, stock || 0]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'الباركود مستخدم بالفعل' });
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Update product
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { name, category_id, barcode, price, cost, stock } = req.body;
        const result = await pool.query(
            `UPDATE products SET name = $1, category_id = $2, barcode = $3, price = $4, cost = $5, stock = $6, updated_at = NOW()
             WHERE id = $7 RETURNING *`,
            [name, category_id || null, barcode || null, price, cost || 0, stock || 0, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'المنتج غير موجود' });
        res.json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') return res.status(400).json({ error: 'الباركود مستخدم بالفعل' });
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Delete product
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING *', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'المنتج غير موجود' });
        res.json({ message: 'تم حذف المنتج بنجاح' });
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});



module.exports = router;
