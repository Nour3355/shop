// ==========================================
// Core Application Logic
// ==========================================

const App = {
    token: localStorage.getItem('token'),
    user: JSON.parse(localStorage.getItem('user') || 'null'),
    currentPage: 'dashboard',

    // API Helper
    async api(endpoint, options = {}) {
        const headers = { 'Content-Type': 'application/json' };
        if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

        try {
            const res = await fetch(`/api${endpoint}`, { ...options, headers });
            const data = await res.json();
            if (!res.ok) {
                if (res.status === 401 && !endpoint.includes('/auth/login')) {
                    this.logout();
                    throw new Error('جلسة منتهية');
                }
                throw new Error(data.error || 'حدث خطأ');
            }
            return data;
        } catch (err) {
            if (err.message !== 'جلسة منتهية') {
                console.error('API Error:', err);
            }
            throw err;
        }
    },

    // Auth
    async login(username, password) {
        const data = await this.api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        return data;
    },

    logout() {
        this.token = null;
        this.user = null;
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        this.showLogin();
    },

    // UI State
    showLogin() {
        document.getElementById('login-screen').style.display = 'flex';
        document.getElementById('app').style.display = 'none';
        document.getElementById('login-error').style.display = 'none';
    },

    showApp() {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('app').style.display = 'flex';
        document.getElementById('user-display-name').textContent = this.user.full_name;
        document.getElementById('user-display-role').textContent = this.user.role === 'admin' ? 'مدير' : 'كاشير';

        // Set current date
        const now = new Date();
        const dateStr = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        document.getElementById('current-date').textContent = dateStr;

        this.navigateTo('dashboard');
    },

    // Navigation
    navigateTo(page) {
        this.currentPage = page;

        // Update active states
        document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(el => {
            el.classList.toggle('active', el.dataset.page === page);
        });

        // Show page
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const pageEl = document.getElementById(`page-${page}`);
        if (pageEl) pageEl.classList.add('active');

        // Update title
        const titles = {
            dashboard: 'لوحة التحكم',
            pos: 'نقطة البيع',
            products: 'المنتجات',
            categories: 'الأقسام',
            sales: 'المبيعات'
        };
        document.getElementById('page-title').textContent = titles[page] || '';

        // Load page data
        switch (page) {
            case 'dashboard': Dashboard.load(); break;
            case 'pos': POS.load(); break;
            case 'products': Products.load(); break;
            case 'categories': Categories.load(); break;
            case 'sales': Sales.load(); break;
        }
    },

    // Toast notifications
    toast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: 'check-circle', error: 'exclamation-circle', info: 'info-circle' };
        toast.innerHTML = `<i class="fas fa-${icons[type] || 'info-circle'}"></i><span>${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-30px)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // Modal
    openModal(title, bodyHtml, footerHtml) {
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-body').innerHTML = bodyHtml;
        document.getElementById('modal-footer').innerHTML = footerHtml || '';
        document.getElementById('modal-overlay').style.display = 'flex';
    },

    closeModal() {
        document.getElementById('modal-overlay').style.display = 'none';
    },

    // Format currency
    formatMoney(amount) {
        return parseFloat(amount || 0).toFixed(2);
    },

    formatDate(dateStr) {
        const d = new Date(dateStr);
        return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
};

// ==========================================
// Init
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // Check auth state
    if (App.token && App.user) {
        App.showApp();
    } else {
        App.showLogin();
    }

    // Login form
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('login-btn');
        const errEl = document.getElementById('login-error');
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;

        btn.disabled = true;
        btn.innerHTML = '<span class="loading-spinner"></span>';
        errEl.style.display = 'none';

        try {
            await App.login(username, password);
            App.showApp();
        } catch (err) {
            errEl.textContent = err.message;
            errEl.style.display = 'block';
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<span>تسجيل الدخول</span><i class="fas fa-arrow-left"></i>';
        }
    });

    // Navigation clicks
    document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            App.navigateTo(el.dataset.page);
        });
    });

    // Logout
    document.getElementById('btn-logout').addEventListener('click', () => App.logout());

    // Modal close
    document.getElementById('modal-close').addEventListener('click', () => App.closeModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) App.closeModal();
    });

    // Payment method toggle
    document.querySelectorAll('.payment-option').forEach(opt => {
        opt.addEventListener('click', () => {
            document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
        });
    });
});
