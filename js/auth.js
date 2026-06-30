// ==================== AUTHENTICATION & DATABASE ADAPTER ====================

let supabaseClient = null;

// Initialize Supabase Client if configured
try {
    if (typeof supabase !== 'undefined' && supabase.createClient && SUPABASE_URL && SUPABASE_ANON_KEY) {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log("Supabase initialized successfully.");
    } else {
        console.log("Supabase credentials missing or invalid. Running in Local Mock Mode.");
    }
} catch (e) {
    console.error("Failed to initialize Supabase:", e);
}

// Current User State
let currentUser = null;

// Get Currently Logged In User
function getCurrentUser() {
    // Check local session state
    const localSession = localStorage.getItem('nutritrack_session');
    if (localSession) {
        currentUser = JSON.parse(localSession);
        return currentUser;
    }
    return null;
}

// Sign Up
async function signUpUser(email, password) {
    if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
        });
        if (error) throw error;
        
        const user = data.user;
        if (user) {
            const sessionUser = { id: user.id, email: user.email, isMock: false };
            localStorage.setItem('nutritrack_session', JSON.stringify(sessionUser));
            currentUser = sessionUser;
            return sessionUser;
        } else {
            throw new Error("Registration successful! Please check your email for a confirmation link.");
        }
    } else {
        // Local Mock Mode
        const users = JSON.parse(localStorage.getItem('nutritrack_mock_users') || '{}');
        if (users[email]) {
            throw new Error("User already exists.");
        }
        users[email] = password;
        localStorage.setItem('nutritrack_mock_users', JSON.stringify(users));
        
        const sessionUser = { id: email, email: email, isMock: true };
        localStorage.setItem('nutritrack_session', JSON.stringify(sessionUser));
        currentUser = sessionUser;
        return sessionUser;
    }
}

// Sign In
async function signInUser(email, password) {
    if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password,
        });
        if (error) throw error;
        
        const user = data.user;
        if (user) {
            const sessionUser = { id: user.id, email: user.email, isMock: false };
            localStorage.setItem('nutritrack_session', JSON.stringify(sessionUser));
            currentUser = sessionUser;
            return sessionUser;
        }
        throw new Error("Failed to retrieve user session.");
    } else {
        // Local Mock Mode
        const users = JSON.parse(localStorage.getItem('nutritrack_mock_users') || '{}');
        if (!users[email] || users[email] !== password) {
            throw new Error("Invalid email or password.");
        }
        const sessionUser = { id: email, email: email, isMock: true };
        localStorage.setItem('nutritrack_session', JSON.stringify(sessionUser));
        currentUser = sessionUser;
        return sessionUser;
    }
}

// Sign Out
async function signOutUser() {
    if (supabaseClient) {
        await supabaseClient.auth.signOut();
    }
    localStorage.removeItem('nutritrack_session');
    currentUser = null;
}

// Save Track Data
async function saveUserData(data) {
    const user = getCurrentUser();
    if (!user) return;

    if (supabaseClient && !user.isMock) {
        try {
            const { error } = await supabaseClient
                .from('user_data')
                .upsert({
                    id: user.id,
                    data: data,
                    updated_at: new Date().toISOString()
                });
            if (error) {
                console.warn("Could not sync to Supabase table. Ensure 'user_data' table is created. Saving locally.", error);
                localStorage.setItem(`nutritrack_data_${user.id}`, JSON.stringify(data));
            }
        } catch (e) {
            console.error("Database sync error:", e);
            localStorage.setItem(`nutritrack_data_${user.id}`, JSON.stringify(data));
        }
    } else {
        // Local Mock Mode
        localStorage.setItem(`nutritrack_data_${user.id}`, JSON.stringify(data));
    }
}

// Load Track Data
async function loadUserData() {
    const user = getCurrentUser();
    if (!user) return null;

    if (supabaseClient && !user.isMock) {
        try {
            const { data, error } = await supabaseClient
                .from('user_data')
                .select('data')
                .eq('id', user.id)
                .maybeSingle();
            
            if (error) throw error;
            if (data && data.data) {
                return data.data;
            }
        } catch (e) {
            console.warn("Could not load from Supabase database. Falling back to local storage.", e);
        }
    }

    // Local Mock / Fallback Mode
    const saved = localStorage.getItem(`nutritrack_data_${user.id}`);
    return saved ? JSON.parse(saved) : null;
}
