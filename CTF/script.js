// CTF Challenge Platform - Main JavaScript Logic with Supabase

// Flag definitions
const FLAGS = {
    challenge1: "CTF{hidden_in_source_code}",
    challenge2: "CTF{cyberchef_decrypt_success}",
    challenge3: "CTF{image_steganography_win}"
};

// Initialize Supabase client
async function initSupabase() {
    // Wait for Supabase library to load
    let retries = 0;
    while (typeof window.supabase === 'undefined' && retries < 10) {
        await new Promise(resolve => setTimeout(resolve, 100));
        retries++;
    }
    
    if (typeof window.supabase === 'undefined') {
        console.error('Supabase library not loaded. Make sure the script tag is included.');
        return false;
    }
    
    if (typeof SUPABASE_CONFIG === 'undefined' || !SUPABASE_CONFIG || !SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) {
        console.error('Supabase config not found. Make sure config.js is loaded first.');
        return false;
    }
    
    try {
        supabase = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
        console.log('Supabase initialized successfully');
        return true;
    } catch (error) {
        console.error('Error initializing Supabase:', error);
        return false;
    }
}

// Check if user already solved a challenge
async function hasUserSolvedChallenge(challengeId, username) {
    if (!supabase) {
        console.error('Supabase client not initialized');
        return false;
    }
    
    try {
        const { data, error } = await supabase
            .from('ctf_submissions')
            .select('id')
            .eq('challenge_id', challengeId)
            .eq('username', username)
            .single();
        
        if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
            console.error('Error checking solution:', error);
            return false;
        }
        
        return data !== null;
    } catch (error) {
        console.error('Error in hasUserSolvedChallenge:', error);
        return false;
    }
}

// Submit flag for a challenge
async function submitFlag(challengeId) {
    const flagInput = document.getElementById(`flag${challengeId}`);
    const usernameInput = document.getElementById(`username${challengeId}`);
    const messageDiv = document.getElementById(`message${challengeId}`);
    const statusBadge = document.getElementById(`status${challengeId}`);
    
    const submittedFlag = flagInput.value.trim();
    const username = usernameInput.value.trim();
    
    // Validate inputs
    if (!submittedFlag) {
        showMessage(messageDiv, 'error', '⚠️ يرجى إدخال العلم');
        return;
    }
    
    if (!username) {
        showMessage(messageDiv, 'error', '⚠️ يرجى إدخال اسمك');
        return;
    }
    
    // Check if user already solved this challenge
    const alreadySolved = await hasUserSolvedChallenge(challengeId, username);
    if (alreadySolved) {
        showMessage(messageDiv, 'error', '⚠️ لقد قمت بحل هذا التحدي مسبقاً!');
        return;
    }
    
    // Validate flag
    const challengeKey = `challenge${challengeId}`;
    const correctFlag = FLAGS[challengeKey];
    
    if (submittedFlag === correctFlag) {
        if (!supabase) {
            showMessage(messageDiv, 'error', '⚠️ Supabase غير متصل. يرجى تحديث الصفحة.');
            return;
        }
        
        try {
            // Insert submission into Supabase
            const { data, error } = await supabase
                .from('ctf_submissions')
                .insert([
                    {
                        challenge_id: challengeId,
                        username: username,
                        flag: submittedFlag
                    }
                ])
                .select()
                .single();
            
            if (error) {
                console.error('Error submitting flag:', error);
                showMessage(messageDiv, 'error', '⚠️ حدث خطأ في حفظ النتيجة. حاول مرة أخرى.');
                return;
            }
            
            // Success!
            showMessage(messageDiv, 'success', `✅ صحيح! تم حفظ النتيجة بنجاح.`);
            statusBadge.textContent = '✅ تم الحل';
            statusBadge.classList.add('completed');
            
            // Clear inputs
            flagInput.value = '';
            usernameInput.value = '';
            
            // Update dashboard if on dashboard page
            if (typeof displayDashboard === 'function') {
                await displayDashboard();
            }
        } catch (error) {
            console.error('Error in submitFlag:', error);
            showMessage(messageDiv, 'error', '⚠️ حدث خطأ. حاول مرة أخرى.');
        }
    } else {
        showMessage(messageDiv, 'error', '❌ العلم غير صحيح. حاول مرة أخرى!');
    }
}

// Show message
function showMessage(messageDiv, type, text) {
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    
    // Auto-hide after 5 seconds for success messages
    if (type === 'success') {
        setTimeout(() => {
            messageDiv.style.display = 'none';
        }, 5000);
    }
}

// Check challenge status on page load (for current user)
async function checkChallengeStatus() {
    // This function can check if the current user has solved challenges
    // For now, we'll just check if challenges exist in the database
    // In a real implementation, you might want to track the current user's session
}

// Get all submissions from Supabase
async function getAllSubmissions() {
    if (!supabase) {
        console.error('Supabase client not initialized');
        return [];
    }
    
    try {
        const { data, error } = await supabase
            .from('ctf_submissions')
            .select('*')
            .order('solved_at', { ascending: true });
        
        if (error) {
            console.error('Error fetching submissions:', error);
            return [];
        }
        
        return data || [];
    } catch (error) {
        console.error('Error in getAllSubmissions:', error);
        return [];
    }
}

// Get submissions for a specific challenge
async function getSubmissionsByChallenge(challengeId) {
    if (!supabase) {
        console.error('Supabase client not initialized');
        return [];
    }
    
    try {
        const { data, error } = await supabase
            .from('ctf_submissions')
            .select('*')
            .eq('challenge_id', challengeId)
            .order('solved_at', { ascending: true });
        
        if (error) {
            console.error('Error fetching submissions:', error);
            return [];
        }
        
        return data || [];
    } catch (error) {
        console.error('Error in getSubmissionsByChallenge:', error);
        return [];
    }
}

// Get users who completed all challenges
async function getCompletedUsers() {
    if (!supabase) {
        console.error('Supabase client not initialized');
        return [];
    }
    
    try {
        // Get all submissions grouped by username
        const { data, error } = await supabase
            .from('ctf_submissions')
            .select('username, challenge_id, solved_at')
            .order('solved_at', { ascending: true });
        
        if (error) {
            console.error('Error fetching completed users:', error);
            return [];
        }
        
        // Group by username and check who has all 3 challenges
        const userChallenges = {};
        data.forEach(submission => {
            if (!userChallenges[submission.username]) {
                userChallenges[submission.username] = {
                    username: submission.username,
                    challenges: new Set(),
                    firstSolved: null,
                    lastSolved: null
                };
            }
            userChallenges[submission.username].challenges.add(submission.challenge_id);
            
            const solvedTime = new Date(submission.solved_at);
            if (!userChallenges[submission.username].firstSolved || 
                solvedTime < userChallenges[submission.username].firstSolved) {
                userChallenges[submission.username].firstSolved = solvedTime;
            }
            if (!userChallenges[submission.username].lastSolved || 
                solvedTime > userChallenges[submission.username].lastSolved) {
                userChallenges[submission.username].lastSolved = solvedTime;
            }
        });
        
        // Filter users who completed all 3 challenges
        const completed = Object.values(userChallenges)
            .filter(user => user.challenges.size === 3)
            .map(user => ({
                username: user.username,
                completedAt: user.lastSolved,
                firstSolved: user.firstSolved
            }))
            .sort((a, b) => a.completedAt - b.completedAt);
        
        return completed;
    } catch (error) {
        console.error('Error in getCompletedUsers:', error);
        return [];
    }
}

// Display dashboard results with tabs
async function displayDashboard() {
    const resultsBody = document.getElementById('results-body');
    const totalSolvedEl = document.getElementById('total-solved');
    
    if (!resultsBody) return;
    
    // Get all submissions
    const allSubmissions = await getAllSubmissions();
    
    // Update total solved count
    if (totalSolvedEl) {
        totalSolvedEl.textContent = allSubmissions.length;
    }
    
    // Display in current active tab
    const activeTab = document.querySelector('.tab-button.active');
    if (activeTab) {
        const tabId = activeTab.dataset.tab;
        await displayTabContent(tabId);
    } else {
        // Default to challenge 1
        await displayTabContent('challenge1');
    }
}

// Display content for a specific tab
async function displayTabContent(tabId) {
    const resultsBody = document.getElementById('results-body');
    if (!resultsBody) return;
    
    resultsBody.innerHTML = '';
    
    let data = [];
    let columns = ['الترتيب', 'اسم المستخدم', 'وقت الحل'];
    
    if (tabId.startsWith('challenge')) {
        const challengeId = parseInt(tabId.replace('challenge', ''));
        data = await getSubmissionsByChallenge(challengeId);
        
        const challengeNames = {
            1: 'التحدي الأول: البحث في الكود المصدري',
            2: 'التحدي الثاني: فك التشفير',
            3: 'التحدي الثالث: إخفاء المعلومات'
        };
        
        // Display results
        if (data.length === 0) {
            resultsBody.innerHTML = `<tr><td colspan="3" class="no-results">لا توجد نتائج بعد - كن أول من يحل هذا التحدي!</td></tr>`;
        } else {
            data.forEach((submission, index) => {
                const row = document.createElement('tr');
                const date = new Date(submission.solved_at);
                const timeString = date.toLocaleString('ar-SA', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });
                
                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td><strong>${submission.username}</strong></td>
                    <td>${timeString}</td>
                `;
                resultsBody.appendChild(row);
            });
        }
    } else if (tabId === 'completed') {
        data = await getCompletedUsers();
        columns = ['الترتيب', 'اسم المستخدم', 'وقت الإكمال'];
        
        if (data.length === 0) {
            resultsBody.innerHTML = `<tr><td colspan="3" class="no-results">لا يوجد أحد أكمل جميع التحديات بعد!</td></tr>`;
        } else {
            data.forEach((user, index) => {
                const row = document.createElement('tr');
                const date = new Date(user.completedAt);
                const timeString = date.toLocaleString('ar-SA', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });
                
                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td><strong>${user.username}</strong></td>
                    <td>${timeString}</td>
                `;
                resultsBody.appendChild(row);
            });
        }
    }
}

// Switch tabs
async function switchTab(tabId) {
    // Update active tab button
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
    
    // Update table header
    const thead = document.querySelector('.results-table thead tr');
    if (tabId.startsWith('challenge')) {
        thead.innerHTML = `
            <th>الترتيب</th>
            <th>اسم المستخدم</th>
            <th>وقت الحل</th>
        `;
    } else if (tabId === 'completed') {
        thead.innerHTML = `
            <th>الترتيب</th>
            <th>اسم المستخدم</th>
            <th>وقت الإكمال</th>
        `;
    }
    
    // Display tab content
    await displayTabContent(tabId);
}

// Subscribe to real-time updates
function subscribeToUpdates() {
    if (!supabase) {
        console.error('Supabase client not initialized');
        return null;
    }
    
    try {
        const channel = supabase
            .channel('ctf_submissions_changes')
            .on('postgres_changes', 
                { event: '*', schema: 'public', table: 'ctf_submissions' },
                async (payload) => {
                    console.log('Change received!', payload);
                    // Refresh dashboard
                    if (typeof displayDashboard === 'function') {
                        await displayDashboard();
                    }
                }
            )
            .subscribe();
        
        return channel;
    } catch (error) {
        console.error('Error subscribing to updates:', error);
        return null;
    }
}

// Reset all results
async function resetResults() {
    if (!confirm('⚠️ هل أنت متأكد من تصفير جميع النتائج؟ هذا الإجراء لا يمكن التراجع عنه.')) {
        return;
    }
    
    if (!supabase) {
        alert('❌ Supabase غير متصل. يرجى تحديث الصفحة.');
        return;
    }
    
    try {
        // Delete all submissions
        const { error } = await supabase
            .from('ctf_submissions')
            .delete()
            .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all
        
        if (error) {
            console.error('Error resetting results:', error);
            alert('❌ حدث خطأ في تصفير النتائج');
            return;
        }
        
        alert('✅ تم تصفير النتائج بنجاح!');
        
        // Reload dashboard
        if (typeof displayDashboard === 'function') {
            await displayDashboard();
        }
        
        // If on index page, reload to update status badges
        if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
            window.location.reload();
        }
    } catch (error) {
        console.error('Error in resetResults:', error);
        alert('❌ حدث خطأ في تصفير النتائج');
    }
}
