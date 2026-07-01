let weightChartInstance = null;
let weeklyChartInstance = null;
let macroChartInstance = null;

function initCharts() {
    initWeightChart();
    initWeeklyChart();
    initMacroChart();
}

function initWeightChart() {
    const ctx = document.getElementById('weightChart').getContext('2d');
    const emptyEl = document.getElementById('weightChartEmpty');

    if (weightChartInstance) weightChartInstance.destroy();

    const weights = appData.weights.slice(-30); // Last 30 entries
    if (weights.length === 0) {
        if (emptyEl) emptyEl.style.display = 'flex';
        return;
    }
    if (emptyEl) emptyEl.style.display = 'none';
    const sys = (appData.profile && appData.profile.weightUnit) || 'kg';
    const labels = weights.map(w => new Date(w.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }));
    const data = weights.map(w => sys === 'lb' ? w.weight * 2.20462 : w.weight);

    weightChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: sys === 'lb' ? 'Weight (lb)' : 'Weight (kg)',
                data,
                borderColor: '#06C167',
                backgroundColor: 'rgba(6, 193, 103, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#06C167',
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: '#333' },
                    ticks: { color: '#8e8e93' }
                },
                y: {
                    grid: { color: '#333' },
                    ticks: { color: '#8e8e93' }
                }
            }
        }
    });
}

function initWeeklyChart() {
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    const emptyEl = document.getElementById('weeklyChartEmpty');

    if (weeklyChartInstance) weeklyChartInstance.destroy();

    // Get last 7 days
    const days = [];
    const calories = [];
    const goals = [];

    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const entries = appData.entries[dateStr] || {};
        const totals = calculateTotals(entries);

        days.push(d.toLocaleDateString('en', { weekday: 'short' }));
        calories.push(Math.round(totals.calories));
        goals.push(appData.goals.calories);
    }

    const hasData = calories.some(c => c > 0);
    if (!hasData) {
        if (emptyEl) emptyEl.style.display = 'flex';
        return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    weeklyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
            datasets: [
                {
                    label: 'Consumed',
                    data: calories,
                    backgroundColor: '#06C167',
                    borderRadius: 6
                },
                {
                    label: 'Goal',
                    data: goals,
                    backgroundColor: 'rgba(142, 142, 147, 0.3)',
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#fff' }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#8e8e93' }
                },
                y: {
                    grid: { color: '#333' },
                    ticks: { color: '#8e8e93' }
                }
            }
        }
    });
}

function initMacroChart() {
    const ctx = document.getElementById('macroChart').getContext('2d');
    const emptyEl = document.getElementById('macroChartEmpty');

    if (macroChartInstance) macroChartInstance.destroy();

    // Calculate 7-day averages
    let totalP = 0, totalC = 0, totalF = 0, count = 0;

    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const entries = appData.entries[dateStr] || {};
        const totals = calculateTotals(entries);

        if (totals.calories > 0) {
            totalP += totals.protein;
            totalC += totals.carbs;
            totalF += totals.fat;
            count++;
        }
    }

    if (!count) {
        if (emptyEl) emptyEl.style.display = 'flex';
        return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    const avgP = count ? Math.round(totalP / count) : 0;
    const avgC = count ? Math.round(totalC / count) : 0;
    const avgF = count ? Math.round(totalF / count) : 0;

    macroChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Protein', 'Carbs', 'Fat'],
            datasets: [{
                data: [avgP, avgC, avgF],
                backgroundColor: ['#ff3b30', '#ff9500', '#007aff'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#fff',
                        padding: 20,
                        usePointStyle: true
                    }
                }
            }
        }
    });
}
