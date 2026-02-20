// ==========================================
// Categories Module
// ==========================================

const Categories = {
    all: [],

    async load() {
        try {
            const data = await App.api('/categories');
            this.all = data;
            this.render(data);
        } catch (err) {
            console.error('Categories load error:', err);
        }
    },

    render(categories) {
        const grid = document.getElementById('categories-grid');
        if (categories.length === 0) {
            grid.innerHTML = '<div class="empty-state">لا توجد أقسام - أضف قسم جديد</div>';
            return;
        }

        grid.innerHTML = categories.map(c => `
            <div class="category-card">
                <div class="category-info">
                    <div class="category-icon">
                        <i class="fas fa-tag"></i>
                    </div>
                    <div>
                        <div class="category-name">${c.name}</div>
                        <div class="category-count">${c.product_count || 0} منتج</div>
                    </div>
                </div>
                <div class="category-actions">
                    <button class="btn-icon edit" onclick="Categories.showForm(${c.id})" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon delete" onclick="Categories.delete(${c.id}, '${c.name}')" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    },

    showForm(id = null) {
        const cat = id ? this.all.find(c => c.id === id) : null;
        const title = cat ? 'تعديل قسم' : 'إضافة قسم جديد';

        const body = `
            <div class="form-group">
                <label>اسم القسم *</label>
                <input type="text" id="cf-name" value="${cat ? cat.name : ''}" required>
            </div>
        `;

        const footer = `
            <button class="btn btn-primary" onclick="Categories.save(${id || 'null'})">
                <i class="fas fa-save"></i>
                <span>${cat ? 'حفظ' : 'إضافة'}</span>
            </button>
            <button class="btn btn-secondary" onclick="App.closeModal()">إلغاء</button>
        `;

        App.openModal(title, body, footer);
    },

    async save(id) {
        const name = document.getElementById('cf-name').value.trim();
        if (!name) {
            App.toast('يرجى إدخال اسم القسم', 'error');
            return;
        }

        try {
            if (id) {
                await App.api(`/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name }) });
                App.toast('تم تعديل القسم بنجاح');
            } else {
                await App.api('/categories', { method: 'POST', body: JSON.stringify({ name }) });
                App.toast('تم إضافة القسم بنجاح');
            }
            App.closeModal();
            this.load();
        } catch (err) {
            App.toast(err.message, 'error');
        }
    },

    async delete(id, name) {
        const body = `<p>هل أنت متأكد من حذف قسم "<strong>${name}</strong>"؟</p>`;
        const footer = `
            <button class="btn btn-danger" onclick="Categories.confirmDelete(${id})">
                <i class="fas fa-trash"></i> نعم، حذف
            </button>
            <button class="btn btn-secondary" onclick="App.closeModal()">إلغاء</button>
        `;
        App.openModal('حذف قسم', body, footer);
    },

    async confirmDelete(id) {
        try {
            await App.api(`/categories/${id}`, { method: 'DELETE' });
            App.toast('تم حذف القسم');
            App.closeModal();
            this.load();
        } catch (err) {
            App.toast(err.message, 'error');
        }
    }
};

// Events
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-add-category').addEventListener('click', () => Categories.showForm());
});
