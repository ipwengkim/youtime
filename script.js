document.addEventListener('DOMContentLoaded', () => {
    // --- Data Management ---
    const STORAGE_KEY = 'kakeibo_data';
    
    let data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
        accounts: [],
        transactions: [],
        categories: {
            expense: ['餐飲', '交通', '購物', '娛樂', '居住', '醫療'],
            income: ['薪資', '獎金', '投資', '其他']
        },
        settings: {
            currency: '$'
        }
    };

    function saveData() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        updateUI();
    }

    // --- DOM Elements ---
    const navButtons = document.querySelectorAll('.nav-btn');
    const sections = document.querySelectorAll('.content-section');
    const modalOverlay = document.getElementById('modal-overlay');
    const accountModal = document.getElementById('account-modal');
    const transactionModal = document.getElementById('transaction-modal');
    
    // Forms
    const accountForm = document.getElementById('account-form');
    const transactionForm = document.getElementById('transaction-form');
    
    // Dashboard elements
    const monthlyIncomeEl = document.getElementById('monthly-income');
    const monthlyExpenseEl = document.getElementById('monthly-expense');
    const totalBalanceEl = document.getElementById('total-balance');
    const recentListEl = document.getElementById('recent-list');
    
    // Transaction type toggle logic
    const transTypeRadios = document.getElementsByName('trans-type');
    const toAccountGroup = document.getElementById('to-account-group');
    const categoryGroup = document.getElementById('category-group');

    // --- Navigation ---
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.target;
            navButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            sections.forEach(sec => {
                sec.classList.remove('active');
                if (sec.id === target) sec.classList.add('active');
            });
            
            if (target === 'dashboard') renderDashboard();
            if (target === 'accounts') renderAccounts();
            if (target === 'transactions') renderTransactions();
            if (target === 'settings') renderSettings();
        });
    });

    // --- Modal Logic ---
    window.closeModal = () => {
        modalOverlay.classList.add('hidden');
        accountModal.classList.add('hidden');
        transactionModal.classList.add('hidden');
        accountForm.reset();
        transactionForm.reset();
    };

    document.getElementById('openAccountModal').addEventListener('click', () => {
        document.getElementById('account-id').value = '';
        modalOverlay.classList.remove('hidden');
        accountModal.classList.remove('hidden');
    });

    document.getElementById('openTransactionModal').addEventListener('click', () => {
        document.getElementById('trans-id').value = '';
        document.getElementById('trans-date').value = new Date().toISOString().split('T')[0];
        populateDropdowns();
        modalOverlay.classList.remove('hidden');
        transactionModal.classList.remove('hidden');
    });

    // Transaction Type Change logic
    transTypeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.value === 'transfer') {
                toAccountGroup.classList.remove('hidden');
                categoryGroup.classList.add('hidden');
            } else {
                toAccountGroup.classList.add('hidden');
                categoryGroup.classList.remove('hidden');
                updateCategoryDropdown(e.target.value);
            }
        });
    });

    function populateDropdowns() {
        const accSelect = document.getElementById('trans-account');
        const toAccSelect = document.getElementById('trans-to-account');
        const catSelect = document.getElementById('trans-category');
        
        accSelect.innerHTML = data.accounts.map(acc => `<option value="${acc.id}">${acc.name}</option>`).join('');
        toAccSelect.innerHTML = accSelect.innerHTML;
        
        const currentType = Array.from(transTypeRadios).find(r => r.checked).value;
        updateCategoryDropdown(currentType);
    }

    function updateCategoryDropdown(type) {
        const catSelect = document.getElementById('trans-category');
        if (type === 'transfer') return;
        catSelect.innerHTML = data.categories[type].map(cat => `<option value="${cat}">${cat}</option>`).join('');
    }

    // --- Account CRUD ---
    accountForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('account-id').value;
        const newAcc = {
            id: id || Date.now().toString(),
            name: document.getElementById('acc-name').value,
            type: document.getElementById('acc-type').value,
            balance: parseFloat(document.getElementById('acc-balance').value)
        };

        if (id) {
            const index = data.accounts.findIndex(a => a.id === id);
            data.accounts[index] = newAcc;
        } else {
            data.accounts.push(newAcc);
        }

        saveData();
        closeModal();
        renderAccounts();
    });

    // --- Transaction CRUD ---
    transactionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('trans-id').value;
        const type = Array.from(transTypeRadios).find(r => r.checked).value;
        
        const newTrans = {
            id: id || Date.now().toString(),
            type: type,
            amount: parseFloat(document.getElementById('trans-amount').value),
            accountId: document.getElementById('trans-account').value,
            toAccountId: type === 'transfer' ? document.getElementById('trans-to-account').value : null,
            category: type === 'transfer' ? '轉帳' : document.getElementById('trans-category').value,
            date: document.getElementById('trans-date').value,
            note: document.getElementById('trans-note').value
        };

        if (id) {
            const index = data.transactions.findIndex(t => t.id === id);
            data.transactions[index] = newTrans;
        } else {
            data.transactions.push(newTrans);
        }

        saveData();
        closeModal();
        renderDashboard();
    });

    // --- Rendering Logic ---
    function updateUI() {
        // Global UI updates if needed
    }

    function renderDashboard() {
        const now = new Date();
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();

        let income = 0;
        let expense = 0;

        data.transactions.forEach(t => {
            const tDate = new Date(t.date);
            if (tDate.getMonth() === thisMonth && tDate.getFullYear() === thisYear) {
                if (t.type === 'income') income += t.amount;
                if (t.type === 'expense') expense += t.amount;
            }
        });

        const totalBalance = data.accounts.reduce((sum, acc) => {
            // Calculate current balance based on initial + transactions
            let current = acc.balance;
            data.transactions.forEach(t => {
                if (t.accountId === acc.id) {
                    if (t.type === 'expense') current -= t.amount;
                    if (t.type === 'income') current += t.amount;
                    if (t.type === 'transfer') current -= t.amount;
                }
                if (t.toAccountId === acc.id) {
                    if (t.type === 'transfer') current += t.amount;
                }
            });
            return sum + current;
        }, 0);

        monthlyIncomeEl.textContent = `${data.settings.currency}${income.toLocaleString()}`;
        monthlyExpenseEl.textContent = `${data.settings.currency}${expense.toLocaleString()}`;
        totalBalanceEl.textContent = `${data.settings.currency}${totalBalance.toLocaleString()}`;

        // Recent Transactions
        const recent = [...data.transactions].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
        recentListEl.innerHTML = recent.map(t => renderTransactionItem(t)).join('');
        
        renderChart();
    }

    function renderTransactionItem(t) {
        const acc = data.accounts.find(a => a.id === t.accountId);
        const amountClass = t.type === 'income' ? 'income' : (t.type === 'expense' ? 'expense' : '');
        const prefix = t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : '');
        
        return `
            <li class="transaction-item">
                <div class="trans-info">
                    <span class="trans-category">${t.category}</span>
                    <span class="trans-date">${t.date} ${t.note ? '· ' + t.note : ''}</span>
                </div>
                <div class="trans-amount-group">
                    <span class="trans-val ${amountClass}">${prefix}${data.settings.currency}${t.amount.toLocaleString()}</span>
                    <div class="trans-acc">${acc ? acc.name : '未知帳戶'}</div>
                </div>
            </li>
        `;
    }

    function renderAccounts() {
        const grid = document.getElementById('accounts-grid');
        grid.innerHTML = data.accounts.map(acc => {
            // Calculate current balance
            let current = acc.balance;
            data.transactions.forEach(t => {
                if (t.accountId === acc.id) {
                    if (t.type === 'expense') current -= t.amount;
                    if (t.type === 'income') current += t.amount;
                    if (t.type === 'transfer') current -= t.amount;
                }
                if (t.toAccountId === acc.id) {
                    if (t.type === 'transfer') current += t.amount;
                }
            });
            
            return `
                <div class="card account-card">
                    <div class="account-card-header">
                        <div class="acc-name">${acc.name}</div>
                        <div class="acc-actions">
                            <button class="acc-action-btn edit" onclick="editAccount('${acc.id}')" title="編輯"><i class="fas fa-edit"></i></button>
                            <button class="acc-action-btn delete" onclick="deleteAccount('${acc.id}')" title="刪除"><i class="fas fa-trash"></i></button>
                        </div>
                    </div>
                    <div class="acc-val">${data.settings.currency}${current.toLocaleString()}</div>
                    <div class="trans-date" style="margin-top:10px">${acc.type.toUpperCase()}</div>
                </div>
            `;
        }).join('');
    }

    window.editAccount = (id) => {
        const acc = data.accounts.find(a => a.id === id);
        if (!acc) return;

        document.getElementById('account-id').value = acc.id;
        document.getElementById('acc-name').value = acc.name;
        document.getElementById('acc-type').value = acc.type;
        document.getElementById('acc-balance').value = acc.balance;

        modalOverlay.classList.remove('hidden');
        accountModal.classList.remove('hidden');
    };

    window.deleteAccount = (id) => {
        if (!confirm('確定要刪除此帳戶嗎？這將會保留相關的交易紀錄，但可能導致顯示異常。')) return;
        data.accounts = data.accounts.filter(a => a.id !== id);
        saveData();
        renderAccounts();
    };

    function renderTransactions() {
        const historyList = document.getElementById('history-list');
        const sortedTrans = [...data.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
        historyList.innerHTML = sortedTrans.map(t => renderTransactionItem(t)).join('');
        
        // Update filter accounts
        const filterAcc = document.getElementById('filter-account');
        filterAcc.innerHTML = '<option value="all">所有帳戶</option>' + 
            data.accounts.map(acc => `<option value="${acc.id}">${acc.name}</option>`).join('');
    }

    function renderSettings() {
        const type = document.querySelector('.tab-btn.active').dataset.type;
        const list = document.getElementById('category-list');
        list.innerHTML = data.categories[type].map(cat => `
            <li class="category-item">
                <span>${cat}</span>
                <button class="delete-cat" onclick="deleteCategory('${type}', '${cat}')" style="background:none; border:none; color:#ccc; cursor:pointer">×</button>
            </li>
        `).join('');
    }

    window.deleteCategory = (type, cat) => {
        data.categories[type] = data.categories[type].filter(c => c !== cat);
        saveData();
        renderSettings();
    };

    document.getElementById('add-category-btn').addEventListener('click', () => {
        const name = document.getElementById('new-category-name').value.trim();
        const type = document.querySelector('.tab-btn.active').dataset.type;
        if (name && !data.categories[type].includes(name)) {
            data.categories[type].push(name);
            document.getElementById('new-category-name').value = '';
            saveData();
            renderSettings();
        }
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderSettings();
        });
    });

    document.getElementById('clearData').addEventListener('click', () => {
        if (confirm('確定要清除所有資料嗎？這項操作無法復原。')) {
            localStorage.removeItem(STORAGE_KEY);
            location.reload();
        }
    });

    // --- Chart Integration ---
    let myChart = null;
    function renderChart() {
        const ctxEl = document.getElementById('mainChart');
        if (!ctxEl) return;
        const ctx = ctxEl.getContext('2d');
        if (myChart) myChart.destroy();

        // Simple Expense by Category for this month
        const now = new Date();
        const thisMonth = now.getMonth();
        const expenseData = {};
        
        data.transactions.forEach(t => {
            const tDate = new Date(t.date);
            if (t.type === 'expense' && tDate.getMonth() === thisMonth) {
                expenseData[t.category] = (expenseData[t.category] || 0) + t.amount;
            }
        });

        const labels = Object.keys(expenseData);
        const vals = Object.values(expenseData);

        if (labels.length === 0) {
            // Placeholder if no data
            myChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['尚無資料'],
                    datasets: [{
                        data: [1],
                        backgroundColor: ['#eeeeee']
                    }]
                },
                options: { cutout: '70%', plugins: { legend: { display: false } } }
            });
            return;
        }

        myChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: vals,
                    backgroundColor: [
                        '#bc4b51', '#4a6a5a', '#f4a261', '#2a9d8f', '#e9c46a', '#264653'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { boxWidth: 10, font: { size: 11 } }
                    }
                }
            }
        });
    }

    // Initialize
    renderDashboard();
});
