const express = require('express');
const pool = require('../database/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authMiddleware, async (req, res) => {
    try {
        // Today's stats
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const todaySales = await pool.query(
            `SELECT COUNT(*)::int as count, COALESCE(SUM(total), 0) as revenue
             FROM sales WHERE created_at >= $1`,
            [todayStart]
        );

        // This month stats
        const monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);

        const monthSales = await pool.query(
            `SELECT COUNT(*)::int as count, COALESCE(SUM(total), 0) as revenue
             FROM sales WHERE created_at >= $1`,
            [monthStart]
        );

        // Total products
        const productCount = await pool.query('SELECT COUNT(*)::int as count FROM products');

        // Low stock products
        const lowStock = await pool.query(
            `SELECT p.id, p.name, p.stock, c.name as category_name
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             WHERE p.stock <= 5 ORDER BY p.stock ASC LIMIT 10`
        );

        // Top selling products (this month)
        const topProducts = await pool.query(`
            SELECT si.product_name, SUM(si.quantity)::int as total_sold, SUM(si.subtotal) as total_revenue,
                   (SELECT c.name FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.name = si.product_name LIMIT 1) as category_name
            FROM sale_items si
            JOIN sales s ON s.id = si.sale_id
            WHERE s.created_at >= $1
            GROUP BY si.product_name
            ORDER BY total_sold DESC
            LIMIT 5
        `, [monthStart]);

        // Last 7 days revenue
        const weeklyRevenue = await pool.query(`
            SELECT DATE(created_at) as date, COALESCE(SUM(total), 0) as revenue, COUNT(*)::int as count
            FROM sales
            WHERE created_at >= NOW() - INTERVAL '7 days'
            GROUP BY DATE(created_at)
            ORDER BY date
        `);

        // Recent sales
        const recentSales = await pool.query(`
            SELECT s.id, s.total, s.created_at, u.full_name as cashier_name
            FROM sales s
            LEFT JOIN users u ON u.id = s.user_id
            ORDER BY s.created_at DESC
            LIMIT 5
        `);

        res.json({
            today: todaySales.rows[0],
            month: monthSales.rows[0],
            productCount: productCount.rows[0].count,
            lowStock: lowStock.rows,
            topProducts: topProducts.rows,
            weeklyRevenue: weeklyRevenue.rows,
            recentSales: recentSales.rows
        });
    } catch (err) {
        console.error('Dashboard error:', err);
        res.status(500).json({ error: 'خطأ في الخادم' });
    }
});

module.exports = router;
