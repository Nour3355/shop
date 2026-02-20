// ==========================================
// Products Module
// ==========================================

const Products = {
    all: [],
    categories: [],

    async load() {
        try {
            const [products, categories] = await Promise.all([
                App.api('/products'),
                App.api('/categories')
            ]);
            this.all = products;
            this.categories = categories;
            this.render(products);
        } catch (err) {
            console.error('Products load error:', err);
        }
    },

    render(products) {
        const tbody = document.getElementById('products-tbody');
        if (products.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">لا توجد منتجات - أضف منتج جديد</div></td></tr>`;
            return;
        }

        tbody.innerHTML = products.map(p => `
            <tr>
                <td data-label="المنتج"><strong>${p.name}</strong></td>
                <td data-label="القسم">${p.category_name || '-'}</td>
                <td data-label="الباركود">${p.barcode || '-'}</td>
                <td data-label="سعر البيع">${App.formatMoney(p.price)}</td>
                <td data-label="التكلفة">${App.formatMoney(p.cost)}</td>
                <td data-label="المخزون" style="color: ${p.stock <= 5 ? 'var(--red)' : 'var(--green)'}; font-weight:700">${p.stock}</td>
                <td data-label="إجراءات">
                    <div class="actions-cell">
                        <button class="btn-icon edit" onclick="Products.showForm(${p.id})" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon delete" onclick="Products.delete(${p.id}, '${p.name}')" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    showForm(id = null) {
        const product = id ? this.all.find(p => p.id === id) : null;
        const title = product ? 'تعديل منتج' : 'إضافة منتج جديد';

        const catOptions = this.categories.map(c =>
            `<option value="${c.id}" ${product && product.category_id == c.id ? 'selected' : ''}>${c.name}</option>`
        ).join('');

        const body = `
            <div class="form-group">
                <label>اسم المنتج *</label>
                <input type="text" id="pf-name" value="${product ? product.name : ''}" required>
            </div>
            <div class="form-group">
                <label>القسم</label>
                <select id="pf-category">
                    <option value="">بدون قسم</option>
                    ${catOptions}
                </select>
            </div>
            <div class="form-group">
                <label>الباركود (اختياري)</label>
                <input type="text" id="pf-barcode" value="${product ? product.barcode || '' : ''}">
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>سعر البيع *</label>
                    <input type="number" id="pf-price" step="0.01" min="0" value="${product ? product.price : ''}">
                </div>
                <div class="form-group">
                    <label>التكلفة</label>
                    <input type="number" id="pf-cost" step="0.01" min="0" value="${product ? product.cost : '0'}">
                </div>
            </div>
            <div class="form-group">
                <label>الكمية في المخزون</label>
                <input type="number" id="pf-stock" min="0" value="${product ? product.stock : '0'}">
            </div>
        `;

        const footer = `
            <button class="btn btn-primary" onclick="Products.save(${id || 'null'})">
                <i class="fas fa-save"></i>
                <span>${product ? 'حفظ التعديلات' : 'إضافة المنتج'}</span>
            </button>
            <button class="btn btn-secondary" onclick="App.closeModal()">إلغاء</button>
        `;

        App.openModal(title, body, footer);
    },

    async save(id) {
        const data = {
            name: document.getElementById('pf-name').value.trim(),
            category_id: document.getElementById('pf-category').value || null,
            barcode: document.getElementById('pf-barcode').value.trim() || null,
            price: parseFloat(document.getElementById('pf-price').value) || 0,
            cost: parseFloat(document.getElementById('pf-cost').value) || 0,
            stock: parseInt(document.getElementById('pf-stock').value) || 0
        };

        if (!data.name || !data.price) {
            App.toast('يرجى إدخال اسم المنتج والسعر', 'error');
            return;
        }

        try {
            if (id) {
                await App.api(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });
                App.toast('تم تعديل المنتج بنجاح');
            } else {
                await App.api('/products', { method: 'POST', body: JSON.stringify(data) });
                App.toast('تم إضافة المنتج بنجاح');
            }
            App.closeModal();
            this.load();
        } catch (err) {
            App.toast(err.message, 'error');
        }
    },

    async delete(id, name) {
        const body = `<p>هل أنت متأكد من حذف "<strong>${name}</strong>"؟</p>`;
        const footer = `
            <button class="btn btn-danger" onclick="Products.confirmDelete(${id})">
                <i class="fas fa-trash"></i> نعم، حذف
            </button>
            <button class="btn btn-secondary" onclick="App.closeModal()">إلغاء</button>
        `;
        App.openModal('حذف منتج', body, footer);
    },

    async confirmDelete(id) {
        try {
            await App.api(`/products/${id}`, { method: 'DELETE' });
            App.toast('تم حذف المنتج');
            App.closeModal();
            this.load();
        } catch (err) {
            App.toast(err.message, 'error');
        }
    }
};

// Events
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-add-product').addEventListener('click', () => Products.showForm());

    document.getElementById('products-search').addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        const filtered = Products.all.filter(p =>
            p.name.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.includes(q))
        );
        Products.render(filtered);
    });
});
