// ==================== DATA & STATE ====================

let appData = {
    goals: { calories: null, protein: null, carbs: null, fat: null },
    profile: { firstName: '', lastName: '', age: null, weight: null, height: null, gender: 'male', activity: 1.55, goal: 'maintain', weeklyTarget: '0' },
    recommendedGoals: { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 },
    isCustomGoals: false,
    entries: {},
    weights: [],
    water: {},
    steps: {},
    currentDate: new Date().toISOString().split('T')[0]
};

let currentWeightUnit = 'kg';
let currentHeightUnit = 'cm';
let onboardWeightUnit = 'kg';
let onboardHeightUnit = 'cm';
let waterHistory = [];
let goalGlowTriggered = false;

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
            showToast('Logged in');
            checkAuthStatus();
        } else {
            const firstName = (document.getElementById('authFirstName').value || '').trim();
            const lastName = (document.getElementById('authLastName').value || '').trim();

            if (!firstName) {
                throw new Error('Please enter your first name.');
            }

            await signUpUser(email, password, firstName, lastName);
            showToast('Account created. Please sign in.');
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
    showConfirm({
        title: 'Log out?',
        message: 'You will need to sign in again to continue tracking.',
        confirmText: 'Log Out',
        type: 'danger',
        onConfirm: async () => {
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
    });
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
        if (activePage && activePage.id === 'page-diary') {
            fabBtn.classList.remove('hidden');
        } else {
            fabBtn.classList.add('hidden');
        }
        
        setProfileEmailDisplay(user.email);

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
            if (!appData.steps) appData.steps = {};
        } else {
            appData = {
                goals: { calories: null, protein: null, carbs: null, fat: null },
                profile: { firstName: '', lastName: '', age: null, weight: null, height: null, gender: 'male', activity: 1.55, goal: 'maintain', weeklyTarget: '0' },
                recommendedGoals: { calories: null, protein: null, carbs: null, fat: null, bmr: 0, tdee: 0 },
                isCustomGoals: false,
                entries: {},
                weights: [],
                water: {},
                steps: {},
                currentDate: new Date().toISOString().split('T')[0]
            };
        }
        
        migrateWaterData();
        // Re-populate goals in inputs
        document.getElementById('goalCalories').value = appData.goals.calories !== null && appData.goals.calories !== undefined ? appData.goals.calories : '';
        document.getElementById('goalProtein').value = appData.goals.protein !== null && appData.goals.protein !== undefined ? appData.goals.protein : '';
        document.getElementById('goalCarbs').value = appData.goals.carbs !== null && appData.goals.carbs !== undefined ? appData.goals.carbs : '';
        document.getElementById('goalFat').value = appData.goals.fat !== null && appData.goals.fat !== undefined ? appData.goals.fat : '';

        let currentUnitSystem = 'metric';
        if (appData.profile) {
            document.getElementById('userFirstName').value = appData.profile.firstName || '';
            document.getElementById('userLastName').value = appData.profile.lastName || '';
            document.getElementById('userAge').value = appData.profile.age !== null && appData.profile.age !== undefined ? appData.profile.age : '';
            
            // Weight Unit Setup
            const wUnit = appData.profile.weightUnit || 'kg';
            currentWeightUnit = wUnit;
            if (wUnit === 'lb') {
                document.getElementById('weightBtnKg').classList.remove('active');
                document.getElementById('weightBtnLb').classList.add('active');
            } else {
                document.getElementById('weightBtnKg').classList.add('active');
                document.getElementById('weightBtnLb').classList.remove('active');
            }
            
            // Height Unit Setup
            const hUnit = appData.profile.heightUnit || 'cm';
            currentHeightUnit = hUnit;
            if (hUnit === 'ft') {
                document.getElementById('heightBtnCm').classList.remove('active');
                document.getElementById('heightBtnFt').classList.add('active');
            } else {
                document.getElementById('heightBtnCm').classList.add('active');
                document.getElementById('heightBtnFt').classList.remove('active');
            }
            
            const weightInput = document.getElementById('userWeight');
            const heightContainer = document.getElementById('heightInputContainer');
            
            let displayWeight = appData.profile.weight;
            let cm = appData.profile.height;
            
            if (wUnit === 'lb' && displayWeight) {
                displayWeight = displayWeight * 2.20462;
            }
            weightInput.value = displayWeight ? Math.round(displayWeight * 10) / 10 : '';
            
            if (hUnit === 'ft') {
                heightContainer.innerHTML = `
                    <div class="height-double-input">
                        <input type="number" class="form-input" id="userHeightFt" placeholder="Feet" min="1" max="8" oninput="saveProfile()">
                        <input type="number" class="form-input" id="userHeightIn" placeholder="Inches" min="0" max="11" oninput="saveProfile()">
                    </div>
                `;
                if (cm) {
                    const totalInches = cm / 2.54;
                    let ft = Math.floor(totalInches / 12);
                    let inch = Math.round(totalInches % 12);
                    if (inch === 12) {
                        ft += 1;
                        inch = 0;
                    }
                    document.getElementById('userHeightFt').value = ft;
                    document.getElementById('userHeightIn').value = inch;
                }
            } else {
                heightContainer.innerHTML = `
                    <input type="number" class="form-input" id="userHeight" placeholder="Height" oninput="saveProfile()">
                `;
                if (cm) {
                    document.getElementById('userHeight').value = Math.round(cm * 10) / 10;
                }
            }
            
            document.getElementById('userGender').value = appData.profile.gender || '';
            document.getElementById('userActivity').value = appData.profile.activity || '';
            document.getElementById('userGoal').value = appData.profile.goal || '';
            updateWeeklyTargetOptions(appData.profile.goal || '', appData.profile.weeklyTarget);

            // Update Progress Page weight input placeholder
            const weightInputProg = document.getElementById('weightInput');
            if (weightInputProg) {
                weightInputProg.placeholder = wUnit === 'lb' ? 'Enter weight (lb)' : 'Enter weight (kg)';
            }
        }

        // Onboarding Check
        const onboardKey = `onboard_prompted_${user.id || user.email}`;
        const hasPrompted = localStorage.getItem(onboardKey);
        const needsOnboarding = (!appData.profile.age || !appData.profile.weight || !appData.profile.height) && !hasPrompted;
        if (needsOnboarding) {
            // Pre-fill name if available from signup
            if (appData.profile.firstName) {
                document.getElementById('onboardFirstName').value = appData.profile.firstName;
            }
            if (appData.profile.lastName) {
                document.getElementById('onboardLastName').value = appData.profile.lastName;
            }
            localStorage.setItem(onboardKey, 'true');
            setTimeout(() => showOnboarding(), 500);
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
        updateCalculateButtonState();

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

function switchPage(page, navItem) {
    const nextPage = document.getElementById(`page-${page}`);
    const currentPage = document.querySelector('.page.active');
    if (!nextPage || currentPage === nextPage) return;

    if (currentPage) {
        currentPage.classList.add('page-exiting');
    }
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    setTimeout(() => {
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active', 'page-exiting', 'page-entering'));
        nextPage.classList.add('active', 'page-entering');
        setTimeout(() => nextPage.classList.remove('page-entering'), 260);
    }, currentPage ? 120 : 0);

    if (navItem) navItem.classList.add('active');

    // Show/hide FAB using .hidden class
    const fabBtn = document.getElementById('fabBtn');
    if (page === 'diary') {
        fabBtn.classList.remove('hidden');
    } else {
        fabBtn.classList.add('hidden');
    }

    if (page === 'progress') {
        setTimeout(initCharts, 260);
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
    const loader = document.getElementById('dashboardLoader');
    if (loader) loader.classList.add('active');
    
    setTimeout(() => {
        appData.currentDate = dateStr;
        setupDateStrip();
        updateDashboard();
        renderDiary();
        updateDateDisplay();
        document.getElementById('diaryDate').textContent = formatDate(dateStr);
        if (loader) loader.classList.remove('active');
    }, 400);
}

function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const today = new Date().toISOString().split('T')[0];
    if (dateStr === today) return "Today's meals";
    return d.toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
}

function updateDateDisplay() {
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    const d = new Date(appData.currentDate + 'T00:00:00');
    document.getElementById('currentDate').textContent = d.toLocaleDateString('en-US', options);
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
        el.textContent = `${timeGreeting}, ${firstName}`;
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

    const calorieRingEl = document.getElementById('calorieRing');
    calorieRingEl.style.strokeDashoffset = offset;
    if (goalCalories && totals.calories > goalCalories) {
        calorieRingEl.classList.add('over-goal');
    } else {
        calorieRingEl.classList.remove('over-goal');
    }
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

    // Steps
    renderSteps();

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
    const todaySteps = (appData.steps && appData.steps[appData.currentDate]) || { count: 0, pace: 'normal' };
    const stepStats = NutritionCalculator.calculateStepsStats(
        todaySteps.count || 0,
        todaySteps.pace || 'normal',
        appData.profile && appData.profile.height,
        appData.profile && appData.profile.weight,
        appData.profile && appData.profile.gender
    );
    const exerciseBurn = stepStats.isProfileComplete ? stepStats.calories : 0;
    const net = Math.round(totals.calories - exerciseBurn);

    document.getElementById('statMeals').textContent = mealCount;
    document.getElementById('statItems').textContent = itemCount;
    document.getElementById('statBurn').textContent = exerciseBurn ? exerciseBurn.toLocaleString() : '0';

    const netEl = document.getElementById('statNet');
    if (goalCalories || exerciseBurn || totals.calories) {
        netEl.textContent = net > 0 ? '+' + net.toLocaleString() : net.toLocaleString();
        const userGoal = appData.profile && appData.profile.goal;
        if (userGoal === 'lose') {
            netEl.style.color = net <= 0 ? 'var(--uber-green)' : 'var(--uber-red)';
        } else if (userGoal === 'gain') {
            netEl.style.color = net >= 0 ? 'var(--uber-green)' : 'var(--uber-orange)';
        } else {
            netEl.style.color = Math.abs(net) <= 200 ? 'var(--uber-green)' : 'var(--uber-orange)';
        }
    } else {
        netEl.textContent = '-';
        netEl.style.color = '';
    }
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

function migrateWaterData() {
    if (!appData.water) appData.water = {};
    Object.keys(appData.water).forEach(date => {
        const val = appData.water[date];
        if (val > 0 && val < 50) {
            appData.water[date] = val * 250;
        }
    });
}

// Pure function for calculating water goal in mL
function calculateWaterGoalMl(weightKg, activityLevel) {
    return NutritionCalculator.calculateWaterGoalMl(weightKg, activityLevel);
}

function calculateRecommendedWaterGoal(profile) {
    if (!profile || !profile.weight) return 2500;
    return calculateWaterGoalMl(profile.weight, profile.activity);
}

function getDailyWaterGoal() {
    if (appData.profile && appData.profile.customWaterGoal) {
        return parseFloat(appData.profile.customWaterGoal);
    }
    return calculateRecommendedWaterGoal(appData.profile);
}

function renderWater() {
    const current = appData.water[appData.currentDate] || 0;
    const target = getDailyWaterGoal();
    
    const currentL = (current / 1000).toFixed(1);
    const targetL = (target / 1000).toFixed(1);
    
    // Set large text components
    document.getElementById('waterCurrentIntake').textContent = `${currentL} L`;
    document.getElementById('waterGoalTotal').textContent = `${targetL} L`;
    
    // Remaining text below large text
    const remainingVal = Math.max(0, target - current);
    const remainingL = (remainingVal / 1000).toFixed(1);
    const remainingTextEl = document.getElementById('waterRemainingText');
    if (current >= target) {
        remainingTextEl.textContent = 'Goal achieved!';
        remainingTextEl.style.color = 'var(--uber-green)';
    } else {
        remainingTextEl.textContent = `${remainingL} L Remaining`;
        remainingTextEl.style.color = 'var(--uber-gray)';
    }
    
    // Percentage and progress bar fill width
    const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
    document.getElementById('waterPercentLabel').textContent = `${percent}%`;
    
    const progressBarFill = document.getElementById('waterProgressBarFill');
    if (progressBarFill) {
        progressBarFill.style.width = `${percent}%`;
    }
    
    // Goal achieved one-time glow logic
    if (current >= target && target > 0) {
        if (!goalGlowTriggered) {
            const card = document.getElementById('waterTrackerCard');
            if (card) {
                card.classList.add('goal-glow-active');
                setTimeout(() => {
                    card.classList.remove('goal-glow-active');
                }, 1200);
            }
            goalGlowTriggered = true;
        }
    } else {
        goalGlowTriggered = false;
    }
    
    const successAlert = document.getElementById('waterSuccessAlert');
    if (successAlert) {
        if (current >= target && target > 0) {
            successAlert.style.display = 'flex';
        } else {
            successAlert.style.display = 'none';
        }
    }
}

function toggleWaterGoalEdit() {
    const editor = document.getElementById('waterTargetEditor');
    if (editor.style.display === 'none') {
        editor.style.display = 'block';
        const target = getDailyWaterGoal();
        document.getElementById('waterGoalOverrideInput').value = (target / 1000).toFixed(1);
    } else {
        editor.style.display = 'none';
    }
}

async function saveWaterGoalOverride() {
    const val = parseFloat(document.getElementById('waterGoalOverrideInput').value);
    if (isNaN(val) || val < 0.5 || val > 10) {
        showToast('Please enter a target between 0.5 L and 10 L');
        return;
    }
    
    if (!appData.profile) appData.profile = {};
    appData.profile.customWaterGoal = val * 1000;
    await saveData();
    
    document.getElementById('waterTargetEditor').style.display = 'none';
    renderWater();
    showToast('Custom water target saved');
}

async function resetWaterGoalToRecommended() {
    if (!appData.profile) appData.profile = {};
    appData.profile.customWaterGoal = null;
    await saveData();
    
    document.getElementById('waterTargetEditor').style.display = 'none';
    renderWater();
    showToast('Restored recommended water goal');
}

async function addWaterAmount(amount) {
    const current = appData.water[appData.currentDate] || 0;
    appData.water[appData.currentDate] = current + amount;
    
    waterHistory.push({ date: appData.currentDate, amount: amount });
    
    // Trigger progress fill shimmer for 2.5 seconds
    const shimmer = document.getElementById('waterShimmer');
    if (shimmer) {
        shimmer.classList.add('shimmer-active');
        const currentTimer = shimmer.dataset.timerId;
        if (currentTimer) clearTimeout(parseInt(currentTimer));
        
        const newTimer = setTimeout(() => {
            shimmer.classList.remove('shimmer-active');
        }, 2500);
        shimmer.dataset.timerId = newTimer.toString();
    }
    
    await saveData();
    renderWater();
    showToast(`Logged +${amount} mL`);
}

async function undoLastWater() {
    const idx = [...waterHistory].reverse().findIndex(h => h.date === appData.currentDate);
    if (idx === -1) {
        showToast('No logged water to undo for today');
        return;
    }
    
    const realIdx = waterHistory.length - 1 - idx;
    const lastLogged = waterHistory[realIdx];
    
    const current = appData.water[appData.currentDate] || 0;
    appData.water[appData.currentDate] = Math.max(0, current - lastLogged.amount);
    
    waterHistory.splice(realIdx, 1);
    
    await saveData();
    renderWater();
    showToast('Last drink undone');
}

async function resetWaterToday() {
    showConfirm({
        title: 'Reset water?',
        message: 'This will clear today\'s logged water intake.',
        confirmText: 'Reset Water',
        type: 'danger',
        onConfirm: async () => {
        appData.water[appData.currentDate] = 0;
        waterHistory = waterHistory.filter(h => h.date !== appData.currentDate);
        
        await saveData();
        renderWater();
        showToast('Water intake reset today');
        }
    });
}

// ==================== STEPS ====================

let lastRenderedStepsCount = null;

function parseStepsNumber(value) {
    const normalized = String(value || '').replace(/,/g, '').replace(/[^0-9.-]/g, '').trim();
    return normalized === '' ? NaN : Number(normalized);
}

function formatStepsNumber(value) {
    return Math.round(Number(value) || 0).toLocaleString();
}

function formatStepsInputValue(input) {
    if (!input) return NaN;

    const rawValue = String(input.value || '');
    const caretPosition = input.selectionStart ?? rawValue.length;
    const digitsBeforeCaret = rawValue.slice(0, caretPosition).replace(/\D/g, '').length;
    const digits = rawValue.replace(/\D/g, '');

    if (!digits) {
        input.value = '';
        syncStepsFieldWidth(input);
        return NaN;
    }

    const formattedValue = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    input.value = formattedValue;

    let nextCaretPosition = formattedValue.length;
    if (document.activeElement === input) {
        let seenDigits = 0;
        nextCaretPosition = 0;
        while (nextCaretPosition < formattedValue.length && seenDigits < digitsBeforeCaret) {
            if (/\d/.test(formattedValue[nextCaretPosition])) seenDigits += 1;
            nextCaretPosition += 1;
        }
        try {
            input.setSelectionRange(nextCaretPosition, nextCaretPosition);
        } catch (err) {
            // Some mobile keyboards can reject selection updates during composition.
        }
    }

    syncStepsFieldWidth(input);
    return Number(digits);
}

function syncStepsFieldWidth(input) {
    if (!input) return;
    const visibleLength = Math.max(1, String(input.value || '0').length);
    input.parentElement.style.setProperty('--steps-value-width', `${visibleLength + 0.5}ch`);
}

function formatWalkingTime(hours) {
    if (!Number.isFinite(hours) || hours <= 0) return '0 min';
    const totalMinutes = Math.round(hours * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} hr`;
    return `${h} hr ${m} min`;
}

function animateStepsCounter(targetVal) {
    const el = document.getElementById('stepsCountInput');
    if (!el) return;

    const startVal = lastRenderedStepsCount !== null ? lastRenderedStepsCount : 0;
    lastRenderedStepsCount = targetVal;

    if (document.activeElement === el || !el.readOnly) {
        return;
    }

    if (startVal === targetVal) {
        el.value = formatStepsNumber(targetVal);
        syncStepsFieldWidth(el);
        return;
    }

    const duration = 600;
    const startTime = performance.now();

    function update(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(startVal + (targetVal - startVal) * ease);
        el.value = formatStepsNumber(current);
        syncStepsFieldWidth(el);
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            el.value = formatStepsNumber(targetVal);
            syncStepsFieldWidth(el);
        }
    }

    requestAnimationFrame(update);
}

function migrateStepsData() {
    if (!appData.steps) appData.steps = {};
    Object.keys(appData.steps).forEach(date => {
        if (appData.steps[date].target === undefined) {
            appData.steps[date].target = 10000;
        }
        if (!appData.steps[date].pace) {
            appData.steps[date].pace = 'normal';
        }
    });
}

function renderSteps() {
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    const count = Math.max(0, Math.min(100000, Number(dayData.count) || 0));
    const target = Math.max(100, Math.min(100000, Number(dayData.target) || 10000));
    const selectedPace = dayData.pace || 'normal';

    dayData.count = count;
    dayData.target = target;
    dayData.pace = selectedPace;
    appData.steps[appData.currentDate] = dayData;
    animateStepsCounter(count);

    const targetInput = document.getElementById('stepsTargetInput');
    const targetDisplay = document.getElementById('stepsTargetDisplay');
    if (targetDisplay) {
        targetDisplay.textContent = formatStepsNumber(target);
    }
    if (targetInput && targetInput.readOnly) {
        targetInput.value = formatStepsNumber(target);
        syncStepsFieldWidth(targetInput);
    }
    const rawPercent = target > 0 ? Math.round((count / target) * 100) : 0;
    const fillPercent = Math.min(rawPercent, 100);
    const progressFill = document.getElementById('stepsProgressBarFill');
    const percentBadge = document.getElementById('stepsPercentBadge');
    progressFill.style.width = `${fillPercent}%`;
    progressFill.classList.toggle('goal-complete', rawPercent >= 100);
    percentBadge.classList.toggle('goal-complete', rawPercent >= 100);
    percentBadge.textContent = rawPercent >= 100 && count > target
        ? `+${formatStepsNumber(count - target)}`
        : `${rawPercent}%`;

    const encouragementText = document.getElementById('stepsEncouragementText');
    if (count === 0) {
        encouragementText.style.display = 'block';
        encouragementText.textContent = 'Start walking to track today\'s progress.';
    } else if (count > target) {
        encouragementText.style.display = 'block';
        encouragementText.textContent = `+${formatStepsNumber(count - target)} steps above goal.`;
    } else {
        encouragementText.style.display = 'none';
    }

    document.querySelectorAll('.steps-pace-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.pace === selectedPace);
    });

    const profile = appData.profile || {};
    const warningEl = document.getElementById('stepsProfileWarning');
    const distanceValEl = document.getElementById('stepsDistanceLabel');
    const timeValEl = document.getElementById('stepsTimeLabel');
    const caloriesValEl = document.getElementById('stepsCaloriesLabel');
    const stats = NutritionCalculator.calculateStepsStats(count, selectedPace, profile.height, profile.weight, profile.gender);

    if (!stats.isProfileComplete) {
        warningEl.style.display = 'block';
        distanceValEl.textContent = '-';
        timeValEl.textContent = '-';
        caloriesValEl.textContent = '-';
        return;
    }

    warningEl.style.display = 'none';
    distanceValEl.textContent = `${stats.distance.toFixed(2)} km`;
    timeValEl.textContent = formatWalkingTime(stats.timeHours);
    caloriesValEl.textContent = `${formatStepsNumber(stats.calories)} kcal`;
}

async function saveStepsCountDirect(input) {
    const val = parseStepsNumber(input.value);
    if (!Number.isFinite(val) || val < 0 || val > 100000) {
        showToast('Steps must be between 0 and 100,000');
        const dayData = appData.steps[appData.currentDate] || { count: 0 };
        input.value = formatStepsNumber(dayData.count || 0);
        return;
    }
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    dayData.count = Math.round(val);
    appData.steps[appData.currentDate] = dayData;
    await saveData();
    renderSteps();
}

function getStepsFieldInput(type) {
    return document.getElementById(type === 'target' ? 'stepsTargetInput' : 'stepsCountInput');
}

function beginStepsFieldEdit(type) {
    const input = getStepsFieldInput(type);
    if (!input || !input.readOnly) return;

    const field = input.parentElement;
    input.dataset.previousValue = input.value;
    input.dataset.editType = type;
    input.readOnly = false;
    formatStepsInputValue(input);
    if (field) field.classList.add('editing');
    syncStepsFieldWidth(input);
    input.focus();
    input.select();
}

async function finishStepsFieldEdit(type, shouldSave = true) {
    const input = getStepsFieldInput(type);
    if (!input || input.readOnly) return;

    if (!shouldSave) {
        const previousValue = input.dataset.previousValue || input.value;
        const previousNumber = parseStepsNumber(previousValue);
        if (Number.isFinite(previousNumber)) {
            migrateStepsData();
            const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
            if (type === 'target') {
                dayData.target = Math.round(previousNumber);
            } else {
                dayData.count = Math.round(previousNumber);
            }
            appData.steps[appData.currentDate] = dayData;
        }
        input.value = previousValue;
        input.readOnly = true;
        if (input.parentElement) input.parentElement.classList.remove('editing');
        syncStepsFieldWidth(input);
        renderSteps();
        return;
    }

    input.readOnly = true;
    if (type === 'target') {
        await saveStepsTargetDirect(input);
    } else {
        await saveStepsCountDirect(input);
    }
    if (input.parentElement) input.parentElement.classList.remove('editing');
    syncStepsFieldWidth(input);
}

function handleStepsFieldKeydown(event, type) {
    if (event.key === 'Enter') {
        event.preventDefault();
        event.currentTarget.blur();
    } else if (event.key === 'Escape') {
        event.preventDefault();
        finishStepsFieldEdit(type, false);
    }
}

function previewStepsCountDirect(input) {
    if (input.readOnly) return;
    const val = formatStepsInputValue(input);
    if (!Number.isFinite(val) || val < 0 || val > 100000) return;
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    dayData.count = Math.round(val);
    appData.steps[appData.currentDate] = dayData;
    renderSteps();
}


async function saveStepsTargetDirect(input) {
    const val = parseStepsNumber(input.value);
    if (!Number.isFinite(val) || val < 100 || val > 100000) {
        showToast('Target must be between 100 and 100,000');
        const dayData = appData.steps[appData.currentDate] || { target: 10000 };
        input.value = formatStepsNumber(dayData.target || 10000);
        return;
    }
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    dayData.target = Math.round(val);
    appData.steps[appData.currentDate] = dayData;
    await saveData();
    renderSteps();
}

function previewStepsTargetDirect(input) {
    if (input.readOnly) return;
    const val = formatStepsInputValue(input);
    if (!Number.isFinite(val) || val < 100 || val > 100000) return;
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    dayData.target = Math.round(val);
    appData.steps[appData.currentDate] = dayData;
    renderSteps();
}

async function addStepsAmount(amount) {
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    const newCount = (dayData.count || 0) + amount;
    if (newCount > 100000) {
        showToast('Maximum daily steps is 100,000');
        return;
    }

    dayData.count = newCount;
    appData.steps[appData.currentDate] = dayData;

    await saveData();
    renderSteps();
    showToast(`Logged +${formatStepsNumber(amount)} steps`);
}

function animateCaloriesChange(el, fromVal, toVal) {
    const card = el.closest('.steps-premium-stat-card');
    if (card) {
        card.classList.remove('calories-updating');
        void card.offsetWidth;
        card.classList.add('calories-updating');
    }

    const duration = 500;
    const startTime = performance.now();

    function update(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(fromVal + (toVal - fromVal) * ease);
        el.textContent = `${formatStepsNumber(current)} kcal`;
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            el.textContent = `${formatStepsNumber(toVal)} kcal`;
        }
    }

    requestAnimationFrame(update);
}

async function setStepsPace(pace) {
    migrateStepsData();
    const dayData = appData.steps[appData.currentDate] || { count: 0, target: 10000, pace: 'normal' };
    const caloriesEl = document.getElementById('stepsCaloriesLabel');
    const prevCals = caloriesEl ? (parseStepsNumber(caloriesEl.textContent) || 0) : 0;

    dayData.pace = pace;
    appData.steps[appData.currentDate] = dayData;

    await saveData();
    renderSteps();

    const profile = appData.profile || {};
    const stats = NutritionCalculator.calculateStepsStats(dayData.count || 0, pace, profile.height, profile.weight, profile.gender);
    if (stats.isProfileComplete && prevCals !== stats.calories) {
        animateCaloriesChange(caloriesEl, prevCals, stats.calories);
    }
}

async function resetStepsToday() {
    showConfirm({
        title: 'Reset steps?',
        message: 'This will clear today\'s steps while keeping your goal and pace.',
        confirmText: 'Reset Steps',
        type: 'danger',
        onConfirm: async () => {
        migrateStepsData();
        const prevDay = appData.steps[appData.currentDate] || {};
        appData.steps[appData.currentDate] = { count: 0, target: prevDay.target || 10000, pace: prevDay.pace || 'normal' };
        
        await saveData();
        renderSteps();
        showToast('Steps reset today');
        }
    });
}

// ==================== DIARY ====================

function renderDiary() {
    const entries = getCurrentEntries();
    const container = document.getElementById('mealSections');
    const meals = {
        breakfast: { label: 'Breakfast', icon: 'B' },
        lunch: { label: 'Lunch', icon: 'L' },
        dinner: { label: 'Dinner', icon: 'D' },
        snack: { label: 'Snacks', icon: 'S' }
    };

    container.innerHTML = '';
    let hasItems = false;

    Object.entries(meals).forEach(([key, meal]) => {
        const items = entries[key] || [];
        const mealCals = items.reduce((a, b) => a + (b.calories || 0), 0);

        const section = document.createElement('div');
        section.className = 'meal-section';
        section.innerHTML = `
            <div class="meal-header ${items.length > 0 ? 'expanded' : ''}" onclick="toggleMeal(this)">
                <div class="meal-name">
                    <span class="meal-badge">${meal.icon}</span>
                    ${meal.label}
                    <span class="meal-calories">${Math.round(mealCals)} kcal</span>
                </div>
                <svg class="meal-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </div>
            <div class="meal-items ${items.length > 0 ? 'expanded' : ''}">
                ${items.length === 0 ?
                '<div class="empty-state" style="padding: 20px;">No items added</div>' :
                items.map((item, idx) => `
                        <div class="food-item">
                            <div class="food-info">
                                <div class="food-name">${escapeHtml(item.name)}</div>
                                <div class="food-details">${escapeHtml(item.serving || '')} &nbsp;·&nbsp; P:&nbsp;${Math.round(item.protein)}g &nbsp;C:&nbsp;${Math.round(item.carbs)}g &nbsp;F:&nbsp;${Math.round(item.fat)}g</div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 12px;">
                                <div class="food-cal">${Math.round(item.calories)}</div>
                                <div class="food-actions">
                                    <button class="btn-icon" onclick="deleteFood('${key}', ${idx})" aria-label="Delete ${escapeHtml(item.name)}">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>
                                    </button>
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
    header.classList.toggle('expanded');
    const items = header.nextElementSibling;
    items.classList.toggle('expanded');
}

// ==================== ADD FOOD ====================

function openAddFood(mealType) {
    if (mealType) {
        document.getElementById('foodMeal').value = mealType;
    }
    document.getElementById('addFoodModal').classList.add('active');
    document.body.classList.add('modal-open');
    document.getElementById('foodSearch').value = '';
    document.getElementById('searchResults').innerHTML = '';
    document.getElementById('foodSearch').focus();
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    if (!document.querySelector('.modal-overlay.active')) {
        document.body.classList.remove('modal-open');
    }
}

function searchFoods() {
    const query = document.getElementById('foodSearch').value.toLowerCase();
    const results = document.getElementById('searchResults');

    if (query.length < 2) {
        results.innerHTML = '';
        return;
    }

    const matches = defaultFoods.filter(f => f.name.toLowerCase().includes(query));

    results.innerHTML = matches.map((food, i) => `
        <div class="search-item" data-food-idx="${i}">
            <div class="search-item-name">${escapeHtml(food.name)}</div>
            <div class="search-item-info">${food.calories} kcal &nbsp;·&nbsp; P:&nbsp;${food.protein}g &nbsp;C:&nbsp;${food.carbs}g &nbsp;F:&nbsp;${food.fat}g</div>
        </div>
    `).join('');

    results.querySelectorAll('.search-item').forEach(item => {
        item.addEventListener('click', () => {
            const idx = parseInt(item.dataset.foodIdx);
            selectFood(matches[idx].name);
        });
    });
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
    showToast('Food added');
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

function setProfileEmailDisplay(email) {
    const badge = document.getElementById('profileEmailDisplay');
    if (!badge) return;
    const label = badge.querySelector('span');
    if (label) {
        label.textContent = `Logged in as: ${email || '-'}`;
    } else {
        badge.textContent = `Logged in as: ${email || '-'}`;
    }
}

function updateWeeklyTargetOptions(selectedGoal, savedTargetValue = null, selectId = 'userWeeklyTarget') {
    const targetSelect = document.getElementById(selectId);
    if (!targetSelect) return;
    targetSelect.innerHTML = '';

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = selectedGoal ? 'Choose a weekly target' : 'Select a goal first';
    placeholder.disabled = true;
    placeholder.selected = true;
    targetSelect.appendChild(placeholder);

    if (!selectedGoal) {
        targetSelect.value = '';
        return;
    }

    const goalConfig = NutritionGoalsConfig[selectedGoal] || NutritionGoalsConfig.maintain;
    goalConfig.targets.forEach(target => {
        const option = document.createElement('option');
        option.value = target.value;
        option.textContent = target.label;
        targetSelect.appendChild(option);
    });

    const targetValues = goalConfig.targets.map(t => t.value);
    const savedNum = savedTargetValue !== null && savedTargetValue !== '' ? parseFloat(savedTargetValue) : null;

    if (savedNum !== null && targetValues.some(v => Math.abs(v - savedNum) < 0.001)) {
        const exactMatch = goalConfig.targets.find(t => Math.abs(t.value - savedNum) < 0.001);
        targetSelect.value = exactMatch.value;
    } else {
        targetSelect.value = '';
    }

    updateCalculateButtonState();
}

function getProfileCalculationInputState() {
    const age = parseInt(document.getElementById('userAge').value, 10);
    const weightInput = document.getElementById('userWeight').value;
    const gender = document.getElementById('userGender').value;
    const activityInput = document.getElementById('userActivity').value;
    const goal = document.getElementById('userGoal').value;
    const weeklyTarget = document.getElementById('userWeeklyTarget').value;

    let weight = weightInput !== '' ? parseFloat(weightInput) : NaN;
    if (currentWeightUnit === 'lb' && Number.isFinite(weight)) {
        weight = weight / 2.20462;
    }

    let height = NaN;
    if (currentHeightUnit === 'ft') {
        const ftVal = document.getElementById('userHeightFt') ? document.getElementById('userHeightFt').value : '';
        const inVal = document.getElementById('userHeightIn') ? document.getElementById('userHeightIn').value : '';
        if (ftVal !== '' || inVal !== '') {
            const ft = parseFloat(ftVal) || 0;
            const inch = parseFloat(inVal) || 0;
            height = (ft * 12 + inch) * 2.54;
        }
    } else {
        const heightVal = document.getElementById('userHeight') ? document.getElementById('userHeight').value : '';
        height = heightVal !== '' ? parseFloat(heightVal) : NaN;
    }

    const hasRequiredValues = Number.isFinite(age) && Number.isFinite(weight) && Number.isFinite(height) &&
        gender && activityInput !== '' && goal && weeklyTarget !== '';
    const validation = hasRequiredValues ? NutritionCalculator.validateInputs(age, height, weight) : { isValid: false };

    return { isReady: Boolean(hasRequiredValues && validation.isValid) };
}

function updateCalculateButtonState() {
    const calcBtn = document.getElementById('btnCalculateRecs');
    if (!calcBtn) return;
    calcBtn.disabled = !getProfileCalculationInputState().isReady;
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
    const gender = document.getElementById('userGender').value;
    const activityInput = document.getElementById('userActivity').value;
    const activity = activityInput !== '' ? parseFloat(activityInput) : null;
    const goal = document.getElementById('userGoal').value;
    const weeklyTarget = document.getElementById('userWeeklyTarget').value;
    
    const weightUnit = currentWeightUnit;
    const heightUnit = currentHeightUnit;

    if (!validateProfile()) {
        updateCalculateButtonState();
        return;
    }

    let weight = weightInput !== '' ? parseFloat(weightInput) : null;
    let height = null;
    
    if (weightUnit === 'lb' && weight !== null) {
        weight = weight / 2.20462;
    }
    
    if (heightUnit === 'ft') {
        const ftVal = document.getElementById('userHeightFt') ? document.getElementById('userHeightFt').value : '';
        const inVal = document.getElementById('userHeightIn') ? document.getElementById('userHeightIn').value : '';
        if (ftVal !== '' || inVal !== '') {
            const ft = parseFloat(ftVal) || 0;
            const inch = parseFloat(inVal) || 0;
            height = (ft * 12 + inch) * 2.54;
        }
    } else {
        const heightVal = document.getElementById('userHeight') ? document.getElementById('userHeight').value : '';
        if (heightVal !== '') height = parseFloat(heightVal);
    }

    appData.profile = {
        firstName,
        lastName,
        age: ageInput !== '' ? parseInt(ageInput) : null,
        weight,
        height,
        gender,
        activity,
        goal,
        weeklyTarget,
        weightUnit,
        heightUnit
    };

    updateGreeting();

    if (appData.profile.age && appData.profile.weight && appData.profile.height && appData.profile.gender && appData.profile.activity && appData.profile.goal && appData.profile.weeklyTarget !== '') {
        const calculations = NutritionCalculator.calculateRecommendedGoals(appData.profile);

        appData.recommendedGoals = {
            calories: calculations.calories,
            protein: calculations.protein,
            carbs: calculations.carbs,
            fat: calculations.fat,
            bmr: calculations.bmr,
            tdee: calculations.tdee
        };

        document.getElementById('bmrDisplay').textContent = Math.round(calculations.bmr).toLocaleString();
        document.getElementById('tdeeDisplay').textContent = Math.round(calculations.tdee).toLocaleString();

        if (!appData.isCustomGoals) {
            appData.goals = {
                calories: calculations.calories,
                protein: calculations.protein,
                carbs: calculations.carbs,
                fat: calculations.fat
            };
            
            document.getElementById('goalCalories').value = calculations.calories;
            document.getElementById('goalProtein').value = calculations.protein;
            document.getElementById('goalCarbs').value = calculations.carbs;
            document.getElementById('goalFat').value = calculations.fat;
        }
    } else {
        document.getElementById('bmrDisplay').textContent = '-';
        document.getElementById('tdeeDisplay').textContent = '-';
    }

    updateCalculateButtonState();

    await saveData();
    updateDashboard();
}

async function handleCalculateRecommendations() {
    const btn = document.getElementById('btnCalculateRecs');
    if (!getProfileCalculationInputState().isReady) {
        updateCalculateButtonState();
        return;
    }
    btn.classList.add('btn-loading');
    btn.disabled = true;

    try {
        const age = parseInt(document.getElementById('userAge').value);
        const weightInput = document.getElementById('userWeight').value;
        const gender = document.getElementById('userGender').value;
        const activity = parseFloat(document.getElementById('userActivity').value) || 1.55;
        const goal = document.getElementById('userGoal').value;
        const weeklyTarget = document.getElementById('userWeeklyTarget').value;
        
        const weightUnit = currentWeightUnit;
        const heightUnit = currentHeightUnit;

        if (!validateProfile()) {
            return;
        }

        let weight = weightInput !== '' ? parseFloat(weightInput) : null;
        let height = null;
        
        if (weightUnit === 'lb' && weight !== null) {
            weight = weight / 2.20462;
        }
        
        if (heightUnit === 'ft') {
            const ftVal = document.getElementById('userHeightFt') ? document.getElementById('userHeightFt').value : '';
            const inVal = document.getElementById('userHeightIn') ? document.getElementById('userHeightIn').value : '';
            if (ftVal !== '' || inVal !== '') {
                const ft = parseFloat(ftVal) || 0;
                const inch = parseFloat(inVal) || 0;
                height = (ft * 12 + inch) * 2.54;
            }
        } else {
            const heightVal = document.getElementById('userHeight') ? document.getElementById('userHeight').value : '';
            if (heightVal !== '') height = parseFloat(heightVal);
        }

        // Validate inputs using NutritionCalculator
        const validation = NutritionCalculator.validateInputs(age, height, weight);
        if (!validation.isValid) {
            const activeError = validation.errors.age || validation.errors.height || validation.errors.weight;
            showToast(`Validation Error: ${activeError}`);
            return;
        }

        // Save profile state
        appData.profile = { firstName: appData.profile.firstName, lastName: appData.profile.lastName, age, weight, height, gender, activity, goal, weeklyTarget, weightUnit, heightUnit };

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
        showToast('Nutrition recommendations calculated');
    } catch (err) {
        showToast('Calculation failed. Please check inputs.');
        console.error(err);
    } finally {
        btn.classList.remove('btn-loading');
        updateCalculateButtonState();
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
    showToast('Goals reset to recommended values');
}

// ==================== WEIGHT & CHARTS ====================

async function logWeight() {
    const weightVal = parseFloat(document.getElementById('weightInput').value);
    if (!weightVal || weightVal <= 0) {
        showToast('Please enter a valid weight');
        return;
    }

    const btn = document.getElementById('btnLogWeight');
    btn.classList.add('btn-loading');

    try {
        const sys = (appData.profile && appData.profile.weightUnit) || 'kg';
        let weight = weightVal;
        if (sys === 'lb') {
            weight = weightVal / 2.20462;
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
        
        const userWeightInput = document.getElementById('userWeight');
        if (userWeightInput) {
            userWeightInput.value = sys === 'imperial' ? Math.round(weightVal * 10) / 10 : Math.round(weight * 10) / 10;
        }

        await saveData();
        document.getElementById('weightInput').value = '';
        initCharts();
        showToast('Weight logged');
    } catch (err) {
        showToast('Failed to log weight. Please try again.');
        console.error(err);
    } finally {
        btn.classList.remove('btn-loading');
    }
}

// ==================== DATA EXPORT/IMPORT ====================

function exportReport() {
    const periodType = document.getElementById('exportPeriodType').value;
    const btn = document.querySelector('.header-icon-btn');
    if (btn) btn.classList.add('btn-loading');
    
    try {
        const profile = appData.profile || {};
        const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
        const goals = appData.goals || {};
        const recommended = appData.recommendedGoals || {};
        const weights = appData.weights || [];
        
        let reportTitle = "";
        let dateRangeDisplay = "";
        let daysToInclude = [];
        
        if (periodType === 'day') {
            const dateStr = document.getElementById('exportDateVal').value;
            const d = new Date(dateStr + 'T00:00:00');
            const formatted = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            reportTitle = `Daily Report — ${formatted}`;
            dateRangeDisplay = formatted;
            daysToInclude.push({
                dateStr,
                label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
            });
        } else if (periodType === 'week') {
            const endDateStr = document.getElementById('exportWeekVal').value;
            const endDate = new Date(endDateStr + 'T00:00:00');
            
            for (let i = 6; i >= 0; i--) {
                const d = new Date(endDate);
                d.setDate(d.getDate() - i);
                const dateStr = d.toISOString().split('T')[0];
                daysToInclude.push({
                    dateStr,
                    label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                });
            }
            
            const startLabel = daysToInclude[0].label;
            const endLabel = daysToInclude[6].label;
            reportTitle = `Weekly Report — ${startLabel} to ${endLabel}`;
            dateRangeDisplay = `${startLabel} — ${endLabel}`;
        } else if (periodType === 'month') {
            const monthStr = document.getElementById('exportMonthVal').value;
            const [year, month] = monthStr.split('-').map(Number);
            
            const firstDay = new Date(year, month - 1, 1);
            const lastDay = new Date(year, month, 0);
            
            reportTitle = `Monthly Report — ${firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
            dateRangeDisplay = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            
            const numDays = lastDay.getDate();
            for (let i = 1; i <= numDays; i++) {
                const d = new Date(year, month - 1, i);
                const dateStr = d.toISOString().split('T')[0];
                daysToInclude.push({
                    dateStr,
                    label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                });
            }
        }
        
        const reportRowsData = [];
        daysToInclude.forEach(day => {
            const dayEntries = appData.entries[day.dateStr] || {};
            const totals = calculateTotals(dayEntries);
            reportRowsData.push({
                dateLabel: day.label,
                dateStr: day.dateStr,
                calories: Math.round(totals.calories),
                protein: Math.round(totals.protein),
                carbs: Math.round(totals.carbs),
                fat: Math.round(totals.fat),
                water: appData.water[day.dateStr] || 0
            });
        });
        
        const diaryRows = reportRowsData.map(d => `
            <tr>
                <td>${d.dateLabel}</td>
                <td>${d.calories}</td>
                <td>${d.protein}g</td>
                <td>${d.carbs}g</td>
                <td>${d.fat}g</td>
                <td>${(d.water / 1000).toFixed(1)} L</td>
            </tr>
        `).join('');
        
        const count = reportRowsData.length || 1;
        const avg = {
            calories: Math.round(reportRowsData.reduce((a, d) => a + d.calories, 0) / count),
            protein: Math.round(reportRowsData.reduce((a, d) => a + d.protein, 0) / count),
            carbs: Math.round(reportRowsData.reduce((a, d) => a + d.carbs, 0) / count),
            fat: Math.round(reportRowsData.reduce((a, d) => a + d.fat, 0) / count)
        };
        
        let periodWeights = [];
        if (periodType === 'day') {
            const targetDate = new Date(daysToInclude[0].dateStr);
            const matches = weights.filter(w => new Date(w.date) <= targetDate);
            if (matches.length > 0) {
                periodWeights.push(matches[matches.length - 1]);
            }
        } else {
            const startDate = new Date(daysToInclude[0].dateStr + 'T00:00:00');
            const endDate = new Date(daysToInclude[daysToInclude.length - 1].dateStr + 'T23:59:59');
            periodWeights = weights.filter(w => {
                const d = new Date(w.date);
                return d >= startDate && d <= endDate;
            });
        }
        
        const weightRows = periodWeights.map(w => {
            const d = new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            return `<tr><td>${d}</td><td>${w.weight} kg</td></tr>`;
        }).join('');
        
        const goalConfig = NutritionGoalsConfig[profile.goal] || NutritionGoalsConfig.maintain;

        const exportWeightUnit = profile.weightUnit || 'kg';
        const exportDisplayWeight = profile.weight
            ? (exportWeightUnit === 'lb'
                ? Math.round(profile.weight * 2.20462 * 10) / 10 + ' lb'
                : Math.round(profile.weight * 10) / 10 + ' kg')
            : '-';
        const exportHeightUnit = profile.heightUnit || 'cm';
        let exportDisplayHeight = '-';
        if (profile.height) {
            if (exportHeightUnit === 'ft') {
                const _totalIn = profile.height / 2.54;
                const _ft = Math.floor(_totalIn / 12);
                const _in = Math.round(_totalIn % 12);
                exportDisplayHeight = `${_ft}'${_in}"`;
            } else {
                exportDisplayHeight = Math.round(profile.height) + ' cm';
            }
        }

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NutriTrack Report — ${dateRangeDisplay}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #121212 0%, #1a1a1a 100%);
            color: #ffffff; padding: 40px 20px; min-height: 100vh;
            line-height: 1.6;
        }
        .container {
            max-width: 900px;
            margin: 0 auto;
            background: #1e1e1e;
            border-radius: 20px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            padding: 40px;
            border: 1px solid #333;
        }
        .header { 
            text-align: center; 
            margin-bottom: 40px; 
            padding-bottom: 24px;
            border-bottom: 2px solid #333;
        }
        .header h1 { 
            font-size: 36px; 
            font-weight: 800; 
            background: linear-gradient(135deg, #06C167 0%, #0ee47a 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            margin-bottom: 8px;
        }
        .header p { 
            color: #8e8e93; 
            font-size: 16px; 
            margin-top: 8px;
            font-weight: 500;
        }
        .header .name {
            font-size: 22px;
            font-weight: 700;
            color: #ffffff;
            margin-bottom: 4px;
        }
        .section { 
            margin-bottom: 32px; 
            background: #242424;
            border-radius: 16px;
            padding: 24px;
            border: 1px solid #333;
        }
        .section h2 { 
            font-size: 20px; 
            font-weight: 700; 
            color: #06C167;
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .grid { 
            display: grid; 
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); 
            gap: 16px; 
        }
        .stat-card { 
            background: #1e1e1e;
            border-radius: 12px; 
            padding: 20px; 
            text-align: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            border: 1px solid #333;
        }
        .stat-card .label { 
            font-size: 12px; 
            color: #8e8e93; 
            text-transform: uppercase; 
            letter-spacing: 1px;
            font-weight: 600;
        }
        .stat-card .value { 
            font-size: 28px; 
            font-weight: 800; 
            color: #ffffff;
            margin-top: 8px;
        }
        .stat-card .unit { 
            font-size: 14px; 
            color: #8e8e93;
            font-weight: 500;
        }
        table { 
            width: 100%; 
            border-collapse: collapse; 
            font-size: 14px;
            background: #1e1e1e;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            border: 1px solid #333;
        }
        th { 
            background: #242424;
            color: #ffffff; 
            padding: 14px 16px; 
            text-align: left; 
            font-weight: 700;
            font-size: 13px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            border-bottom: 2px solid #333;
        }
        td { 
            padding: 14px 16px; 
            border-bottom: 1px solid #333;
            color: #aeaeb2;
        }
        tr:nth-child(even) td { background: #242424; }
        .avg-row td { 
            font-weight: 700; 
            background: rgba(6, 193, 103, 0.1) !important;
            color: #06C167;
        }
        .profile-grid { 
            display: grid; 
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); 
            gap: 16px; 
        }
        .profile-item { 
            font-size: 14px;
            background: #1e1e1e;
            padding: 12px 16px;
            border-radius: 8px;
            border: 1px solid #333;
            display: flex;
            justify-content: space-between;
        }
        .profile-item span { 
            font-weight: 700;
            color: #06C167;
        }
        .footer { 
            text-align: center; 
            margin-top: 40px; 
            padding-top: 24px;
            border-top: 2px solid #333;
            color: #8e8e93; 
            font-size: 13px;
        }
        .print-btn { 
            display: block; 
            margin: 0 auto 32px; 
            background: linear-gradient(135deg, #06C167 0%, #0ee47a 100%);
            color: #000000;
            border: none; 
            padding: 14px 40px; 
            border-radius: 50px; 
            font-size: 16px;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 4px 15px rgba(6, 193, 103, 0.4);
            transition: transform 0.2s, box-shadow 0.2s;
        }
        .print-btn:hover { 
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(6, 193, 103, 0.5);
        }
        @media print {
            .print-btn { display: none !important; }
            body { 
                background: #fff;
                color: #000;
                padding: 20px;
            }
            .container {
                box-shadow: none;
                padding: 20px;
                border: none;
                background: #fff;
            }
            .section {
                background: #fff;
                border: 1px solid #ccc;
                color: #000;
            }
            .profile-item, .stat-card, table {
                background: #fff;
                border: 1px solid #ccc;
                color: #000;
            }
            td {
                color: #000;
                border-bottom: 1px solid #ccc;
            }
            tr:nth-child(even) td { background: #fff; }
            .header h1 {
                color: #000;
                background: none;
                -webkit-text-fill-color: initial;
            }
            .profile-item span, .section h2 {
                color: #000;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <button class="print-btn" onclick="window.print()">Save as PDF / Print</button>

        <div class="header">
            <h1>NutriTrack Report</h1>
            ${fullName ? `<div class="name">${fullName}</div>` : ''}
            <p>${reportTitle}</p>
        </div>

        <div class="section">
            <h2>Profile</h2>
            <div class="profile-grid">
                <div class="profile-item">Name: <span>${fullName || '-'}</span></div>
                <div class="profile-item">Age: <span>${profile.age || '-'}</span></div>
                <div class="profile-item">Weight: <span>${exportDisplayWeight}</span></div>
                <div class="profile-item">Height: <span>${exportDisplayHeight}</span></div>
                <div class="profile-item">Gender: <span>${profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : '-'}</span></div>
                <div class="profile-item">Goal: <span>${goalConfig.label}</span></div>
                <div class="profile-item">Activity: <span>${profile.activity || '-'}</span></div>
            </div>
        </div>

        <div class="section">
            <h2>Daily Goals & Stats</h2>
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
            <h2>Nutrition Log</h2>
            <table>
                <thead>
                    <tr><th>Date</th><th>Calories</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Water</th></tr>
                </thead>
                <tbody>
                    ${diaryRows}
                    <tr class="avg-row">
                        <td>Average</td>
                        <td>${avg.calories}</td>
                        <td>${avg.protein}g</td>
                        <td>${avg.carbs}g</td>
                        <td>${avg.fat}g</td>
                        <td>—</td>
                    </tr>
                </tbody>
            </table>
        </div>

        ${periodWeights.length > 0 ? `
        <div class="section">
            <h2>Weight History</h2>
            <table>
                <thead><tr><th>Date</th><th>Weight</th></tr></thead>
                <tbody>${weightRows}</tbody>
            </table>
        </div>` : ''}

        <div class="footer">
            <p>NutriTrack — Free Macro & Calorie Tracker</p>
            <p>This report was auto-generated. Data accuracy depends on user input.</p>
        </div>
    </div>
</body>
</html>`;
        
        printReportHTML(html);
        showToast('Report generated');
    } catch (err) {
        showToast('Failed to generate report.');
        console.error(err);
    } finally {
        if (btn) btn.classList.remove('btn-loading');
    }
}

async function clearAllData() {
    showConfirm({
        title: 'Clear all data?',
        message: 'This permanently deletes your meals, goals, water, steps, and progress data.',
        confirmText: 'Clear Data',
        type: 'danger',
        onConfirm: async () => {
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
                steps: {},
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
    });
}

// ==================== UTILITIES ====================

function escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(String(str)));
    return div.innerHTML;
}

function cleanPopupMessage(message) {
    return String(message || '').replace(/[^\x00-\x7F]/g, '').replace(/\s+/g, ' ').trim();
}

function getToastType(message) {
    const lower = String(message || '').toLowerCase();
    if (lower.includes('failed') || lower.includes('error') || lower.includes('invalid') || lower.includes('must be') || lower.includes('please enter')) {
        return 'error';
    }
    if (lower.includes('maximum') || lower.includes('warning')) {
        return 'warning';
    }
    return 'success';
}

function showToast(message, type) {
    const toast = document.getElementById('toast');
    toast.textContent = cleanPopupMessage(message);
    toast.classList.remove('success', 'error', 'warning');
    toast.classList.add(type || getToastType(message));
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
}

function showConfirm({ title, message, confirmText = 'Confirm', type = 'danger', onConfirm }) {
    const dialog = document.getElementById('confirmDialog');
    const titleEl = document.getElementById('confirmTitle');
    const messageEl = document.getElementById('confirmMessage');
    const okBtn = document.getElementById('confirmOkBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    if (!dialog || !titleEl || !messageEl || !okBtn || !cancelBtn) return;

    titleEl.textContent = title;
    messageEl.textContent = message;
    okBtn.textContent = confirmText;
    okBtn.className = `confirm-btn ${type === 'primary' ? 'primary' : 'danger'}`;
    dialog.classList.add('active');
    dialog.setAttribute('aria-hidden', 'false');

    const close = () => {
        dialog.classList.remove('active');
        dialog.setAttribute('aria-hidden', 'true');
        okBtn.onclick = null;
        cancelBtn.onclick = null;
    };

    cancelBtn.onclick = close;
    okBtn.onclick = async () => {
        close();
        if (typeof onConfirm === 'function') {
            await onConfirm();
        }
    };
}

// Close modal on outside click
document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal.id);
    });
});

// ==================== INLINE EDITING ====================

let editingField = null;

function toggleInlineEdit(fieldId) {
    const input = document.getElementById(fieldId);
    const wrapper = input.parentElement;
    const editBtn = wrapper.querySelector('.inline-edit-btn');
    const saveBtn = wrapper.querySelector('.inline-save-btn');
    
    if (editingField && editingField !== fieldId) {
        cancelInlineEdit(editingField);
    }
    
    input.readOnly = false;
    input.focus();
    editBtn.classList.add('hidden');
    saveBtn.classList.remove('hidden');
    editingField = fieldId;
    
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            saveInlineEdit(fieldId);
        } else if (e.key === 'Escape') {
            cancelInlineEdit(fieldId);
        }
    }, { once: true });
}

function saveInlineEdit(fieldId) {
    const input = document.getElementById(fieldId);
    const wrapper = input.parentElement;
    const editBtn = wrapper.querySelector('.inline-edit-btn');
    const saveBtn = wrapper.querySelector('.inline-save-btn');
    
    const value = input.value.trim();
    if (value.length > 50) {
        showError(fieldId, 'Name must be 50 characters or less');
        return;
    }
    
    clearError(fieldId);
    
    input.readOnly = true;
    editBtn.classList.remove('hidden');
    saveBtn.classList.add('hidden');
    editingField = null;
    
    saveProfile();
}

function cancelInlineEdit(fieldId) {
    const input = document.getElementById(fieldId);
    const wrapper = input.parentElement;
    const editBtn = wrapper.querySelector('.inline-edit-btn');
    const saveBtn = wrapper.querySelector('.inline-save-btn');
    
    if (fieldId === 'userFirstName') {
        input.value = appData.profile.firstName || '';
    } else if (fieldId === 'userLastName') {
        input.value = appData.profile.lastName || '';
    }
    
    input.readOnly = true;
    editBtn.classList.remove('hidden');
    saveBtn.classList.add('hidden');
    editingField = null;
}

// ==================== UNIT SYSTEM TOGGLE ====================

function setWeightUnit(unit) {
    if (currentWeightUnit === unit) return;
    
    const weightInput = document.getElementById('userWeight');
    let weight = parseFloat(weightInput.value) || 0;
    
    if (unit === 'lb') {
        weight = weight * 2.20462;
        document.getElementById('weightBtnKg').classList.remove('active');
        document.getElementById('weightBtnLb').classList.add('active');
    } else {
        weight = weight / 2.20462;
        document.getElementById('weightBtnKg').classList.add('active');
        document.getElementById('weightBtnLb').classList.remove('active');
    }
    
    weightInput.value = weight ? Math.round(weight * 10) / 10 : '';
    currentWeightUnit = unit;
    
    if (appData.profile) {
        appData.profile.weightUnit = unit;
        saveData();
        initCharts();
        updateCalculateButtonState();
    }
}

function setHeightUnit(unit) {
    if (currentHeightUnit === unit) return;
    
    const container = document.getElementById('heightInputContainer');
    
    let cm = 0;
    if (currentHeightUnit === 'cm') {
        const heightInput = document.getElementById('userHeight');
        cm = parseFloat(heightInput ? heightInput.value : 0) || 0;
    } else {
        const ftInput = document.getElementById('userHeightFt');
        const inInput = document.getElementById('userHeightIn');
        const ft = parseFloat(ftInput ? ftInput.value : 0) || 0;
        const inch = parseFloat(inInput ? inInput.value : 0) || 0;
        cm = (ft * 12 + inch) * 2.54;
    }
    
    if (unit === 'ft') {
        document.getElementById('heightBtnCm').classList.remove('active');
        document.getElementById('heightBtnFt').classList.add('active');
        
        const totalInches = cm / 2.54;
        let ft = Math.floor(totalInches / 12);
        let inch = Math.round(totalInches % 12);
        if (inch === 12) {
            ft += 1;
            inch = 0;
        }
        
        container.innerHTML = `
            <div class="height-double-input">
                <input type="number" class="form-input" id="userHeightFt" placeholder="Feet" min="1" max="8" oninput="saveProfile()">
                <input type="number" class="form-input" id="userHeightIn" placeholder="Inches" min="0" max="11" oninput="saveProfile()">
            </div>
        `;
        
        document.getElementById('userHeightFt').value = cm ? ft : '';
        document.getElementById('userHeightIn').value = cm ? inch : '';
    } else {
        document.getElementById('heightBtnCm').classList.add('active');
        document.getElementById('heightBtnFt').classList.remove('active');
        
        container.innerHTML = `
            <input type="number" class="form-input" id="userHeight" placeholder="Height" oninput="saveProfile()">
        `;
        
        document.getElementById('userHeight').value = cm ? Math.round(cm * 10) / 10 : '';
    }
    
    currentHeightUnit = unit;
    if (appData.profile) {
        appData.profile.heightUnit = unit;
        saveData();
        updateCalculateButtonState();
    }
}

function setOnboardWeightUnit(unit) {
    if (onboardWeightUnit === unit) return;
    
    const weightInput = document.getElementById('onboardWeight');
    let weight = parseFloat(weightInput.value) || 0;
    
    if (unit === 'lb') {
        weight = weight * 2.20462;
        document.getElementById('onboardWeightBtnKg').classList.remove('active');
        document.getElementById('onboardWeightBtnLb').classList.add('active');
    } else {
        weight = weight / 2.20462;
        document.getElementById('onboardWeightBtnKg').classList.add('active');
        document.getElementById('onboardWeightBtnLb').classList.remove('active');
    }
    
    weightInput.value = weight ? Math.round(weight * 10) / 10 : '';
    onboardWeightUnit = unit;
}

function setOnboardHeightUnit(unit) {
    if (onboardHeightUnit === unit) return;
    
    const container = document.getElementById('onboardHeightInputContainer');
    
    let cm = 0;
    if (onboardHeightUnit === 'cm') {
        const heightInput = document.getElementById('onboardHeight');
        cm = parseFloat(heightInput ? heightInput.value : 0) || 0;
    } else {
        const ftInput = document.getElementById('onboardHeightFt');
        const inInput = document.getElementById('onboardHeightIn');
        const ft = parseFloat(ftInput ? ftInput.value : 0) || 0;
        const inch = parseFloat(inInput ? inInput.value : 0) || 0;
        cm = (ft * 12 + inch) * 2.54;
    }
    
    if (unit === 'ft') {
        document.getElementById('onboardHeightBtnCm').classList.remove('active');
        document.getElementById('onboardHeightBtnFt').classList.add('active');
        
        const totalInches = cm / 2.54;
        let ft = Math.floor(totalInches / 12);
        let inch = Math.round(totalInches % 12);
        if (inch === 12) {
            ft += 1;
            inch = 0;
        }
        
        container.innerHTML = `
            <div class="height-double-input">
                <input type="number" class="form-input" id="onboardHeightFt" placeholder="Feet" min="1" max="8">
                <input type="number" class="form-input" id="onboardHeightIn" placeholder="Inches" min="0" max="11">
            </div>
        `;
        
        document.getElementById('onboardHeightFt').value = cm ? ft : '';
        document.getElementById('onboardHeightIn').value = cm ? inch : '';
    } else {
        document.getElementById('onboardHeightBtnCm').classList.add('active');
        document.getElementById('onboardHeightBtnFt').classList.remove('active');
        
        container.innerHTML = `
            <input type="number" class="form-input" id="onboardHeight" placeholder="Height">
        `;
        
        document.getElementById('onboardHeight').value = cm ? Math.round(cm * 10) / 10 : '';
    }
    
    onboardHeightUnit = unit;
}

// ==================== VALIDATION ====================

function showError(fieldId, message) {
    const errorDiv = document.getElementById(fieldId + '-error');
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.classList.add('show');
    }
}

function clearError(fieldId) {
    const errorDiv = document.getElementById(fieldId + '-error');
    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.classList.remove('show');
    }
}

function validateProfile() {
    let isValid = true;
    
    clearError('userAge');
    clearError('userWeight');
    clearError('userHeight');
    clearError('userGender');
    clearError('userActivity');
    clearError('userGoal');
    clearError('userWeeklyTarget');
    
    const ageVal = document.getElementById('userAge').value;
    if (ageVal !== '') {
        const age = parseInt(ageVal);
        if (isNaN(age) || age < 10 || age > 120) {
            showError('userAge', 'Age must be between 10 and 120');
            isValid = false;
        }
    }
    
    const weightVal = document.getElementById('userWeight').value;
    if (weightVal !== '') {
        const weight = parseFloat(weightVal);
        if (currentWeightUnit === 'lb') {
            if (isNaN(weight) || weight < 66 || weight > 661) {
                showError('userWeight', 'Weight must be between 66 and 661 lbs');
                isValid = false;
            }
        } else {
            if (isNaN(weight) || weight < 30 || weight > 300) {
                showError('userWeight', 'Weight must be between 30 and 300 kg');
                isValid = false;
            }
        }
    }
    
    if (currentHeightUnit === 'ft') {
        const ftInput = document.getElementById('userHeightFt');
        const inInput = document.getElementById('userHeightIn');
        const ftVal = ftInput ? ftInput.value : '';
        const inVal = inInput ? inInput.value : '';
        if (ftVal !== '' || inVal !== '') {
            const ft = parseFloat(ftVal) || 0;
            const inch = parseFloat(inVal) || 0;
            const totalInches = ft * 12 + inch;
            if (totalInches < 39.37 || totalInches > 98.42) {
                showError('userHeight', 'Height must be between 3\'3" and 8\'2"');
                isValid = false;
            }
        }
    } else {
        const heightInput = document.getElementById('userHeight');
        const heightVal = heightInput ? heightInput.value : '';
        if (heightVal !== '') {
            const height = parseFloat(heightVal);
            if (isNaN(height) || height < 100 || height > 250) {
                showError('userHeight', 'Height must be between 100 and 250 cm');
                isValid = false;
            }
        }
    }
    
    return isValid;
}

// ==================== ONBOARDING FLOW ====================

function showOnboarding() {
    const modal = document.getElementById('onboardingModal');
    modal.classList.add('active');
    document.body.classList.add('modal-open');
    
    document.getElementById('onboardAge').value = '';
    document.getElementById('onboardWeight').value = '';
    onboardWeightUnit = 'kg';
    onboardHeightUnit = 'cm';
    document.getElementById('onboardWeightBtnKg').classList.add('active');
    document.getElementById('onboardWeightBtnLb').classList.remove('active');
    document.getElementById('onboardHeightBtnCm').classList.add('active');
    document.getElementById('onboardHeightBtnFt').classList.remove('active');
    
    const container = document.getElementById('onboardHeightInputContainer');
    container.innerHTML = `
        <input type="number" class="form-input" id="onboardHeight" placeholder="Height">
    `;
    
    document.getElementById('onboardGender').value = '';
    document.getElementById('onboardActivity').value = '';
    document.getElementById('onboardGoal').value = '';
    
    const targetSelect = document.getElementById('onboardWeeklyTarget');
    if (targetSelect) {
        targetSelect.innerHTML = '<option value="" disabled selected>Select...</option>';
    }
    
    document.getElementById('onboardGoal').addEventListener('change', (e) => {
        updateWeeklyTargetOptions(e.target.value, null, 'onboardWeeklyTarget');
    });
}

function closeOnboarding() {
    closeModal('onboardingModal');
}

async function saveOnboarding() {
    const firstName = (document.getElementById('onboardFirstName').value || '').trim();
    const lastName = (document.getElementById('onboardLastName').value || '').trim();
    const ageInput = document.getElementById('onboardAge').value;
    const weightInput = document.getElementById('onboardWeight').value;
    const gender = document.getElementById('onboardGender').value;
    const activityInput = document.getElementById('onboardActivity').value;
    const goal = document.getElementById('onboardGoal').value;
    const weeklyTarget = document.getElementById('onboardWeeklyTarget').value;
    
    const weightUnit = onboardWeightUnit;
    const heightUnit = onboardHeightUnit;
    
    if (!gender || !activityInput || !goal || !weeklyTarget) {
        showToast('Please select Gender, Activity, Goal, and Weekly Target');
        return;
    }
    
    const age = ageInput !== '' ? parseInt(ageInput) : null;
    let weight = weightInput !== '' ? parseFloat(weightInput) : null;
    let height = null;
    
    if (weightUnit === 'lb' && weight !== null) {
        weight = weight / 2.20462;
    }
    
    if (heightUnit === 'ft') {
        const ftVal = document.getElementById('onboardHeightFt') ? document.getElementById('onboardHeightFt').value : '';
        const inVal = document.getElementById('onboardHeightIn') ? document.getElementById('onboardHeightIn').value : '';
        if (ftVal !== '' || inVal !== '') {
            const ft = parseFloat(ftVal) || 0;
            const inch = parseFloat(inVal) || 0;
            height = (ft * 12 + inch) * 2.54;
        }
    } else {
        const heightVal = document.getElementById('onboardHeight') ? document.getElementById('onboardHeight').value : '';
        if (heightVal !== '') height = parseFloat(heightVal);
    }

    if (weight === null || !Number.isFinite(weight) || weight < 30 || weight > 300) {
        showToast('Weight must be between 30 and 300 kg');
        return;
    }

    if (height === null || !Number.isFinite(height) || height < 100 || height > 250) {
        showToast('Height must be between 100 and 250 cm');
        return;
    }
    
    appData.profile = {
        firstName,
        lastName,
        age,
        weight,
        height,
        gender,
        activity: parseFloat(activityInput),
        goal,
        weeklyTarget,
        weightUnit,
        heightUnit
    };
    
    if (age && weight && height) {
        const calculations = NutritionCalculator.calculateRecommendedGoals(appData.profile);
        appData.recommendedGoals = calculations;
        appData.goals = {
            calories: calculations.calories,
            protein: calculations.protein,
            carbs: calculations.carbs,
            fat: calculations.fat
        };
    }
    
    await saveData();
    
    // Sync to profile UI
    document.getElementById('userFirstName').value = firstName || '';
    document.getElementById('userLastName').value = lastName || '';
    document.getElementById('userAge').value = age !== null ? age : '';
    
    currentWeightUnit = weightUnit;
    if (weightUnit === 'lb') {
        document.getElementById('weightBtnKg').classList.remove('active');
        document.getElementById('weightBtnLb').classList.add('active');
    } else {
        document.getElementById('weightBtnKg').classList.add('active');
        document.getElementById('weightBtnLb').classList.remove('active');
    }
    
    currentHeightUnit = heightUnit;
    if (heightUnit === 'ft') {
        document.getElementById('heightBtnCm').classList.remove('active');
        document.getElementById('heightBtnFt').classList.add('active');
    } else {
        document.getElementById('heightBtnCm').classList.add('active');
        document.getElementById('heightBtnFt').classList.remove('active');
    }
    
    const userWeightInput = document.getElementById('userWeight');
    const heightContainer = document.getElementById('heightInputContainer');
    
    let displayWeight = weight;
    if (weightUnit === 'lb' && displayWeight) displayWeight = displayWeight * 2.20462;
    userWeightInput.value = displayWeight ? Math.round(displayWeight * 10) / 10 : '';
    
    if (heightUnit === 'ft') {
        heightContainer.innerHTML = `
            <div class="height-double-input">
                <input type="number" class="form-input" id="userHeightFt" placeholder="Feet" min="1" max="8" oninput="saveProfile()">
                <input type="number" class="form-input" id="userHeightIn" placeholder="Inches" min="0" max="11" oninput="saveProfile()">
            </div>
        `;
        if (height) {
            const totalInches = height / 2.54;
            let ft = Math.floor(totalInches / 12);
            let inch = Math.round(totalInches % 12);
            if (inch === 12) {
                ft += 1;
                inch = 0;
            }
            document.getElementById('userHeightFt').value = ft;
            document.getElementById('userHeightIn').value = inch;
        }
    } else {
        heightContainer.innerHTML = `
            <input type="number" class="form-input" id="userHeight" placeholder="Height" oninput="saveProfile()">
        `;
        if (height) {
            document.getElementById('userHeight').value = Math.round(height * 10) / 10;
        }
    }
    
    document.getElementById('userGender').value = gender;
    document.getElementById('userActivity').value = activityInput;
    document.getElementById('userGoal').value = goal;
    updateWeeklyTargetOptions(goal, weeklyTarget);
    
    if (appData.goals.calories) {
        document.getElementById('goalCalories').value = appData.goals.calories;
        document.getElementById('goalProtein').value = appData.goals.protein;
        document.getElementById('goalCarbs').value = appData.goals.carbs;
        document.getElementById('goalFat').value = appData.goals.fat;
    }
    
    const weightInputProg = document.getElementById('weightInput');
    if (weightInputProg) {
        weightInputProg.placeholder = weightUnit === 'lb' ? 'Enter weight (lb)' : 'Enter weight (kg)';
    }

    updateGreeting();
    closeOnboarding();
    initCharts();
    showToast('Profile saved!');
}

// ==================== EXPORT MODAL ACTIONS ====================

function openExportModal() {
    document.getElementById('exportModal').classList.add('active');
    document.body.classList.add('modal-open');
    
    const todayStr = appData.currentDate || new Date().toISOString().split('T')[0];
    document.getElementById('exportDateVal').value = todayStr;
    document.getElementById('exportWeekVal').value = todayStr;
    
    const currentMonth = todayStr.substring(0, 7); // "YYYY-MM"
    document.getElementById('exportMonthVal').value = currentMonth;
    
    document.getElementById('exportPeriodType').value = 'week';
    toggleExportPeriodFields();
}

function toggleExportPeriodFields() {
    const periodType = document.getElementById('exportPeriodType').value;
    document.getElementById('exportDateGroup').style.display = periodType === 'day' ? 'block' : 'none';
    document.getElementById('exportWeekGroup').style.display = periodType === 'week' ? 'block' : 'none';
    document.getElementById('exportMonthGroup').style.display = periodType === 'month' ? 'block' : 'none';
}

function triggerPDFExport() {
    closeModal('exportModal');
    exportReport();
}

function printReportHTML(html) {
    let iframe = document.getElementById('printIframe');
    if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'printIframe';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        document.body.appendChild(iframe);
    }
    
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    
    setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
    }, 300);
}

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
