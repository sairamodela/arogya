// Dedicated utility/service module for nutrition calculations

const NutritionGoalsConfig = {
    lose: {
        label: 'Lose Weight',
        targets: [
            { value: -0.25, label: 'Lose 0.25 kg/week', calorieAdjustment: -275 },
            { value: -0.50, label: 'Lose 0.5 kg/week', calorieAdjustment: -550 },
            { value: -0.75, label: 'Lose 0.75 kg/week', calorieAdjustment: -825 },
            { value: -1.00, label: 'Lose 1.0 kg/week', calorieAdjustment: -1100 }
        ],
        proteinMultiplier: 2.0
    },
    maintain: {
        label: 'Maintain Weight',
        targets: [
            { value: 0, label: 'Maintain', calorieAdjustment: 0 }
        ],
        proteinMultiplier: 1.6
    },
    gain: {
        label: 'Gain Weight',
        targets: [
            { value: 0.25, label: 'Gain 0.25 kg/week', calorieAdjustment: 275 },
            { value: 0.50, label: 'Gain 0.5 kg/week', calorieAdjustment: 550 }
        ],
        proteinMultiplier: 1.8
    }
};

const NutritionCalculator = {
    // Validate inputs
    validateInputs(age, height, weight) {
        const errors = {
            age: (isNaN(age) || age < 13 || age > 100) ? 'Age must be between 13 and 100 years.' : null,
            height: (isNaN(height) || height < 100 || height > 250) ? 'Height must be between 100 and 250 cm.' : null,
            weight: (isNaN(weight) || weight < 30 || weight > 300) ? 'Weight must be between 30 and 300 kg.' : null
        };
        const isValid = !errors.age && !errors.height && !errors.weight;
        return { isValid, errors };
    },

    // Validate combination of goal and target rate
    validateGoalCombination(goal, weeklyTarget) {
        const goalConfig = NutritionGoalsConfig[goal];
        if (!goalConfig) {
            return { isValid: false, error: 'Invalid primary goal selected.' };
        }
        const valNum = parseFloat(weeklyTarget);
        const targetExists = goalConfig.targets.some(t => Math.abs(t.value - valNum) < 0.001);
        if (!targetExists) {
            return { isValid: false, error: `Invalid target combination for goal: ${goalConfig.label}.` };
        }
        return { isValid: true, error: null };
    },

    // Calculate BMR using Mifflin-St Jeor Equation
    calculateBMR(age, gender, height, weight) {
        if (gender === 'male') {
            return (10 * weight) + (6.25 * height) - (5 * age) + 5;
        }
        return (10 * weight) + (6.25 * height) - (5 * age) - 161;
    },

    // Calculate TDEE
    calculateTDEE(bmr, activityMultiplier) {
        return bmr * activityMultiplier;
    },

    // Calculate Target Calories with floor bounds
    calculateTargetCalories(tdee, weeklyTarget, gender, goal) {
        const goalConfig = NutritionGoalsConfig[goal] || NutritionGoalsConfig.maintain;
        const valNum = parseFloat(weeklyTarget) || 0;
        const targetOption = goalConfig.targets.find(t => Math.abs(t.value - valNum) < 0.001) || goalConfig.targets[0];
        const adjustment = targetOption.calorieAdjustment;

        const targetCalories = tdee + adjustment;

        // Never recommend calories below minimum floors
        const minCalories = (gender === 'male') ? 1500 : 1200;
        return Math.max(targetCalories, minCalories);
    },

    // Calculate Macros
    calculateMacros(calories, weight, goal) {
        const goalConfig = NutritionGoalsConfig[goal] || NutritionGoalsConfig.maintain;
        const proteinMultiplier = goalConfig.proteinMultiplier;

        const protein = weight * proteinMultiplier;

        // Fat is 25% of total calories
        const fat = (calories * 0.25) / 9;

        // Carbohydrates make up the remainder of the calories
        const proteinCalories = protein * 4;
        const fatCalories = fat * 9;
        const carbCalories = Math.max(0, calories - proteinCalories - fatCalories);
        const carbs = carbCalories / 4;

        // Round all values to whole numbers
        return {
            calories: Math.round(calories),
            protein: Math.round(protein),
            fat: Math.round(fat),
            carbs: Math.round(carbs)
        };
    },

    // Pure function for calculating water goal in mL
    calculateWaterGoalMl(weightKg, activityLevel) {
        const baseGoal = (parseFloat(weightKg) || 0) * 35;
        
        let activityBonus = 0;
        const act = parseFloat(activityLevel) || 1.2;
        if (act <= 1.2) {
            activityBonus = 0;
        } else if (act <= 1.375) {
            activityBonus = 250;
        } else if (act <= 1.55) {
            activityBonus = 500;
        } else if (act <= 1.725) {
            activityBonus = 750;
        } else {
            activityBonus = 1000;
        }
        
        return baseGoal + activityBonus;
    },

    // Walking calories use Compendium of Physical Activities MET values.
    WALKING_PACES: {
        slow: { label: 'Slow', speedKmh: 3.2, met: 2.8, metRange: [2.5, 3.0] },
        normal: { label: 'Normal', speedKmh: 4.8, met: 3.5, metRange: [3.3, 3.8] },
        brisk: { label: 'Brisk', speedKmh: 5.6, met: 4.5, metRange: [4.3, 5.0] },
        fast: { label: 'Fast', speedKmh: 6.4, met: 5.8, metRange: [5.5, 6.3] }
    },

    WALKING_PACE_ORDER: ['slow', 'normal', 'brisk', 'fast'],

    STEP_LENGTH_FACTORS: {
        male: 0.415,
        female: 0.413
    },

    isValidWalkingPace(pace) {
        return Object.prototype.hasOwnProperty.call(this.WALKING_PACES, pace);
    },

    validateWalkingInputs(steps, weightKg, heightCm, gender, pace) {
        const errors = {};
        const parsedSteps = Number(steps);
        const parsedWeight = Number(weightKg);
        const parsedHeight = Number(heightCm);

        if (!Number.isFinite(parsedSteps) || parsedSteps < 0 || parsedSteps > 100000) {
            errors.steps = 'Steps must be between 0 and 100,000.';
        }
        if (!Number.isFinite(parsedWeight) || parsedWeight < 30 || parsedWeight > 300) {
            errors.weight = 'Weight must be between 30 and 300 kg.';
        }
        if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
            errors.height = 'Height must be between 100 and 250 cm.';
        }
        if (gender !== 'male' && gender !== 'female') {
            errors.gender = 'Sex must be male or female.';
        }
        if (!this.isValidWalkingPace(pace)) {
            errors.pace = 'Pace must be one of: slow, normal, brisk, fast.';
        }

        return { isValid: Object.keys(errors).length === 0, errors };
    },

    validateDistanceWalkingInputs(distanceKm, weightKg, pace) {
        const errors = {};
        const parsedDistance = Number(distanceKm);
        const parsedWeight = Number(weightKg);

        if (!Number.isFinite(parsedDistance) || parsedDistance <= 0) {
            errors.distance = 'Distance must be greater than 0 km.';
        }
        if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
            errors.weight = 'Weight must be greater than 0 kg.';
        }
        if (!this.isValidWalkingPace(pace)) {
            errors.pace = 'Pace must be one of: slow, normal, brisk, fast.';
        }

        return { isValid: Object.keys(errors).length === 0, errors };
    },

    calculateStepLength(heightCm, gender) {
        const factor = this.STEP_LENGTH_FACTORS[gender] ?? this.STEP_LENGTH_FACTORS.male;
        return (Number(heightCm) * factor) / 100;
    },

    getWalkingPaceConfig(pace) {
        return this.WALKING_PACES[pace] ?? this.WALKING_PACES.normal;
    },

    calculateWalkingSpeed(pace) {
        return this.getWalkingPaceConfig(pace).speedKmh;
    },

    calculateWalkingMET(pace) {
        return this.getWalkingPaceConfig(pace).met;
    },

    calculateWalkingStatsByDistance(distanceKm, pace, weightKg) {
        const validation = this.validateDistanceWalkingInputs(distanceKm, weightKg, pace);
        const paceConfig = this.getWalkingPaceConfig(pace);

        if (!validation.isValid) {
            return {
                isValid: false,
                validation,
                pace: paceConfig.label,
                speedKmh: paceConfig.speedKmh,
                met: paceConfig.met,
                distance: 0,
                timeHours: 0,
                calories: 0
            };
        }

        const parsedDistance = Number(distanceKm);
        const parsedWeight = Number(weightKg);
        const timeHours = parsedDistance / paceConfig.speedKmh;
        const calories = Math.round(paceConfig.met * parsedWeight * timeHours);

        return {
            isValid: true,
            validation,
            pace: paceConfig.label,
            speedKmh: paceConfig.speedKmh,
            met: paceConfig.met,
            distance: parseFloat(parsedDistance.toFixed(2)),
            timeHours,
            calories
        };
    },

    calculateStepsStats(steps, pace, heightCm, weightKg, gender) {
        const validation = this.validateWalkingInputs(steps, weightKg, heightCm, gender, pace);
        const paceConfig = this.getWalkingPaceConfig(pace);

        if (!validation.isValid) {
            return {
                isProfileComplete: false,
                validation,
                pace: paceConfig.label,
                speedKmh: paceConfig.speedKmh,
                met: paceConfig.met,
                stepLengthM: 0,
                distance: 0,
                timeHours: 0,
                calories: 0
            };
        }

        const parsedSteps = Number(steps);
        const parsedWeight = Number(weightKg);
        const parsedHeight = Number(heightCm);
        const stepLengthM = this.calculateStepLength(parsedHeight, gender);
        const distanceKm = (parsedSteps * stepLengthM) / 1000;
        const walkingStats = this.calculateWalkingStatsByDistance(distanceKm, pace, parsedWeight);

        return {
            isProfileComplete: true,
            validation,
            pace: paceConfig.label,
            speedKmh: paceConfig.speedKmh,
            met: paceConfig.met,
            stepLengthM,
            distance: parseFloat(distanceKm.toFixed(2)),
            timeHours: walkingStats.timeHours,
            calories: walkingStats.calories
        };
    },

    // Full orchestration function
    calculateRecommendedGoals(profile) {
        const { age, gender, height, weight, activity, goal, weeklyTarget } = profile;
        
        // 1. Calculate BMR
        const bmr = this.calculateBMR(age, gender, height, weight);
        
        // 2. Calculate TDEE
        const tdee = this.calculateTDEE(bmr, parseFloat(activity));
        
        // 3. Calculate target calories
        const targetCalories = this.calculateTargetCalories(tdee, parseFloat(weeklyTarget), gender, goal);
        
        // 4. Calculate macros
        const macros = this.calculateMacros(targetCalories, weight, goal);

        return {
            bmr: Math.round(bmr),
            tdee: Math.round(tdee),
            ...macros
        };
    }
};
