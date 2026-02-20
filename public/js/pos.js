// ==========================================
// POS (Point of Sale) Module
// ==========================================

const POS = {
    products: [],
    categories: [],
    cart: [],
    selectedCategory: 'all',

    async load() {
        try {
            const [products, categories] = await Promise.all([
                App.api('/products'),
                App.api('/categories')
            ]);
            this.products = products;
            this.categories = categories;
            this.renderCategories();
            this.renderProducts();
        } catch (err) {
            console.error('POS load error:', err);
        }
    },

    renderCategories() {
        const container = document.getElementById('pos-categories');
        container.innerHTML = `<button class="cat-btn ${this.selectedCategory === 'all' ? 'active' : ''}" data-cat="all">الكل</button>`;
        container.innerHTML += this.categories.map(c =>
            `<button class="cat-btn ${this.selectedCategory == c.id ? 'active' : ''}" data-cat="${c.id}">${c.name}</button>`
        ).join('');

        container.querySelectorAll('.cat-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectedCategory = btn.dataset.cat;
                container.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.renderProducts();
            });
        });
    },

    renderProducts() {
        const grid = document.getElementById('pos-products-grid');
        const search = document.getElementById('pos-search').value.trim().toLowerCase();

        let filtered = this.products;

        if (this.selectedCategory !== 'all') {
            filtered = filtered.filter(p => p.category_id == this.selectedCategory);
        }

        if (search) {
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(search) ||
                (p.barcode && p.barcode.includes(search))
            );
        }

        if (filtered.length === 0) {
            grid.innerHTML = '<div class="empty-state">لا توجد منتجات</div>';
            return;
        }

        grid.innerHTML = filtered.map(p => `
            <div class="pos-product-card ${p.stock <= 0 ? 'out-of-stock' : ''}" onclick="POS.addToCart(${p.id})">
                <div class="pos-product-name">${p.name}</div>
                <div class="pos-product-price">${App.formatMoney(p.price)}</div>
                <div class="pos-product-stock">المخزون: ${p.stock}</div>
            </div>
        `).join('');
    },

    addToCart(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product || product.stock <= 0) return;

        const existing = this.cart.find(item => item.product_id === productId);
        if (existing) {
            if (existing.quantity >= product.stock) {
                App.toast('الكمية المطلوبة غير متوفرة', 'error');
                return;
            }
            existing.quantity++;
        } else {
            this.cart.push({
                product_id: product.id,
                name: product.name,
                price: parseFloat(product.price),
                quantity: 1,
                maxStock: product.stock
            });
        }

        this.renderCart();
    },

    removeFromCart(index) {
        this.cart.splice(index, 1);
        this.renderCart();
    },

    updateQty(index, delta) {
        const item = this.cart[index];
        const newQty = item.quantity + delta;
        if (newQty <= 0) {
            this.removeFromCart(index);
            return;
        }
        if (newQty > item.maxStock) {
            App.toast('الكمية غير متوفرة', 'error');
            return;
        }
        item.quantity = newQty;
        this.renderCart();
    },

    renderCart() {
        const container = document.getElementById('cart-items');

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="empty-state small">
                    <i class="fas fa-shopping-basket"></i>
                    <p>أضف منتجات للفاتورة</p>
                </div>
            `;
            this.updateTotals();
            return;
        }

        container.innerHTML = this.cart.map((item, i) => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">${App.formatMoney(item.price)} × ${item.quantity} = ${App.formatMoney(item.price * item.quantity)}</div>
                </div>
                <div class="cart-item-qty">
                    <button onclick="POS.updateQty(${i}, -1)"><i class="fas fa-minus"></i></button>
                    <span>${item.quantity}</span>
                    <button onclick="POS.updateQty(${i}, 1)"><i class="fas fa-plus"></i></button>
                </div>
                <button class="cart-item-remove" onclick="POS.removeFromCart(${i})">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');

        this.updateTotals();
    },

    updateTotals() {
        const subtotal = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const discount = parseFloat(document.getElementById('cart-discount').value) || 0;
        const total = Math.max(0, subtotal - discount);

        document.getElementById('cart-subtotal').textContent = App.formatMoney(subtotal);
        document.getElementById('cart-total').textContent = App.formatMoney(total);
    },

    clearCart() {
        this.cart = [];
        document.getElementById('cart-discount').value = 0;
        this.renderCart();
    },

    async checkout() {
        if (this.cart.length === 0) {
            App.toast('أضف منتجات أولاً', 'error');
            return;
        }

        const discount = parseFloat(document.getElementById('cart-discount').value) || 0;
        const paymentMethod = document.querySelector('input[name="payment"]:checked').value;

        const btn = document.getElementById('btn-checkout');
        btn.disabled = true;
        btn.innerHTML = '<span class="loading-spinner"></span>';

        try {
            const sale = await App.api('/sales', {
                method: 'POST',
                body: JSON.stringify({
                    items: this.cart.map(item => ({
                        product_id: item.product_id,
                        quantity: item.quantity
                    })),
                    discount,
                    payment_method: paymentMethod
                })
            });

            App.toast(`تم البيع بنجاح - فاتورة #${sale.id}`);
            this.clearCart();
            this.load(); // Refresh products stock
        } catch (err) {
            App.toast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check-circle"></i><span>إتمام البيع</span>';
        }
    }
};

// Events
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('pos-search').addEventListener('input', () => POS.renderProducts());
    document.getElementById('cart-clear').addEventListener('click', () => POS.clearCart());
    document.getElementById('cart-discount').addEventListener('input', () => POS.updateTotals());
    document.getElementById('btn-checkout').addEventListener('click', () => POS.checkout());
});
