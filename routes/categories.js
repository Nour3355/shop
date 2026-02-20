const express = require('express');
const pool = require('../database/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all categories
router.get('/', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.*, COUNT(p.id)::int as product_count
            FROM categories c
            LEFT JOIN products p ON p.category_id = c.id
            GROUP BY c.id
            ORDER BY c.name
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Create category
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ error: 'اسم القسم مطلوب' });
        const result = await pool.query(
            'INSERT INTO categories (name) VALUES ($1) RETURNING *',
            [name]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Update category
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ error: 'اسم القسم مطلوب' });
        const result = await pool.query(
            'UPDATE categories SET name = $1 WHERE id = $2 RETURNING *',
            [name, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'القسم غير موجود' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Delete category
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query('DELETE FROM categories WHERE id = $1 RETURNING *', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'القسم غير موجود' });
        res.json({ message: 'تم حذف القسم بنجاح' });
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

module.exports = router;
