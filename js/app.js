// ==================== DATA & STATE ====================

let appData = {
    goals: { calories: null, protein: null, carbs: null, fat: null },
    profile: { firstName: '', lastName: '', age: null, weight: null, height: null, gender: 'male', activity: 1.55, goal: 'maintain', weeklyTarget: '0' },
    recommendedGoals: { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 },
    isCustomGoals: false,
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

async function saveData() {
    const user = getCurrentUser();
    if (user) {
        localStorage.setItem(`nutritrack_data_${user.id}`, JSON.stringify(appData));
        await saveUserData(appData);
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
    const nameFields = document.getElementById('authNameFields');
    
    errorDiv.style.display = 'none';
    document.getElementById('authPassword').value = ''; // Security: clear password field
    
    if (mode === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        authSubmitBtn.textContent = 'Sign In';
        nameFields.classList.add('hidden');
    } else {
        tabLogin.classList.remove('active');
        tabRegister.classList.add('active');
        authSubmitBtn.textContent = 'Create Account';
        nameFields.classList.remove('hidden');
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('authEmail').value;
    const password = document.getElementById('authPassword').value;
    const errorDiv = document.getElementById('authError');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    
    errorDiv.style.display = 'none';
    authSubmitBtn.classList.add('btn-loading');
    
    try {
        if (currentAuthMode === 'login') {
            await signInUser(email, password);
            showToast('Logged in! 👋');
            checkAuthStatus();
        } else {
            const firstName = (document.getElementById('authFirstName').value || '').trim();
            const lastName = (document.getElementById('authLastName').value || '').trim();

            if (!firstName) {
                throw new Error('Please enter your first name.');
            }

            await signUpUser(email, password, firstName, lastName);
            showToast('Account created! Please sign in. 🎉');
            switchAuthTab('login');
            document.getElementById('authEmail').value = email;
        }
    } catch (err) {
        errorDiv.textContent = err.message;
        errorDiv.style.display = 'block';
    } finally {
        authSubmitBtn.classList.remove('btn-loading');
    }
}

async function handleLogout() {
    if (confirm('Are you sure you want to log out?')) {
        const btn = document.getElementById('btnLogout');
        btn.classList.add('btn-loading');
        try {
            await signOutUser();
            showToast('Logged out');
            checkAuthStatus();
        } catch (err) {
            showToast('Log out failed. Try again.');
            console.error(err);
        } finally {
            btn.classList.remove('btn-loading');
        }
    }
}

async function checkAuthStatus() {
    const user = getCurrentUser();
    const authPage = document.getElementById('authPage');
    const mainContent = document.getElementById('mainContent');
    const navBar = document.getElementById('navBar');
    const fabBtn = document.getElementById('fabBtn');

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

        // Backwards compat for name fields
        if (!appData.profile.firstName) appData.profile.firstName = '';
        if (!appData.profile.lastName) appData.profile.lastName = '';

        // Load database or local mock database user specific data
        const fetchedData = await loadUserData();
        if (fetchedData) {
            appData = fetchedData;
            // Backwards compatibility migration
            if (!appData.profile) appData.profile = {};
            if (appData.profile.goal === undefined) appData.profile.goal = 'maintain';
            if (appData.profile.weeklyTarget === undefined) appData.profile.weeklyTarget = '0';
            if (!appData.profile.firstName) appData.profile.firstName = '';
            if (!appData.profile.lastName) appData.profile.lastName = '';
            if (!appData.recommendedGoals) {
                appData.recommendedGoals = { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 };
            }
            if (appData.isCustomGoals === undefined) appData.isCustomGoals = false;
        } else {
            appData = {
                goals: { calories: null, protein: null, carbs: null, fat: null },
                profile: { firstName: '', lastName: '', age: null, weight: null, height: null, gender: 'male', activity: 1.55, goal: 'maintain', weeklyTarget: '0' },
                recommendedGoals: { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 },
                isCustomGoals: false,
                entries: {},
                weights: [],
                water: {},
                currentDate: new Date().toISOString().split('T')[0]
            };
        }
        
        // Re-populate goals in inputs
        document.getElementById('goalCalories').value = appData.goals.calories !== null && appData.goals.calories !== undefined ? appData.goals.calories : '';
        document.getElementById('goalProtein').value = appData.goals.protein !== null && appData.goals.protein !== undefined ? appData.goals.protein : '';
        document.getElementById('goalCarbs').value = appData.goals.carbs !== null && appData.goals.carbs !== undefined ? appData.goals.carbs : '';
        document.getElementById('goalFat').value = appData.goals.fat !== null && appData.goals.fat !== undefined ? appData.goals.fat : '';

        if (appData.profile) {
            document.getElementById('userFirstName').value = appData.profile.firstName || '';
            document.getElementById('userLastName').value = appData.profile.lastName || '';
            document.getElementById('userAge').value = appData.profile.age !== null && appData.profile.age !== undefined ? appData.profile.age : '';
            document.getElementById('userWeight').value = appData.profile.weight !== null && appData.profile.weight !== undefined ? appData.profile.weight : '';
            document.getElementById('userHeight').value = appData.profile.height !== null && appData.profile.height !== undefined ? appData.profile.height : '';
            document.getElementById('userGender').value = appData.profile.gender || 'male';
            document.getElementById('userActivity').value = appData.profile.activity || '1.55';
            document.getElementById('userGoal').value = appData.profile.goal || 'maintain';
            updateWeeklyTargetOptions(appData.profile.goal || 'maintain', appData.profile.weeklyTarget);
        }

        // Update dashboard greeting
        updateGreeting();

        // Render BMR / TDEE displays
        const bmr = appData.recommendedGoals.bmr || 0;
        const tdee = appData.recommendedGoals.tdee || 0;
        document.getElementById('bmrDisplay').textContent = bmr ? Math.round(bmr).toLocaleString() : '-';
        document.getElementById('tdeeDisplay').textContent = tdee ? Math.round(tdee).toLocaleString() : '-';

        // Toggle Reset Button
        const resetBtn = document.getElementById('btnResetGoals');
        if (appData.isCustomGoals) {
            resetBtn.classList.remove('hidden');
        } else {
            resetBtn.classList.add('hidden');
        }

        // Toggle Calculate Button
        const calcBtn = document.getElementById('btnCalculateRecs');
        if (appData.profile && appData.profile.age && appData.profile.weight && appData.profile.height) {
            calcBtn.disabled = false;
        } else {
            calcBtn.disabled = true;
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

function updateGreeting() {
    const el = document.getElementById('dashboardGreeting');
    if (!el) return;
    const hour = new Date().getHours();
    let timeGreeting;
    if (hour < 12) timeGreeting = 'Good Morning';
    else if (hour < 17) timeGreeting = 'Good Afternoon';
    else timeGreeting = 'Good Evening';

    const firstName = (appData.profile && appData.profile.firstName) || '';
    if (firstName) {
        el.textContent = `${timeGreeting}, ${firstName} 👋`;
    } else {
        el.textContent = timeGreeting;
    }
}

// ==================== DASHBOARD ====================

function updateDashboard() {
    const entries = getCurrentEntries();
    const totals = calculateTotals(entries);
    const goals = appData.goals;

    // Safe goal values (fallback to 1 to prevent division by zero, display dashes if null)
    const goalCalories = goals.calories || 0;
    const goalProtein = goals.protein || 0;
    const goalCarbs = goals.carbs || 0;
    const goalFat = goals.fat || 0;

    // Calorie ring
    const circumference = 2 * Math.PI * 88;
    const percent = goalCalories ? Math.min(totals.calories / goalCalories, 1) : 0;
    const offset = circumference - (percent * circumference);

    document.getElementById('calorieRing').style.strokeDashoffset = offset;
    document.getElementById('ringCalories').textContent = Math.round(totals.calories);
    document.getElementById('ringRemaining').textContent =
        goalCalories ? Math.max(0, Math.round(goalCalories - totals.calories)) + ' left' : 'Set goals';
    document.getElementById('calorieSubtitle').textContent =
        goalCalories ? `${Math.round(totals.calories)} / ${goalCalories} kcal` : 'No goal set';

    // Macros
    document.getElementById('proteinVal').textContent = Math.round(totals.protein) + 'g';
    document.getElementById('carbsVal').textContent = Math.round(totals.carbs) + 'g';
    document.getElementById('fatVal').textContent = Math.round(totals.fat) + 'g';

    document.getElementById('proteinBar').style.width =
        goalProtein ? Math.min((totals.protein / goalProtein) * 100, 100) + '%' : '0%';
    document.getElementById('carbsBar').style.width =
        goalCarbs ? Math.min((totals.carbs / goalCarbs) * 100, 100) + '%' : '0%';
    document.getElementById('fatBar').style.width =
        goalFat ? Math.min((totals.fat / goalFat) * 100, 100) + '%' : '0%';

    // Water
    renderWater();

    // Stats
    const mealCount = Object.keys(entries).length;
    const itemCount = Object.values(entries).reduce((a, b) => a + b.length, 0);
    
    let bmr = 0;
    if (appData.profile && appData.profile.age && appData.profile.weight && appData.profile.height) {
        bmr = NutritionCalculator.calculateBMR(
            appData.profile.age,
            appData.profile.gender,
            appData.profile.height,
            appData.profile.weight
        );
    }
    const activityBurn = bmr ? Math.round(bmr * (appData.profile.activity - 1)) : 0;
    const net = bmr ? Math.round(totals.calories - bmr - activityBurn) : 0;

    document.getElementById('statMeals').textContent = mealCount;
    document.getElementById('statItems').textContent = itemCount;
    document.getElementById('statBurn').textContent = bmr ? Math.round(bmr + activityBurn).toLocaleString() : '-';
    document.getElementById('statNet').textContent = bmr ? (net > 0 ? '+' + net : net).toLocaleString() : '-';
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
        
        // Water fill with gradient
        const waterFill = document.createElement('div');
        waterFill.className = 'water-fill';
        glass.appendChild(waterFill);
        
        // Wave surface effect
        const waterSurface = document.createElement('div');
        waterSurface.className = 'water-surface';
        waterFill.appendChild(waterSurface);
        
        // Bubbles
        for (let b = 0; b < 4; b++) {
            const bubble = document.createElement('div');
            bubble.className = 'bubble';
            waterFill.appendChild(bubble);
        }
        
        // Glass shine effect
        const glassShine = document.createElement('div');
        glassShine.className = 'glass-shine';
        glass.appendChild(glassShine);
        
        // Water icon
        const waterIcon = document.createElement('div');
        waterIcon.className = 'water-icon';
        waterIcon.textContent = '💧';
        glass.appendChild(waterIcon);
        
        // Drop animation on click
        glass.onclick = () => {
            if (i >= count) {
                const drop = document.createElement('div');
                drop.className = 'water-drop';
                glass.appendChild(drop);
                setTimeout(() => drop.remove(), 600);
            }
            setWater(i + 1);
        };
        
        container.appendChild(glass);
    }

    document.getElementById('waterCount').textContent = `${count} / 8 glasses`;
}

async function addWater() {
    const current = appData.water[appData.currentDate] || 0;
    if (current < 8) {
        appData.water[appData.currentDate] = current + 1;
        await saveData();
        renderWater();
        showToast('Water logged! 💧');
    }
}

async function setWater(count) {
    appData.water[appData.currentDate] = count;
    await saveData();
    renderWater();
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

async function addCustomFood() {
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

    const submitBtn = document.getElementById('btnSubmitCustomFood');
    submitBtn.classList.add('btn-loading');

    try {
        await addFoodToLog({ name, calories: cal, protein: pro, carbs: carb, fat, serving });

        // Clear inputs
        document.getElementById('customFoodName').value = '';
        document.getElementById('customFoodCal').value = '';
        document.getElementById('customFoodProtein').value = '';
        document.getElementById('customFoodCarbs').value = '';
        document.getElementById('customFoodFat').value = '';
        document.getElementById('customFoodServing').value = '';
    } catch (err) {
        showToast('Failed to save food. Please try again.');
        console.error(err);
    } finally {
        submitBtn.classList.remove('btn-loading');
    }
}

async function addFoodToLog(food) {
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

    await saveData();
    updateDashboard();
    renderDiary();
    closeModal('addFoodModal');
    showToast('Food added! ✅');
}

async function deleteFood(meal, index) {
    if (appData.entries[appData.currentDate] && appData.entries[appData.currentDate][meal]) {
        appData.entries[appData.currentDate][meal].splice(index, 1);
        await saveData();
        updateDashboard();
        renderDiary();
        showToast('Item removed');
    }
}

// ==================== PROFILE & GOALS ====================

async function updateGoals() {
    // This is triggered when the user manually modifies any daily macro target
    appData.goals = {
        calories: parseInt(document.getElementById('goalCalories').value) || 2000,
        protein: parseInt(document.getElementById('goalProtein').value) || 150,
        carbs: parseInt(document.getElementById('goalCarbs').value) || 250,
        fat: parseInt(document.getElementById('goalFat').value) || 65
    };
    
    appData.isCustomGoals = true;
    
    // Show the reset button
    document.getElementById('btnResetGoals').classList.remove('hidden');

    await saveData();
    updateDashboard();
    showToast('Goals updated');
}

function updateWeeklyTargetOptions(selectedGoal, savedTargetValue = null) {
    const targetSelect = document.getElementById('userWeeklyTarget');
    if (!targetSelect) return;
    targetSelect.innerHTML = '';

    const goalConfig = NutritionGoalsConfig[selectedGoal] || NutritionGoalsConfig.maintain;
    goalConfig.targets.forEach(target => {
        const option = document.createElement('option');
        option.value = target.value;
        option.textContent = target.label;
        targetSelect.appendChild(option);
    });

    // Check if the saved/previous target value is still valid under new goal selection
    const targetValues = goalConfig.targets.map(t => t.value);
    const savedNum = savedTargetValue !== null ? parseFloat(savedTargetValue) : null;

    if (savedNum !== null && targetValues.some(v => Math.abs(v - savedNum) < 0.001)) {
        const exactMatch = goalConfig.targets.find(t => Math.abs(t.value - savedNum) < 0.001);
        targetSelect.value = exactMatch.value;
    } else {
        targetSelect.value = goalConfig.targets[0].value;
    }
}

function handleGoalChange() {
    const selectedGoal = document.getElementById('userGoal').value;
    updateWeeklyTargetOptions(selectedGoal);
    saveProfile();
}

async function saveProfile() {
    const firstName = (document.getElementById('userFirstName').value || '').trim();
    const lastName = (document.getElementById('userLastName').value || '').trim();
    const ageInput = document.getElementById('userAge').value;
    const weightInput = document.getElementById('userWeight').value;
    const heightInput = document.getElementById('userHeight').value;
    const gender = document.getElementById('userGender').value;
    const activity = parseFloat(document.getElementById('userActivity').value) || 1.55;
    const goal = document.getElementById('userGoal').value;
    const weeklyTarget = document.getElementById('userWeeklyTarget').value;

    // Validate goal and target combination
    const goalValidation = NutritionCalculator.validateGoalCombination(goal, weeklyTarget);
    if (!goalValidation.isValid) {
        showToast(`Validation Error: ${goalValidation.error} ❌`);
        return;
    }

    appData.profile = {
        firstName: firstName,
        lastName: lastName,
        age: ageInput !== '' ? parseInt(ageInput) : null,
        weight: weightInput !== '' ? parseFloat(weightInput) : null,
        height: heightInput !== '' ? parseInt(heightInput) : null,
        gender: gender,
        activity: activity,
        goal: goal,
        weeklyTarget: weeklyTarget
    };

    // Update greeting whenever name changes
    updateGreeting();

    // If inputs are complete, validate and calculate automatically
    if (appData.profile.age && appData.profile.weight && appData.profile.height) {
        const validation = NutritionCalculator.validateInputs(appData.profile.age, appData.profile.height, appData.profile.weight);
        if (validation.isValid) {
            // Auto-calculate recommendations using service module
            const calculations = NutritionCalculator.calculateRecommendedGoals(appData.profile);

            // Save calculations
            appData.recommendedGoals = {
                calories: calculations.calories,
                protein: calculations.protein,
                carbs: calculations.carbs,
                fat: calculations.fat,
                bmr: calculations.bmr,
                tdee: calculations.tdee
            };

            // Update UI Stats Displays
            document.getElementById('bmrDisplay').textContent = Math.round(calculations.bmr).toLocaleString();
            document.getElementById('tdeeDisplay').textContent = Math.round(calculations.tdee).toLocaleString();

            // If goals are not customized, automatically apply the calculations to active goals
            if (!appData.isCustomGoals) {
                appData.goals = {
                    calories: calculations.calories,
                    protein: calculations.protein,
                    carbs: calculations.carbs,
                    fat: calculations.fat
                };
                
                // Update input values in UI
                document.getElementById('goalCalories').value = calculations.calories;
                document.getElementById('goalProtein').value = calculations.protein;
                document.getElementById('goalCarbs').value = calculations.carbs;
                document.getElementById('goalFat').value = calculations.fat;
            }
        }
    } else {
        // Clear BMR / TDEE displays if inputs are incomplete
        document.getElementById('bmrDisplay').textContent = '-';
        document.getElementById('tdeeDisplay').textContent = '-';
    }

    // Toggle Calculate Button state
    const calcBtn = document.getElementById('btnCalculateRecs');
    if (appData.profile.age && appData.profile.weight && appData.profile.height) {
        calcBtn.disabled = false;
    } else {
        calcBtn.disabled = true;
    }

    await saveData();
    updateDashboard();
}

async function handleCalculateRecommendations() {
    const btn = document.getElementById('btnCalculateRecs');
    btn.classList.add('btn-loading');

    try {
        const age = parseInt(document.getElementById('userAge').value);
        const weight = parseFloat(document.getElementById('userWeight').value);
        const height = parseInt(document.getElementById('userHeight').value);
        const gender = document.getElementById('userGender').value;
        const activity = parseFloat(document.getElementById('userActivity').value) || 1.55;
        const goal = document.getElementById('userGoal').value;
        const weeklyTarget = document.getElementById('userWeeklyTarget').value;

        // Validate goal and target combination
        const goalValidation = NutritionCalculator.validateGoalCombination(goal, weeklyTarget);
        if (!goalValidation.isValid) {
            showToast(`Validation Error: ${goalValidation.error} ❌`);
            return;
        }

        // Validate inputs using NutritionCalculator
        const validation = NutritionCalculator.validateInputs(age, height, weight);
        if (!validation.isValid) {
            const activeError = validation.errors.age || validation.errors.height || validation.errors.weight;
            showToast(`Validation Error: ${activeError} ❌`);
            return;
        }

        // Save profile state
        appData.profile = { age, weight, height, gender, activity, goal, weeklyTarget };

        // Auto-calculate recommendations using service module
        const calculations = NutritionCalculator.calculateRecommendedGoals(appData.profile);

        // Save calculations
        appData.recommendedGoals = {
            calories: calculations.calories,
            protein: calculations.protein,
            carbs: calculations.carbs,
            fat: calculations.fat,
            bmr: calculations.bmr,
            tdee: calculations.tdee
        };

        // Update UI Stats Displays
        document.getElementById('bmrDisplay').textContent = Math.round(calculations.bmr).toLocaleString();
        document.getElementById('tdeeDisplay').textContent = Math.round(calculations.tdee).toLocaleString();

        // Update active goals with calculations
        appData.goals = {
            calories: calculations.calories,
            protein: calculations.protein,
            carbs: calculations.carbs,
            fat: calculations.fat
        };
        appData.isCustomGoals = false;
        
        // Update input values in UI
        document.getElementById('goalCalories').value = calculations.calories;
        document.getElementById('goalProtein').value = calculations.protein;
        document.getElementById('goalCarbs').value = calculations.carbs;
        document.getElementById('goalFat').value = calculations.fat;

        // Hide reset button
        document.getElementById('btnResetGoals').classList.add('hidden');

        await saveData();
        updateDashboard();
        showToast('Nutrition recommendations calculated! 📊');
    } catch (err) {
        showToast('Calculation failed. Please check inputs.');
        console.error(err);
    } finally {
        btn.classList.remove('btn-loading');
    }
}

async function resetToGoalsRecommendation() {
    if (!appData.recommendedGoals || !appData.recommendedGoals.calories) {
        // Fallback calculation if recommendedGoals is missing
        const calculations = NutritionCalculator.calculateRecommendedGoals(appData.profile);
        appData.recommendedGoals = calculations;
    }

    // Restore active goals from recommendations
    appData.goals = {
        calories: appData.recommendedGoals.calories,
        protein: appData.recommendedGoals.protein,
        carbs: appData.recommendedGoals.carbs,
        fat: appData.recommendedGoals.fat
    };

    appData.isCustomGoals = false;

    // Update inputs in UI
    document.getElementById('goalCalories').value = appData.goals.calories;
    document.getElementById('goalProtein').value = appData.goals.protein;
    document.getElementById('goalCarbs').value = appData.goals.carbs;
    document.getElementById('goalFat').value = appData.goals.fat;

    // Hide the reset button
    document.getElementById('btnResetGoals').classList.add('hidden');

    await saveData();
    updateDashboard();
    showToast('Goals reset to recommended values 🟢');
}

// ==================== WEIGHT & CHARTS ====================

async function logWeight() {
    const weight = parseFloat(document.getElementById('weightInput').value);
    if (!weight || weight <= 0) {
        showToast('Please enter a valid weight');
        return;
    }

    const btn = document.getElementById('btnLogWeight');
    btn.classList.add('btn-loading');

    try {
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

        await saveData();
        document.getElementById('weightInput').value = '';
        initCharts();
        showToast('Weight logged! 📉');
    } catch (err) {
        showToast('Failed to log weight. Please try again.');
        console.error(err);
    } finally {
        btn.classList.remove('btn-loading');
    }
}

// ==================== DATA EXPORT/IMPORT ====================

function exportReport() {
    const btn = document.getElementById('btnExportReport');
    btn.classList.add('btn-loading');

    try {
        const profile = appData.profile || {};
        const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
        const goals = appData.goals || {};
        const recommended = appData.recommendedGoals || {};
        const weights = appData.weights || [];
        const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

        // Gather last 7 days of diary data
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            const dayEntries = appData.entries[dateStr] || {};
            const totals = calculateTotals(dayEntries);
            last7Days.push({
                date: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
                calories: Math.round(totals.calories),
                protein: Math.round(totals.protein),
                carbs: Math.round(totals.carbs),
                fat: Math.round(totals.fat),
                water: appData.water[dateStr] || 0
            });
        }

        // Build weight history rows
        const weightRows = weights.slice(-10).map(w => {
            const d = new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            return `<tr><td>${d}</td><td>${w.weight} kg</td></tr>`;
        }).join('');

        // Build diary rows
        const diaryRows = last7Days.map(d => `
            <tr>
                <td>${d.date}</td>
                <td>${d.calories}</td>
                <td>${d.protein}g</td>
                <td>${d.carbs}g</td>
                <td>${d.fat}g</td>
                <td>${d.water}/8 🥤</td>
            </tr>
        `).join('');

        // Calculate 7-day averages
        const avg = {
            calories: Math.round(last7Days.reduce((a, d) => a + d.calories, 0) / 7),
            protein: Math.round(last7Days.reduce((a, d) => a + d.protein, 0) / 7),
            carbs: Math.round(last7Days.reduce((a, d) => a + d.carbs, 0) / 7),
            fat: Math.round(last7Days.reduce((a, d) => a + d.fat, 0) / 7)
        };

        const goalConfig = NutritionGoalsConfig[profile.goal] || NutritionGoalsConfig.maintain;

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NutriTrack Report — ${today}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #fff; color: #1a1a1a; padding: 40px; max-width: 800px; margin: 0 auto;
            line-height: 1.6;
        }
        .header { text-align: center; margin-bottom: 32px; border-bottom: 3px solid #00C853; padding-bottom: 24px; }
        .header h1 { font-size: 28px; font-weight: 700; color: #1a1a1a; }
        .header p { color: #666; font-size: 14px; margin-top: 4px; }
        .section { margin-bottom: 28px; }
        .section h2 { font-size: 18px; font-weight: 600; color: #00C853; margin-bottom: 12px;
            border-bottom: 1px solid #e0e0e0; padding-bottom: 6px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .stat-card { background: #f7f7f7; border-radius: 10px; padding: 16px; text-align: center; }
        .stat-card .label { font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; }
        .stat-card .value { font-size: 24px; font-weight: 700; color: #1a1a1a; margin-top: 4px; }
        .stat-card .unit { font-size: 12px; color: #888; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { background: #00C853; color: #fff; padding: 10px 12px; text-align: left; font-weight: 600; }
        td { padding: 10px 12px; border-bottom: 1px solid #eee; }
        tr:nth-child(even) td { background: #f9f9f9; }
        .avg-row td { font-weight: 700; background: #e8f5e9 !important; }
        .profile-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
        .profile-item { font-size: 13px; }
        .profile-item span { font-weight: 600; }
        .footer { text-align: center; margin-top: 32px; padding-top: 16px;
            border-top: 1px solid #eee; color: #aaa; font-size: 11px; }
        .print-btn { display: block; margin: 0 auto 24px; background: #00C853; color: #fff;
            border: none; padding: 12px 32px; border-radius: 8px; font-size: 15px;
            font-weight: 600; cursor: pointer; }
        .print-btn:hover { background: #00b84a; }
        @media print {
            .print-btn { display: none !important; }
            body { padding: 20px; }
        }
    </style>
</head>
<body>
    <button class="print-btn" onclick="window.print()">📄 Save as PDF / Print</button>

    <div class="header">
        <h1>NutriTrack Report</h1>
        <p>${fullName ? fullName + ' — ' : ''}Generated on ${today}</p>
    </div>

    <div class="section">
        <h2>👤 Profile</h2>
        <div class="profile-grid">
            <div class="profile-item">Name: <span>${fullName || '-'}</span></div>
            <div class="profile-item">Age: <span>${profile.age || '-'}</span></div>
            <div class="profile-item">Weight: <span>${profile.weight ? profile.weight + ' kg' : '-'}</span></div>
            <div class="profile-item">Height: <span>${profile.height ? profile.height + ' cm' : '-'}</span></div>
            <div class="profile-item">Gender: <span>${profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : '-'}</span></div>
            <div class="profile-item">Goal: <span>${goalConfig.label}</span></div>
            <div class="profile-item">Activity: <span>${profile.activity || '-'}</span></div>
        </div>
    </div>

    <div class="section">
        <h2>🎯 Daily Goals & Stats</h2>
        <div class="grid">
            <div class="stat-card">
                <div class="label">BMR</div>
                <div class="value">${recommended.bmr || '-'}<span class="unit"> kcal</span></div>
            </div>
            <div class="stat-card">
                <div class="label">TDEE</div>
                <div class="value">${recommended.tdee || '-'}<span class="unit"> kcal</span></div>
            </div>
            <div class="stat-card">
                <div class="label">Calorie Target</div>
                <div class="value">${goals.calories || '-'}<span class="unit"> kcal</span></div>
            </div>
            <div class="stat-card">
                <div class="label">Protein Target</div>
                <div class="value">${goals.protein || '-'}<span class="unit"> g</span></div>
            </div>
        </div>
    </div>

    <div class="section">
        <h2>📊 Last 7 Days — Nutrition Log</h2>
        <table>
            <thead>
                <tr><th>Date</th><th>Calories</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Water</th></tr>
            </thead>
            <tbody>
                ${diaryRows}
                <tr class="avg-row">
                    <td>7-Day Avg</td>
                    <td>${avg.calories}</td>
                    <td>${avg.protein}g</td>
                    <td>${avg.carbs}g</td>
                    <td>${avg.fat}g</td>
                    <td>—</td>
                </tr>
            </tbody>
        </table>
    </div>

    ${weights.length > 0 ? `
    <div class="section">
        <h2>⚖️ Weight History (Last 10)</h2>
        <table>
            <thead><tr><th>Date</th><th>Weight</th></tr></thead>
            <tbody>${weightRows}</tbody>
        </table>
    </div>` : ''}

    <div class="footer">
        <p>NutriTrack — Free Macro & Calorie Tracker</p>
        <p>This report was auto-generated. Data accuracy depends on user input.</p>
    </div>
</body>
</html>`;

        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(html);
        reportWindow.document.close();
        showToast('Report generated! 📄');
    } catch (err) {
        showToast('Failed to generate report.');
        console.error(err);
    } finally {
        btn.classList.remove('btn-loading');
    }
}

async function clearAllData() {
    if (confirm('Are you sure? This will delete ALL your data permanently.')) {
        const btn = document.getElementById('btnClearData');
        btn.classList.add('btn-loading');

        try {
            appData = {
                goals: { calories: null, protein: null, carbs: null, fat: null },
                profile: { firstName: '', lastName: '', age: null, weight: null, height: null, gender: 'male', activity: 1.55, goal: 'maintain', weeklyTarget: '0' },
                recommendedGoals: { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 },
                isCustomGoals: false,
                entries: {},
                weights: [],
                water: {},
                currentDate: new Date().toISOString().split('T')[0]
            };
            await saveData();
            showToast('All data cleared');
            checkAuthStatus();
        } catch (err) {
            showToast('Failed to clear data. Try again.');
            console.error(err);
        } finally {
            btn.classList.remove('btn-loading');
        }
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

function togglePasswordVisibility() {
    const passwordInput = document.getElementById('authPassword');
    const eyeIcon = document.querySelector('.icon-eye');
    const eyeOffIcon = document.querySelector('.icon-eye-off');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        eyeIcon.classList.add('hidden');
        eyeOffIcon.classList.remove('hidden');
    } else {
        passwordInput.type = 'password';
        eyeIcon.classList.remove('hidden');
        eyeOffIcon.classList.add('hidden');
    }
}

// Initialize
init();
