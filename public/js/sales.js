// ==========================================
// Sales Module
// ==========================================

const Sales = {
    currentPage: 1,

    async load() {
        await this.fetchSales();
    },

    async fetchSales(page = 1) {
        try {
            this.currentPage = page;
            const dateFrom = document.getElementById('sales-date-from').value;
            const dateTo = document.getElementById('sales-date-to').value;

            let query = `?page=${page}&limit=15`;
            if (dateFrom) query += `&date_from=${dateFrom}`;
            if (dateTo) query += `&date_to=${dateTo}`;

            const data = await App.api(`/sales${query}`);
            this.render(data);
        } catch (err) {
            console.error('Sales load error:', err);
        }
    },

    render(data) {
        const tbody = document.getElementById('sales-tbody');
        const summary = document.getElementById('sales-summary');

        // Show summary
        if (data.sales.length > 0) {
            summary.style.display = 'flex';
            document.getElementById('sales-total-amount').textContent = App.formatMoney(data.totalAmount);
            document.getElementById('sales-total-count').textContent = data.total;
        } else {
            summary.style.display = 'none';
        }

        if (data.sales.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">لا توجد مبيعات</div></td></tr>`;
            document.getElementById('sales-pagination').innerHTML = '';
            return;
        }

        const paymentLabels = { cash: 'نقدي', card: 'بطاقة', transfer: 'تحويل' };
        const paymentClasses = { cash: 'badge-cash', card: 'badge-card', transfer: 'badge-transfer' };

        tbody.innerHTML = data.sales.map(s => `
            <tr>
                <td data-label="رقم الفاتورة"><strong>#${s.id}</strong></td>
                <td data-label="التاريخ">${App.formatDate(s.created_at)}</td>
                <td data-label="الكاشير">${s.cashier_name || '-'}</td>
                <td data-label="عدد الأصناف">${s.items_count}</td>
                <td data-label="الإجمالي" style="font-weight:700; color:var(--accent)">${App.formatMoney(s.total)}</td>
                <td data-label="الدفع"><span class="badge ${paymentClasses[s.payment_method]}">${paymentLabels[s.payment_method] || s.payment_method}</span></td>
                <td data-label="تفاصيل">
                    <button class="btn-icon" onclick="Sales.showDetails(${s.id})" title="تفاصيل">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        // Pagination
        this.renderPagination(data.page, data.totalPages);
    },

    renderPagination(current, total) {
        const container = document.getElementById('sales-pagination');
        if (total <= 1) { container.innerHTML = ''; return; }

        let html = '';
        html += `<button ${current <= 1 ? 'disabled' : ''} onclick="Sales.fetchSales(${current - 1})"><i class="fas fa-chevron-right"></i></button>`;

        for (let i = 1; i <= total; i++) {
            if (i === 1 || i === total || (i >= current - 2 && i <= current + 2)) {
                html += `<button class="${i === current ? 'active' : ''}" onclick="Sales.fetchSales(${i})">${i}</button>`;
            } else if (i === current - 3 || i === current + 3) {
                html += `<button disabled>...</button>`;
            }
        }

        html += `<button ${current >= total ? 'disabled' : ''} onclick="Sales.fetchSales(${current + 1})"><i class="fas fa-chevron-left"></i></button>`;
        container.innerHTML = html;
    },

    async showDetails(id) {
        try {
            const sale = await App.api(`/sales/${id}`);
            const paymentLabels = { cash: 'نقدي', card: 'بطاقة', transfer: 'تحويل' };

            const body = `
                <p style="color: var(--text-secondary); margin-bottom: 14px;">
                    <strong>التاريخ:</strong> ${App.formatDate(sale.created_at)}
                    &nbsp; | &nbsp;
                    <strong>الكاشير:</strong> ${sale.cashier_name || '-'}
                    &nbsp; | &nbsp;
                    <strong>الدفع:</strong> ${paymentLabels[sale.payment_method] || sale.payment_method}
                </p>
                ${sale.items.map(item => `
                    <div class="sale-detail-item">
                        <span class="item-name">${item.product_name}</span>
                        <span class="item-qty">${item.quantity} × ${App.formatMoney(item.unit_price)}</span>
                        <span class="item-total">${App.formatMoney(item.subtotal)}</span>
                    </div>
                `).join('')}
                ${sale.discount > 0 ? `
                    <div class="sale-detail-item">
                        <span class="item-name" style="color:var(--red)">الخصم</span>
                        <span></span>
                        <span class="item-total" style="color:var(--red)">-${App.formatMoney(sale.discount)}</span>
                    </div>
                ` : ''}
                <div class="sale-detail-total">
                    <span>الإجمالي</span>
                    <span>${App.formatMoney(sale.total)}</span>
                </div>
            `;

            App.openModal(`تفاصيل الفاتورة #${sale.id}`, body);
        } catch (err) {
            App.toast(err.message, 'error');
        }
    }
};

// Events
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-filter-sales').addEventListener('click', () => Sales.fetchSales(1));
});
