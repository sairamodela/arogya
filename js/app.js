// ==================== DATA & STATE ====================

let appData = {
    goals: { calories: 2000, protein: 150, carbs: 250, fat: 65 },
    profile: { age: 30, weight: 70, height: 175, gender: 'male', activity: 1.55 },
    entries: {},
    weights: [],
    water: {},
    currentDate: new Date().toISOString().split('T')[0]
};

// ==================== INIT ====================

function init() {
    checkAuthStatus();
}

function loadData() {
    // Legacy loadData logic is now handled in checkAuthStatus & loadUserData
}

function saveData() {
    const user = getCurrentUser();
    if (user) {
        localStorage.setItem(`nutritrack_data_${user.id}`, JSON.stringify(appData));
        saveUserData(appData);
    }
}

// ==================== AUTHENTICATION UI HANDLERS ====================

let currentAuthMode = 'login'; // 'login' or 'register'

function switchAuthTab(mode) {
    currentAuthMode = mode;
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const errorDiv = document.getElementById('authError');
    
    errorDiv.style.display = 'none';
    document.getElementById('authPassword').value = ''; // Security: clear password field
    
    if (mode === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        authSubmitBtn.textContent = 'Sign In';
    } else {
        tabLogin.classList.remove('active');
        tabRegister.classList.add('active');
        authSubmitBtn.textContent = 'Create Account';
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('authEmail').value;
    const password = document.getElementById('authPassword').value;
    const errorDiv = document.getElementById('authError');
    
    errorDiv.style.display = 'none';
    
    try {
        if (currentAuthMode === 'login') {
            await signInUser(email, password);
            showToast('Logged in! 👋');
            checkAuthStatus();
        } else {
            await signUpUser(email, password);
            showToast('Account created! Please sign in. 🎉');
            switchAuthTab('login');
            // Populate email back in case switchAuthTab cleared inputs, but switchAuthTab only clears password!
            document.getElementById('authEmail').value = email;
        }
    } catch (err) {
        errorDiv.textContent = err.message;
        errorDiv.style.display = 'block';
    }
}

async function handleLogout() {
    if (confirm('Are you sure you want to log out?')) {
        await signOutUser();
        showToast('Logged out');
        checkAuthStatus();
    }
}

async function checkAuthStatus() {
    const user = getCurrentUser();
    const authPage = document.getElementById('authPage');
    const mainContent = document.getElementById('mainContent');
    const navBar = document.getElementById('navBar');
    const fabBtn = document.getElementById('fabBtn');
    
    const footerText = document.getElementById('authFooterText');
    if (supabaseClient) {
        footerText.textContent = "Connected to Supabase cloud database.";
        footerText.style.color = "var(--uber-green)";
    } else {
        footerText.textContent = "Running in Local Mock Mode. Add Supabase keys in config.js to sync to cloud database.";
        footerText.style.color = "var(--uber-gray)";
    }

    if (user) {
        authPage.classList.add('hidden');
        mainContent.classList.remove('hidden');
        navBar.classList.remove('hidden');
        
        // Show FAB if active page requires it
        const activePage = document.querySelector('.page.active');
        if (activePage && (activePage.id === 'page-dashboard' || activePage.id === 'page-diary')) {
            fabBtn.classList.remove('hidden');
        } else {
            fabBtn.classList.add('hidden');
        }
        
        document.getElementById('profileEmailDisplay').textContent = `Logged in as: ${user.email}`;

        // Load database or local mock database user specific data
        const fetchedData = await loadUserData();
        if (fetchedData) {
            appData = fetchedData;
        } else {
            appData = {
                goals: { calories: 2000, protein: 150, carbs: 250, fat: 65 },
                profile: { age: 30, weight: 70, height: 175, gender: 'male', activity: 1.55 },
                entries: {},
                weights: [],
                water: {},
                currentDate: new Date().toISOString().split('T')[0]
            };
        }
        
        // Re-populate goals
        document.getElementById('goalCalories').value = appData.goals.calories;
        document.getElementById('goalProtein').value = appData.goals.protein;
        document.getElementById('goalCarbs').value = appData.goals.carbs;
        document.getElementById('goalFat').value = appData.goals.fat;

        if (appData.profile) {
            document.getElementById('userAge').value = appData.profile.age;
            document.getElementById('userWeight').value = appData.profile.weight;
            document.getElementById('userHeight').value = appData.profile.height;
            document.getElementById('userGender').value = appData.profile.gender;
            document.getElementById('userActivity').value = appData.profile.activity;
        }

        setupDateStrip();
        updateDashboard();
        renderDiary();
        updateDateDisplay();
        document.getElementById('diaryDate').textContent = formatDate(appData.currentDate);
    } else {
        authPage.classList.remove('hidden');
        mainContent.classList.add('hidden');
        navBar.classList.add('hidden');
        fabBtn.classList.add('hidden');
        
        document.getElementById('authEmail').value = '';
        document.getElementById('authPassword').value = '';
    }
}

// ==================== NAVIGATION ====================

function switchPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    document.getElementById(`page-${page}`).classList.add('active');
    event.currentTarget.classList.add('active');

    // Show/hide FAB using .hidden class
    const fabBtn = document.getElementById('fabBtn');
    if (page === 'dashboard' || page === 'diary') {
        fabBtn.classList.remove('hidden');
    } else {
        fabBtn.classList.add('hidden');
    }

    if (page === 'progress') {
        setTimeout(initCharts, 100);
    }
}

// ==================== DATE HANDLING ====================

function setupDateStrip() {
    const strip = document.getElementById('dateStrip');
    const today = new Date();
    strip.innerHTML = '';

    for (let i = -3; i <= 3; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        const isActive = dateStr === appData.currentDate;

        const pill = document.createElement('div');
        pill.className = `date-pill ${isActive ? 'active' : ''}`;
        pill.onclick = () => selectDate(dateStr);
        pill.innerHTML = `
            <div class="day-name">${d.toLocaleDateString('en', { weekday: 'short' })}</div>
            <div class="day-num">${d.getDate()}</div>
        `;
        strip.appendChild(pill);
    }
}

function selectDate(dateStr) {
    appData.currentDate = dateStr;
    setupDateStrip();
    updateDashboard();
    renderDiary();
    document.getElementById('diaryDate').textContent = formatDate(dateStr);
}

function formatDate(dateStr) {
    const d = new Date(dateStr);
    const today = new Date().toISOString().split('T')[0];
    if (dateStr === today) return "Today's meals";
    return d.toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
}

function updateDateDisplay() {
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    document.getElementById('currentDate').textContent =
        new Date().toLocaleDateString('en-US', options);
}

// ==================== DASHBOARD ====================

function updateDashboard() {
    const entries = getCurrentEntries();
    const totals = calculateTotals(entries);
    const goals = appData.goals;

    // Calorie ring
    const circumference = 2 * Math.PI * 88;
    const percent = Math.min(totals.calories / goals.calories, 1);
    const offset = circumference - (percent * circumference);

    document.getElementById('calorieRing').style.strokeDashoffset = offset;
    document.getElementById('ringCalories').textContent = Math.round(totals.calories);
    document.getElementById('ringRemaining').textContent =
        Math.max(0, Math.round(goals.calories - totals.calories)) + ' left';
    document.getElementById('calorieSubtitle').textContent =
        `${Math.round(totals.calories)} / ${goals.calories} kcal`;

    // Macros
    document.getElementById('proteinVal').textContent = Math.round(totals.protein) + 'g';
    document.getElementById('carbsVal').textContent = Math.round(totals.carbs) + 'g';
    document.getElementById('fatVal').textContent = Math.round(totals.fat) + 'g';

    document.getElementById('proteinBar').style.width =
        Math.min((totals.protein / goals.protein) * 100, 100) + '%';
    document.getElementById('carbsBar').style.width =
        Math.min((totals.carbs / goals.carbs) * 100, 100) + '%';
    document.getElementById('fatBar').style.width =
        Math.min((totals.fat / goals.fat) * 100, 100) + '%';

    // Water
    renderWater();

    // Stats
    const mealCount = Object.keys(entries).length;
    const itemCount = Object.values(entries).reduce((a, b) => a + b.length, 0);
    const bmr = calculateBMR();
    const activityBurn = Math.round(bmr * (appData.profile.activity - 1));
    const net = Math.round(totals.calories - bmr - activityBurn);

    document.getElementById('statMeals').textContent = mealCount;
    document.getElementById('statItems').textContent = itemCount;
    document.getElementById('statBurn').textContent = Math.round(bmr + activityBurn);
    document.getElementById('statNet').textContent = net > 0 ? '+' + net : net;
}

function getCurrentEntries() {
    return appData.entries[appData.currentDate] || {};
}

function calculateTotals(entries) {
    let totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    Object.values(entries).flat().forEach(item => {
        totals.calories += item.calories || 0;
        totals.protein += item.protein || 0;
        totals.carbs += item.carbs || 0;
        totals.fat += item.fat || 0;
    });
    return totals;
}

// ==================== WATER ====================

function renderWater() {
    const count = appData.water[appData.currentDate] || 0;
    const container = document.getElementById('waterGlasses');
    container.innerHTML = '';

    for (let i = 0; i < 8; i++) {
        const glass = document.createElement('div');
        glass.className = `water-glass ${i < count ? 'filled' : ''}`;
        glass.textContent = i < count ? '💧' : '';
        glass.onclick = () => setWater(i + 1);
        container.appendChild(glass);
    }

    document.getElementById('waterCount').textContent = `${count} / 8 glasses`;
}

function addWater() {
    const current = appData.water[appData.currentDate] || 0;
    if (current < 8) {
        appData.water[appData.currentDate] = current + 1;
        saveData();
        renderWater();
        showToast('Water logged! 💧');
    }
}

// ==================== DIARY ====================

function renderDiary() {
    const entries = getCurrentEntries();
    const container = document.getElementById('mealSections');
    const meals = {
        breakfast: { label: 'Breakfast', icon: '🍳' },
        lunch: { label: 'Lunch', icon: '🥗' },
        dinner: { label: 'Dinner', icon: '🍽️' },
        snack: { label: 'Snacks', icon: '🍎' }
    };

    container.innerHTML = '';
    let hasItems = false;

    Object.entries(meals).forEach(([key, meal]) => {
        const items = entries[key] || [];
        const mealCals = items.reduce((a, b) => a + (b.calories || 0), 0);

        const section = document.createElement('div');
        section.className = 'meal-section';
        section.innerHTML = `
            <div class="meal-header" onclick="toggleMeal(this)">
                <div class="meal-name">
                    <span>${meal.icon}</span>
                    ${meal.label}
                    <span class="meal-calories">${Math.round(mealCals)} kcal</span>
                </div>
                <span style="color: var(--uber-gray); font-size: 20px;">›</span>
            </div>
            <div class="meal-items ${items.length > 0 ? 'expanded' : ''}">
                ${items.length === 0 ?
                '<div class="empty-state" style="padding: 20px;">No items added</div>' :
                items.map((item, idx) => `
                        <div class="food-item">
                            <div class="food-info">
                                <div class="food-name">${item.name}</div>
                                <div class="food-details">${item.serving || ''} • P:${Math.round(item.protein)}g C:${Math.round(item.carbs)}g F:${Math.round(item.fat)}g</div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <div class="food-cal">${Math.round(item.calories)}</div>
                                <div class="food-actions">
                                    <button class="btn-icon" onclick="deleteFood('${key}', ${idx})">🗑️</button>
                                </div>
                            </div>
                        </div>
                    `).join('')
            }
            </div>
        `;
        container.appendChild(section);
        if (items.length > 0) hasItems = true;
    });

    document.getElementById('emptyDiary').style.display = hasItems ? 'none' : 'block';
}

function toggleMeal(header) {
    const items = header.nextElementSibling;
    items.classList.toggle('expanded');
}

// ==================== ADD FOOD ====================

function openAddFood(mealType) {
    if (mealType) {
        document.getElementById('foodMeal').value = mealType;
    }
    document.getElementById('addFoodModal').classList.add('active');
    document.getElementById('foodSearch').value = '';
    document.getElementById('searchResults').innerHTML = '';
    document.getElementById('foodSearch').focus();
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

function searchFoods() {
    const query = document.getElementById('foodSearch').value.toLowerCase();
    const results = document.getElementById('searchResults');

    if (query.length < 2) {
        results.innerHTML = '';
        return;
    }

    const matches = defaultFoods.filter(f => f.name.toLowerCase().includes(query));

    results.innerHTML = matches.map(food => `
        <div class="search-item" onclick="selectFood('${food.name.replace(/'/g, "\\'")}')">
            <div class="search-item-name">${food.name}</div>
            <div class="search-item-info">${food.calories} kcal • P:${food.protein}g C:${food.carbs}g F:${food.fat}g</div>
        </div>
    `).join('');
}

function selectFood(name) {
    const food = defaultFoods.find(f => f.name === name);
    if (!food) return;

    addFoodToLog({
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        serving: food.serving
    });
}

function addCustomFood() {
    const name = document.getElementById('customFoodName').value;
    const cal = parseFloat(document.getElementById('customFoodCal').value) || 0;
    const pro = parseFloat(document.getElementById('customFoodProtein').value) || 0;
    const carb = parseFloat(document.getElementById('customFoodCarbs').value) || 0;
    const fat = parseFloat(document.getElementById('customFoodFat').value) || 0;
    const serving = document.getElementById('customFoodServing').value || '1 serving';

    if (!name || cal <= 0) {
        showToast('Please enter food name and calories');
        return;
    }

    addFoodToLog({ name, calories: cal, protein: pro, carbs: carb, fat, serving });

    // Clear inputs
    document.getElementById('customFoodName').value = '';
    document.getElementById('customFoodCal').value = '';
    document.getElementById('customFoodProtein').value = '';
    document.getElementById('customFoodCarbs').value = '';
    document.getElementById('customFoodFat').value = '';
    document.getElementById('customFoodServing').value = '';
}

function addFoodToLog(food) {
    const meal = document.getElementById('foodMeal').value;

    if (!appData.entries[appData.currentDate]) {
        appData.entries[appData.currentDate] = {};
    }
    if (!appData.entries[appData.currentDate][meal]) {
        appData.entries[appData.currentDate][meal] = [];
    }

    appData.entries[appData.currentDate][meal].push({
        ...food,
        timestamp: new Date().toISOString()
    });

    saveData();
    updateDashboard();
    renderDiary();
    closeModal('addFoodModal');
    showToast('Food added! ✅');
}

function deleteFood(meal, index) {
    if (appData.entries[appData.currentDate] && appData.entries[appData.currentDate][meal]) {
        appData.entries[appData.currentDate][meal].splice(index, 1);
        saveData();
        updateDashboard();
        renderDiary();
        showToast('Item removed');
    }
}

// ==================== PROFILE & GOALS ====================

function updateGoals() {
    appData.goals = {
        calories: parseInt(document.getElementById('goalCalories').value) || 2000,
        protein: parseInt(document.getElementById('goalProtein').value) || 150,
        carbs: parseInt(document.getElementById('goalCarbs').value) || 250,
        fat: parseInt(document.getElementById('goalFat').value) || 65
    };
    saveData();
    updateDashboard();
    showToast('Goals updated');
}

function saveProfile() {
    appData.profile = {
        age: parseInt(document.getElementById('userAge').value) || 30,
        weight: parseFloat(document.getElementById('userWeight').value) || 70,
        height: parseInt(document.getElementById('userHeight').value) || 175,
        gender: document.getElementById('userGender').value,
        activity: parseFloat(document.getElementById('userActivity').value) || 1.55
    };
    saveData();
}

function calculateBMR() {
    const p = appData.profile;
    if (p.gender === 'male') {
        return 88.362 + (13.397 * p.weight) + (4.799 * p.height) - (5.677 * p.age);
    }
    return 447.593 + (9.247 * p.weight) + (3.098 * p.height) - (4.330 * p.age);
}

function calculateTDEE() {
    const bmr = calculateBMR();
    const tdee = Math.round(bmr * appData.profile.activity);

    document.getElementById('goalCalories').value = tdee;

    // Set macros based on standard ratios
    const protein = Math.round(appData.profile.weight * 2.2); // 1g per lb
    const fat = Math.round(tdee * 0.25 / 9);
    const carbs = Math.round((tdee - (protein * 4) - (fat * 9)) / 4);

    document.getElementById('goalProtein').value = protein;
    document.getElementById('goalCarbs').value = carbs;
    document.getElementById('goalFat').value = fat;

    updateGoals();
    showToast(`TDEE calculated: ${tdee} kcal`);
}

// ==================== WEIGHT & CHARTS ====================

function logWeight() {
    const weight = parseFloat(document.getElementById('weightInput').value);
    if (!weight || weight <= 0) {
        showToast('Please enter a valid weight');
        return;
    }

    appData.weights.push({
        date: appData.currentDate,
        weight: weight,
        timestamp: new Date().toISOString()
    });

    // Sort by date
    appData.weights.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Update profile weight
    appData.profile.weight = weight;
    document.getElementById('userWeight').value = weight;

    saveData();
    document.getElementById('weightInput').value = '';
    initCharts();
    showToast('Weight logged! 📉');
}

// ==================== DATA EXPORT/IMPORT ====================

function exportData() {
    const dataStr = JSON.stringify(appData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutritrack_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported! 💾');
}

function importData(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (data.entries && data.goals) {
                appData = data;
                saveData();
                showToast('Data imported successfully! ✅');
                // Reload UI
                checkAuthStatus();
            } else {
                throw new Error('Invalid format');
            }
        } catch (err) {
            showToast('Invalid file format ❌');
        }
    };
    reader.readAsText(file);
    input.value = '';
}

function clearAllData() {
    if (confirm('Are you sure? This will delete ALL your data permanently.')) {
        appData = {
            goals: { calories: 2000, protein: 150, carbs: 250, fat: 65 },
            profile: { age: 30, weight: 70, height: 175, gender: 'male', activity: 1.55 },
            entries: {},
            weights: [],
            water: {},
            currentDate: new Date().toISOString().split('T')[0]
        };
        saveData();
        showToast('All data cleared');
        checkAuthStatus();
    }
}

// ==================== UTILITIES ====================

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
}

// Close modal on outside click
document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
    });
});

// Initialize
init();
