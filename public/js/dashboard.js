// ==========================================
// Dashboard Module
// ==========================================

const Dashboard = {
    async load() {
        try {
            const data = await App.api('/dashboard/stats');
            this.render(data);
        } catch (err) {
            console.error('Dashboard load error:', err);
        }
    },

    render(data) {
        // Stats cards
        document.getElementById('stat-today-revenue').textContent = App.formatMoney(data.today.revenue);
        document.getElementById('stat-today-count').textContent = data.today.count;
        document.getElementById('stat-month-revenue').textContent = App.formatMoney(data.month.revenue);
        document.getElementById('stat-products').textContent = data.productCount;

        // Top Products
        const topList = document.getElementById('top-products-list');
        if (data.topProducts.length > 0) {
            topList.innerHTML = data.topProducts.map(p => `
                <div class="dash-list-item">
                    <span class="name">${p.product_name} ${p.category_name ? '<small style="color:var(--text-muted)">(' + p.category_name + ')</small>' : ''}</span>
                    <span class="value">${p.total_sold} مبيع</span>
                </div>
            `).join('');
        } else {
            topList.innerHTML = '<div class="empty-state small">لا توجد بيانات بعد</div>';
        }

        // Low Stock
        const lowList = document.getElementById('low-stock-list');
        if (data.lowStock.length > 0) {
            lowList.innerHTML = data.lowStock.map(p => `
                <div class="dash-list-item">
                    <span class="name">${p.name} ${p.category_name ? '<small style="color:var(--text-muted)">(' + p.category_name + ')</small>' : ''}</span>
                    <span class="stock-low">${p.stock} متبقي</span>
                </div>
            `).join('');
        } else {
            lowList.innerHTML = '<div class="empty-state small">لا توجد تنبيهات</div>';
        }

        // Recent Sales
        const recentList = document.getElementById('recent-sales-list');
        if (data.recentSales.length > 0) {
            recentList.innerHTML = data.recentSales.map(s => `
                <div class="dash-list-item">
                    <span class="name">فاتورة #${s.id} - ${s.cashier_name || ''}</span>
                    <span class="value">${App.formatMoney(s.total)}</span>
                </div>
            `).join('');
        } else {
            recentList.innerHTML = '<div class="empty-state small">لا توجد مبيعات بعد</div>';
        }
    }
};
