const express = require('express');
const pool = require('../database/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Create sale
router.post('/', authMiddleware, async (req, res) => {
    const client = await pool.connect();
    try {
        const { items, discount, payment_method } = req.body;
        if (!items || items.length === 0) {
            return res.status(400).json({ error: 'يجب إضافة منتجات للفاتورة' });
        }

        await client.query('BEGIN');

        // Calculate total
        let total = 0;
        const processedItems = [];

        for (const item of items) {
            const product = await client.query('SELECT * FROM products WHERE id = $1', [item.product_id]);
            if (product.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(400).json({ error: `المنتج رقم ${item.product_id} غير موجود` });
            }

            const p = product.rows[0];
            if (p.stock < item.quantity) {
                await client.query('ROLLBACK');
                return res.status(400).json({ error: `الكمية المطلوبة من "${p.name}" غير متوفرة (المتاح: ${p.stock})` });
            }

            const subtotal = parseFloat(p.price) * item.quantity;
            total += subtotal;

            processedItems.push({
                product_id: p.id,
                product_name: p.name,
                quantity: item.quantity,
                unit_price: p.price,
                subtotal
            });

            // Update stock
            await client.query(
                'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
                [item.quantity, p.id]
            );
        }

        const finalTotal = total - (discount || 0);

        // Create sale
        const saleResult = await client.query(
            'INSERT INTO sales (user_id, total, discount, payment_method) VALUES ($1, $2, $3, $4) RETURNING *',
            [req.user.id, finalTotal, discount || 0, payment_method || 'cash']
        );
        const sale = saleResult.rows[0];

        // Create sale items
        for (const item of processedItems) {
            await client.query(
                `INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit_price, subtotal)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [sale.id, item.product_id, item.product_name, item.quantity, item.unit_price, item.subtotal]
            );
        }

        await client.query('COMMIT');

        // Return sale with items
        sale.items = processedItems;
        res.status(201).json(sale);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Sale error:', err);
        res.status(500).json({ error: 'خطأ في الخادم' });
    } finally {
        client.release();
    }
});

// Get sales list
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { page = 1, limit = 20, date_from, date_to } = req.query;
        const offset = (page - 1) * limit;
        let query = `
            SELECT s.*, u.full_name as cashier_name,
                   (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.id)::int as items_count
            FROM sales s
            LEFT JOIN users u ON u.id = s.user_id
            WHERE 1=1
        `;
        const params = [];
        let paramIndex = 1;

        if (date_from) {
            query += ` AND s.created_at >= $${paramIndex}`;
            params.push(date_from);
            paramIndex++;
        }
        if (date_to) {
            query += ` AND s.created_at <= $${paramIndex}`;
            params.push(date_to + ' 23:59:59');
            paramIndex++;
        }

        // Get total count and total amount
        let countQuery = `
            SELECT COUNT(*) as count, COALESCE(SUM(s.total), 0) as total_amount FROM sales s
            LEFT JOIN users u ON u.id = s.user_id
            WHERE 1=1
        `;
        if (date_from) countQuery += ` AND s.created_at >= $${params.indexOf(date_from) + 1}`;
        if (date_to) countQuery += ` AND s.created_at <= $${params.indexOf(date_to + ' 23:59:59') + 1}`;
        const countResult = await pool.query(countQuery, params);
        const totalCount = parseInt(countResult.rows[0].count);
        const totalAmount = parseFloat(countResult.rows[0].total_amount);

        query += ` ORDER BY s.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, params);
        res.json({
            sales: result.rows,
            total: totalCount,
            totalAmount: totalAmount,
            page: parseInt(page),
            totalPages: Math.ceil(totalCount / limit)
        });
    } catch (err) {
        console.error('Sales list error:', err);
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

// Get sale details
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const sale = await pool.query(`
            SELECT s.*, u.full_name as cashier_name
            FROM sales s
            LEFT JOIN users u ON u.id = s.user_id
            WHERE s.id = $1
        `, [req.params.id]);

        if (sale.rows.length === 0) return res.status(404).json({ error: 'الفاتورة غير موجودة' });

        const items = await pool.query('SELECT * FROM sale_items WHERE sale_id = $1', [req.params.id]);

        res.json({ ...sale.rows[0], items: items.rows });
    } catch (err) {
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

module.exports = router;
