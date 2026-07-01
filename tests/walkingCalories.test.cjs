const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const calculatorPath = path.join(__dirname, '..', 'js', 'nutritionCalculator.js');
const source = fs.readFileSync(calculatorPath, 'utf8');
const NutritionCalculator = vm.runInNewContext(`${source}\nNutritionCalculator;`, {});

const paceOrder = NutritionCalculator.WALKING_PACE_ORDER;
const metRanges = {
    slow: [2.5, 3.0],
    normal: [3.3, 3.8],
    brisk: [4.3, 5.0],
    fast: [5.5, 6.3]
};

function statsFor(distanceKm, weightKg) {
    return Object.fromEntries(
        paceOrder.map(pace => [pace, NutritionCalculator.calculateWalkingStatsByDistance(distanceKm, pace, weightKg)])
    );
}

function assertWithinPercent(actual, expected, percent, label) {
    const tolerance = expected * (percent / 100);
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `${label}: expected ${actual} to be within ${percent}% of ${expected}`
    );
}

(function testTimeDecreasesAsPaceGetsFaster() {
    const stats = statsFor(5, 70);
    assert.ok(stats.slow.timeHours > stats.normal.timeHours);
    assert.ok(stats.normal.timeHours > stats.brisk.timeHours);
    assert.ok(stats.brisk.timeHours > stats.fast.timeHours);
})();

(function testMetValuesAreInScientificRangesAndIncreaseByPace() {
    for (const pace of paceOrder) {
        const [min, max] = metRanges[pace];
        const met = NutritionCalculator.WALKING_PACES[pace].met;
        assert.ok(met >= min && met <= max, `${pace} MET ${met} outside ${min}-${max}`);
    }

    assert.ok(NutritionCalculator.calculateWalkingMET('slow') < NutritionCalculator.calculateWalkingMET('normal'));
    assert.ok(NutritionCalculator.calculateWalkingMET('normal') < NutritionCalculator.calculateWalkingMET('brisk'));
    assert.ok(NutritionCalculator.calculateWalkingMET('brisk') < NutritionCalculator.calculateWalkingMET('fast'));
})();

(function testFixedDurationCaloriesIncreaseWithIntensity() {
    const weightKg = 70;
    const oneHourCalories = paceOrder.map(pace => NutritionCalculator.calculateWalkingMET(pace) * weightKg);
    assert.ok(oneHourCalories[0] < oneHourCalories[1]);
    assert.ok(oneHourCalories[1] < oneHourCalories[2]);
    assert.ok(oneHourCalories[2] < oneHourCalories[3]);
})();

(function testFixedDistanceGrossCaloriesUseMetTimesWeightTimesDuration() {
    const distanceKm = 5;
    const weightKg = 70;
    const stats = statsFor(distanceKm, weightKg);

    for (const pace of paceOrder) {
        const config = NutritionCalculator.WALKING_PACES[pace];
        const expectedDuration = distanceKm / config.speedKmh;
        const expectedCalories = Math.round(config.met * weightKg * expectedDuration);
        assert.equal(stats[pace].timeHours, expectedDuration);
        assert.equal(stats[pace].calories, expectedCalories);
    }
})();

(function testInvalidDistanceWeightAndPaceAreRejected() {
    assert.equal(NutritionCalculator.calculateWalkingStatsByDistance(0, 'normal', 70).isValid, false);
    assert.equal(NutritionCalculator.calculateWalkingStatsByDistance(-1, 'normal', 70).validation.errors.distance, 'Distance must be greater than 0 km.');
    assert.equal(NutritionCalculator.calculateWalkingStatsByDistance(5, 'normal', 0).isValid, false);
    assert.equal(NutritionCalculator.calculateWalkingStatsByDistance(5, 'normal', -70).validation.errors.weight, 'Weight must be greater than 0 kg.');
    assert.equal(NutritionCalculator.calculateWalkingStatsByDistance(5, 'jog', 70).validation.errors.pace, 'Pace must be one of: slow, normal, brisk, fast.');
})();

(function testStepStatsRejectInvalidPaceGracefully() {
    const result = NutritionCalculator.calculateStepsStats(1000, 'jog', 170, 70, 'male');
    assert.equal(result.isProfileComplete, false);
    assert.equal(result.validation.errors.pace, 'Pace must be one of: slow, normal, brisk, fast.');
})();

(function testReferenceCase70Kg5KmMatchesExpectedWithinFivePercent() {
    const stats = statsFor(5, 70);
    const expectedCalories = {
        slow: 306,
        normal: 255,
        brisk: 281,
        fast: 317
    };

    for (const pace of paceOrder) {
        assertWithinPercent(stats[pace].calories, expectedCalories[pace], 5, pace);
    }
})();

console.log('Walking calorie tests passed');
