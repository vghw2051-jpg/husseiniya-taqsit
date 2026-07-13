// js/app.js
// منطق التطبيق الرئيسي (لوحة التحكم / الزبائن / المنتجات / البيع)

(function () {
  if (!Api.isLoggedIn()) {
    location.href = 'index.html';
    return;
  }

  // ------------------------------------------------------------------
  // الحالة العامة
  // ------------------------------------------------------------------
  const state = {
    view: 'dashboard',
    customers: [],
    products: [],
    currentCustomerId: null,
    searchTerm: '',
  };

  const el = (id) => document.getElementById(id);

  // ------------------------------------------------------------------
  // أدوات مساعدة عامة
  // ------------------------------------------------------------------
  function fmtMoney(n) {
    const num = Number(n) || 0;
    return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function fmtDate(d) {
    if (!d) return '—';
    return d;
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function toast(message, type = 'success') {
    const wrap = el('toastWrap');
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = message;
    wrap.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function openModal(id) { el(id).classList.add('show'); }
  function closeModal(id) { el(id).classList.remove('show'); }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.classList.remove('show'); });
  });

  let confirmCallback = null;
  function openConfirm(title, message, onYes) {
    el('confirmTitle').textContent = title;
    el('confirmMessage').textContent = message;
    confirmCallback = onYes;
    openModal('modalConfirm');
  }
  el('btnConfirmYes').addEventListener('click', async () => {
    if (confirmCallback) {
      try { await confirmCallback(); } catch (err) { toast(err.message, 'error'); }
    }
    closeModal('modalConfirm');
  });

  // ------------------------------------------------------------------
  // التنقل بين الصفحات
  // ------------------------------------------------------------------
  const pageTitles = {
    dashboard: 'لوحة التحكم',
    customers: 'الزبائن',
    'customer-detail': 'صفحة الزبون',
    products: 'المنتجات',
  };

  function showView(name) {
    state.view = name;
    document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
    el('view-' + name).classList.add('active');
    el('pageTitle').textContent = pageTitles[name] || '';

    document.querySelectorAll('.nav-item[data-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === name);
    });

    el('sidebar').classList.remove('open');

    if (name === 'dashboard') loadDashboard();
    if (name === 'customers') loadCustomers();
    if (name === 'products') loadProducts();
  }

  document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.view));
  });
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.goto));
  });

  el('menuToggle').addEventListener('click', () => el('sidebar').classList.toggle('open'));

  el('btnLogout').addEventListener('click', async () => {
    try { await Api.post('/api/auth/logout'); } catch (e) { /* تجاهل */ }
    Api.clearSession();
    location.href = 'index.html';
  });

  el('currentUserName').textContent = Api.getUsername() || 'المدير';

  // ------------------------------------------------------------------
  // لوحة التحكم
  // ------------------------------------------------------------------
  const statTemplates = [
    { key: 'customers_count', label: 'عدد الزبائن', color: '#0b2545', icon: 'M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z' },
    { key: 'products_count', label: 'عدد المنتجات', color: '#b7791f', icon: 'M20.5 7.3 12 12l-8.5-4.7M12 22V12m8.5-5.3-8.5 4.7-8.5-4.7L12 2l8.5 4.7Z' },
    { key: 'total_amount', label: 'مجموع المبالغ', color: '#1b3f6e', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
    { key: 'total_paid', label: 'مجموع المدفوع', color: '#1e8e5a', icon: 'M20 6 9 17l-5-5' },
    { key: 'total_remaining', label: 'مجموع المتبقي', color: '#c0392b', icon: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z' },
  ];

  async function loadDashboard() {
    try {
      const [stats, customers] = await Promise.all([
        Api.get('/api/dashboard'),
        Api.get('/api/customers'),
      ]);
      state.customers = customers;

      el('statsGrid').innerHTML = statTemplates.map((t) => `
        <div class="stat-card" style="--stat-tint:${t.color}1a; --stat-color:${t.color}">
          <div class="stat-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${t.icon}"/></svg>
          </div>
          <div class="stat-value">${fmtMoney(stats[t.key])}</div>
          <div class="stat-label">${t.label}</div>
        </div>
      `).join('');

      const recent = customers.slice(0, 6);
      const tbody = document.querySelector('#recentCustomersTable tbody');
      if (recent.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><p>لا يوجد زبائن بعد</p></div></td></tr>`;
      } else {
        tbody.innerHTML = recent.map((c) => `
          <tr style="cursor:pointer" data-open-customer="${c.id}">
            <td class="cell-strong">${escapeHtml(c.customer_no)}</td>
            <td>${escapeHtml(c.name)}</td>
            <td>${escapeHtml(c.phone)}</td>
            <td>${escapeHtml(c.product_name)}</td>
            <td>${fmtMoney(c.total_amount)}</td>
            <td><span class="badge badge-success">${fmtMoney(c.paid_amount)}</span></td>
            <td><span class="badge badge-danger">${fmtMoney(c.remaining_amount)}</span></td>
          </tr>
        `).join('');
        tbody.querySelectorAll('[data-open-customer]').forEach((tr) => {
          tr.addEventListener('click', () => openCustomerDetail(tr.dataset.openCustomer));
        });
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ------------------------------------------------------------------
  // الزبائن
  // ------------------------------------------------------------------
  async function loadCustomers(term) {
    try {
      const url = term ? `/api/customers/search?q=${encodeURIComponent(term)}` : '/api/customers';
      const customers = await Api.get(url);
      state.customers = customers;
      renderCustomersTable(customers);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderCustomersTable(customers) {
    const tbody = document.querySelector('#customersTable tbody');
    if (customers.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10"><div class="empty-state">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/></svg>
        <p>لا يوجد زبائن مطابقون</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = customers.map((c) => `
      <tr>
        <td class="cell-strong">${escapeHtml(c.customer_no)}</td>
        <td>${escapeHtml(c.name)}</td>
        <td>${escapeHtml(c.phone)}</td>
        <td class="cell-muted">${escapeHtml(c.address)}</td>
        <td>${escapeHtml(c.product_name)}</td>
        <td>${fmtMoney(c.total_amount)}</td>
        <td><span class="badge badge-success">${fmtMoney(c.paid_amount)}</span></td>
        <td><span class="badge badge-danger">${fmtMoney(c.remaining_amount)}</span></td>
        <td class="cell-muted">${fmtDate(c.last_payment_date)}</td>
        <td>
          <div class="row-actions">
            <button class="icon-btn" title="عرض صفحة الزبون" data-view-customer="${c.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button class="icon-btn" title="تعديل" data-edit-customer="${c.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg>
            </button>
            <button class="icon-btn danger" title="حذف" data-del-customer="${c.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-view-customer]').forEach((b) =>
      b.addEventListener('click', () => openCustomerDetail(b.dataset.viewCustomer)));
    tbody.querySelectorAll('[data-edit-customer]').forEach((b) =>
      b.addEventListener('click', () => openEditCustomer(b.dataset.editCustomer)));
    tbody.querySelectorAll('[data-del-customer]').forEach((b) =>
      b.addEventListener('click', () => confirmDeleteCustomer(b.dataset.delCustomer)));
  }

  function confirmDeleteCustomer(id) {
    const c = state.customers.find((x) => String(x.id) === String(id));
    openConfirm(
      'حذف الزبون',
      `سيتم حذف الزبون "${c ? c.name : ''}" وجميع دفعاته نهائياً. هل تريد المتابعة؟`,
      async () => {
        await Api.del(`/api/customers/${id}`);
        toast('تم حذف الزبون بنجاح');
        if (state.view === 'customers') loadCustomers(state.searchTerm);
        else loadDashboard();
      }
    );
  }

  el('btnExportExcel').addEventListener('click', () => {
    if (state.customers.length === 0) return toast('لا يوجد بيانات للتصدير', 'error');
    ExportUtil.toExcel(state.customers);
  });
  el('btnExportPdf').addEventListener('click', () => {
    if (state.customers.length === 0) return toast('لا يوجد بيانات للتصدير', 'error');
    ExportUtil.toPdf(state.customers);
  });

  // ------------------------------------------------------------------
  // صفحة الزبون
  // ------------------------------------------------------------------
  async function openCustomerDetail(id) {
    try {
      const c = await Api.get(`/api/customers/${id}`);
      state.currentCustomerId = c.id;

      showView('customer-detail');

      el('cdName').textContent = c.name;
      el('cdNo').textContent = 'رقم الزبون: ' + c.customer_no;
      el('cdPhone').textContent = '📞 ' + (c.phone || '—');
      el('cdAddress').textContent = '📍 ' + (c.address || '—');
      el('cdProduct').textContent = c.product_name || '—';
      el('cdTotal').textContent = fmtMoney(c.total_amount);
      el('cdPaid').textContent = fmtMoney(c.paid_amount);
      el('cdRemaining').textContent = fmtMoney(c.remaining_amount);

      const pct = c.total_amount > 0 ? Math.min(100, (c.paid_amount / c.total_amount) * 100) : 0;
      el('cdProgress').style.width = pct + '%';

      const tbody = document.querySelector('#paymentsTable tbody');
      if (!c.payments || c.payments.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><p>لا توجد دفعات مسجلة بعد</p></div></td></tr>`;
      } else {
        tbody.innerHTML = c.payments.map((p, i) => `
          <tr>
            <td class="cell-muted">${i + 1}</td>
            <td>${fmtDate(p.payment_date)}</td>
            <td class="cell-strong">${fmtMoney(p.amount)}</td>
            <td>
              <button class="icon-btn danger" title="حذف الدفعة" data-del-payment="${p.id}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </td>
          </tr>
        `).join('');
        tbody.querySelectorAll('[data-del-payment]').forEach((b) => {
          b.addEventListener('click', () => confirmDeletePayment(b.dataset.delPayment));
        });
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function confirmDeletePayment(paymentId) {
    openConfirm('حذف الدفعة', 'سيتم حذف هذه الدفعة وتحديث المبلغ المتبقي. هل تريد المتابعة؟', async () => {
      await Api.del(`/api/customers/${state.currentCustomerId}/payments/${paymentId}`);
      toast('تم حذف الدفعة');
      openCustomerDetail(state.currentCustomerId);
    });
  }

  el('btnPrintCustomer').addEventListener('click', () => window.print());

  // ---- إضافة دفعة ----
  el('btnAddPayment').addEventListener('click', () => {
    el('paymentDate').value = todayStr();
    el('paymentAmount').value = '';
    openModal('modalPayment');
  });

  el('formPayment').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await Api.post(`/api/customers/${state.currentCustomerId}/payments`, {
        amount: parseFloat(el('paymentAmount').value),
        payment_date: el('paymentDate').value,
      });
      toast('تمت إضافة الدفعة بنجاح');
      closeModal('modalPayment');
      openCustomerDetail(state.currentCustomerId);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ---- تعديل بيانات الزبون ----
  function openEditCustomer(id) {
    fillEditCustomerForm(id);
  }

  async function fillEditCustomerForm(id) {
    try {
      const c = await Api.get(`/api/customers/${id}`);
      el('editCustomerId').value = c.id;
      el('editName').value = c.name;
      el('editPhone').value = c.phone;
      el('editAddress').value = c.address;
      el('editProductName').value = c.product_name;
      el('editTotalAmount').value = c.total_amount;
      openModal('modalEditCustomer');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  el('btnEditCustomer').addEventListener('click', () => fillEditCustomerForm(state.currentCustomerId));

  el('formEditCustomer').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = el('editCustomerId').value;
    try {
      await Api.put(`/api/customers/${id}`, {
        name: el('editName').value.trim(),
        phone: el('editPhone').value.trim(),
        address: el('editAddress').value.trim(),
        product_name: el('editProductName').value.trim(),
        total_amount: parseFloat(el('editTotalAmount').value) || 0,
      });
      toast('تم حفظ التعديلات بنجاح');
      closeModal('modalEditCustomer');
      if (state.view === 'customer-detail') openCustomerDetail(id);
      if (state.view === 'customers') loadCustomers(state.searchTerm);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ------------------------------------------------------------------
  // المنتجات
  // ------------------------------------------------------------------
  async function loadProducts() {
    try {
      const products = await Api.get('/api/products');
      state.products = products;
      renderProductsTable(products);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderProductsTable(products) {
    const tbody = document.querySelector('#productsTable tbody');
    if (products.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><p>لا توجد منتجات مضافة بعد</p></div></td></tr>`;
      return;
    }
    tbody.innerHTML = products.map((p) => `
      <tr>
        <td class="cell-strong">${escapeHtml(p.name)}</td>
        <td>${fmtMoney(p.price)}</td>
        <td>${p.quantity <= 0
          ? '<span class="badge badge-danger">نفدت الكمية</span>'
          : `<span class="badge badge-navy">${p.quantity}</span>`}</td>
        <td>
          <div class="row-actions">
            <button class="icon-btn" title="تعديل" data-edit-product="${p.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z"/></svg>
            </button>
            <button class="icon-btn danger" title="حذف" data-del-product="${p.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-product]').forEach((b) =>
      b.addEventListener('click', () => openEditProduct(b.dataset.editProduct)));
    tbody.querySelectorAll('[data-del-product]').forEach((b) =>
      b.addEventListener('click', () => confirmDeleteProduct(b.dataset.delProduct)));
  }

  function confirmDeleteProduct(id) {
    const p = state.products.find((x) => String(x.id) === String(id));
    openConfirm('حذف المنتج', `سيتم حذف المنتج "${p ? p.name : ''}" نهائياً. هل تريد المتابعة؟`, async () => {
      await Api.del(`/api/products/${id}`);
      toast('تم حذف المنتج بنجاح');
      loadProducts();
    });
  }

  el('btnAddProduct').addEventListener('click', () => {
    el('modalProductTitle').textContent = 'إضافة منتج';
    el('productId').value = '';
    el('productName').value = '';
    el('productPrice').value = '';
    el('productQuantity').value = '';
    openModal('modalProduct');
  });

  function openEditProduct(id) {
    const p = state.products.find((x) => String(x.id) === String(id));
    if (!p) return;
    el('modalProductTitle').textContent = 'تعديل منتج';
    el('productId').value = p.id;
    el('productName').value = p.name;
    el('productPrice').value = p.price;
    el('productQuantity').value = p.quantity;
    openModal('modalProduct');
  }

  el('formProduct').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = el('productId').value;
    const payload = {
      name: el('productName').value.trim(),
      price: parseFloat(el('productPrice').value) || 0,
      quantity: parseInt(el('productQuantity').value, 10) || 0,
    };
    try {
      if (id) {
        await Api.put(`/api/products/${id}`, payload);
        toast('تم تعديل المنتج بنجاح');
      } else {
        await Api.post('/api/products', payload);
        toast('تمت إضافة المنتج بنجاح');
      }
      closeModal('modalProduct');
      loadProducts();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ------------------------------------------------------------------
  // بيع منتج
  // ------------------------------------------------------------------
  async function openSellModal() {
    try {
      const products = await Api.get('/api/products');
      state.products = products;
      const select = el('sellProduct');
      const available = products.filter((p) => p.quantity > 0);
      select.innerHTML = '<option value="">— اختر منتجاً —</option>' +
        available.map((p) => `<option value="${p.id}" data-price="${p.price}">${escapeHtml(p.name)} (متوفر: ${p.quantity})</option>`).join('');

      if (available.length === 0) {
        select.innerHTML = '<option value="">لا توجد منتجات متوفرة بالمخزون</option>';
      }

      el('formSell').reset();
      el('sellOriginalPrice').textContent = '0';
      el('sellFirstDate').value = todayStr();
      el('sellPaidNow').value = 0;
      openModal('modalSell');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  el('btnSellFromMenu').addEventListener('click', openSellModal);
  el('btnSellFromCustomers').addEventListener('click', openSellModal);
  el('btnSellFromProducts').addEventListener('click', openSellModal);

  el('sellProduct').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    const price = opt ? (opt.dataset.price || 0) : 0;
    el('sellOriginalPrice').textContent = fmtMoney(price);
    if (!el('sellTotalAmount').value) el('sellTotalAmount').value = price;
  });

  el('formSell').addEventListener('submit', async (e) => {
    e.preventDefault();
    const productSelect = el('sellProduct');
    const opt = productSelect.selectedOptions[0];

    const payload = {
      name: el('sellName').value.trim(),
      phone: el('sellPhone').value.trim(),
      address: el('sellAddress').value.trim(),
      product_id: productSelect.value || null,
      product_name: opt ? opt.textContent.replace(/\s*\(متوفر:.*\)$/, '') : '',
      original_price: parseFloat(el('sellOriginalPrice').textContent.replace(/,/g, '')) || 0,
      total_amount: parseFloat(el('sellTotalAmount').value) || 0,
      paid_now: parseFloat(el('sellPaidNow').value) || 0,
      first_payment_date: el('sellFirstDate').value || todayStr(),
    };

    if (!payload.product_id) {
      toast('الرجاء اختيار منتج', 'error');
      return;
    }

    try {
      const customer = await Api.post('/api/customers/sell/new', payload);
      toast('تم إنشاء الزبون وتسجيل عملية البيع بنجاح');
      closeModal('modalSell');
      openCustomerDetail(customer.id);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ------------------------------------------------------------------
  // البحث
  // ------------------------------------------------------------------
  let searchDebounce = null;
  el('globalSearch').addEventListener('input', (e) => {
    const term = e.target.value.trim();
    state.searchTerm = term;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      if (state.view !== 'customers') showView('customers');
      loadCustomers(term);
    }, 300);
  });

  // ------------------------------------------------------------------
  // البدء
  // ------------------------------------------------------------------
  showView('dashboard');
})();
