/**
 * PlayPulse - Shape Matcher Game
 * Cognitive game for behavioral observation
 */

// =========================================
// Game Configuration
// =========================================

// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const GAME_CONFIG = {
    gameId: 'shape_matcher',
    totalTrials: difficulty === 1 ? 10 : (difficulty === 2 ? 15 : 20),
    timeLimit: difficulty === 1 ? 8000 : (difficulty === 2 ? 5000 : 3000), // Easier time limit for diff 1
    timerUpdateInterval: 50,
    shapes: ['circle', 'square', 'triangle', 'diamond', 'hexagon', 'star'],
    colors: ['#e94560', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'],
    feedbackDuration: 800,
    difficulty: difficulty
};

// =========================================
// Game State
// =========================================

let gameState = {
    currentTrial: 0,
    score: 0,
    correctAnswers: 0,
    events: [],
    trialResults: [],
    timerInterval: null,
    timeRemaining: GAME_CONFIG.timeLimit,
    trialStartTime: null,
    stimulusShownTime: null,
    isWaitingForResponse: false,
    selectedOption: null,
    decisionChanges: 0,
    currentTarget: null,
    currentOptions: [],
    correctOptionIndex: null,
    sessionId: null,
};

// =========================================
// Shape Rendering
// =========================================

function renderShape(shape, color, size = 80) {
    const halfSize = size / 2;
    let svg = '';

    switch (shape) {
        case 'circle':
            svg = `<circle cx="${halfSize}" cy="${halfSize}" r="${halfSize - 5}" fill="${color}" />`;
            break;
        case 'square':
            svg = `<rect x="5" y="5" width="${size - 10}" height="${size - 10}" fill="${color}" rx="8" />`;
            break;
        case 'triangle':
            const triPoints = `${halfSize},5 ${size - 5},${size - 5} 5,${size - 5}`;
            svg = `<polygon points="${triPoints}" fill="${color}" />`;
            break;
        case 'diamond':
            const diamondPoints = `${halfSize},5 ${size - 5},${halfSize} ${halfSize},${size - 5} 5,${halfSize}`;
            svg = `<polygon points="${diamondPoints}" fill="${color}" />`;
            break;
        case 'hexagon':
            const hexPoints = [];
            for (let i = 0; i < 6; i++) {
                const angle = (Math.PI / 3) * i - Math.PI / 2;
                const x = halfSize + (halfSize - 5) * Math.cos(angle);
                const y = halfSize + (halfSize - 5) * Math.sin(angle);
                hexPoints.push(`${x},${y}`);
            }
            svg = `<polygon points="${hexPoints.join(' ')}" fill="${color}" />`;
            break;
        case 'star':
            const starPoints = [];
            for (let i = 0; i < 10; i++) {
                const angle = (Math.PI / 5) * i - Math.PI / 2;
                const radius = i % 2 === 0 ? halfSize - 5 : (halfSize - 5) * 0.4;
                const x = halfSize + radius * Math.cos(angle);
                const y = halfSize + radius * Math.sin(angle);
                starPoints.push(`${x},${y}`);
            }
            svg = `<polygon points="${starPoints.join(' ')}" fill="${color}" />`;
            break;
    }

    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${svg}</svg>`;
}

// =========================================
// Game Logic
// =========================================

function generateTrial() {
    const shapes = [...GAME_CONFIG.shapes];
    const colors = [...GAME_CONFIG.colors];

    // Pick target
    const targetShapeIndex = Math.floor(Math.random() * shapes.length);
    const targetColorIndex = Math.floor(Math.random() * colors.length);
    const targetShape = shapes[targetShapeIndex];
    const targetColor = colors[targetColorIndex];

    // Generate 4 options (1 correct, 3 distractors)
    const options = [];
    const correctIndex = Math.floor(Math.random() * 4);

    for (let i = 0; i < 4; i++) {
        if (i === correctIndex) {
            options.push({ shape: targetShape, color: targetColor, isCorrect: true });
        } else {
            // Generate distractor (different shape or color)
            let distractorShape, distractorColor;

            if (Math.random() > 0.5) {
                // Different shape, same color
                do {
                    distractorShape = shapes[Math.floor(Math.random() * shapes.length)];
                } while (distractorShape === targetShape);
                distractorColor = targetColor;
            } else {
                // Same shape, different color
                distractorShape = targetShape;
                do {
                    distractorColor = colors[Math.floor(Math.random() * colors.length)];
                } while (distractorColor === targetColor);
            }

            options.push({ shape: distractorShape, color: distractorColor, isCorrect: false });
        }
    }

    return {
        target: { shape: targetShape, color: targetColor },
        options: options,
        correctIndex: correctIndex
    };
}

function startTrial() {
    gameState.currentTrial++;
    gameState.decisionChanges = 0;
    gameState.selectedOption = null;
    gameState.isWaitingForResponse = true;
    gameState.timeRemaining = GAME_CONFIG.timeLimit;

    const trialId = `trial_${String(gameState.currentTrial).padStart(3, '0')}`;

    // Log trial start
    logGameEvent('trial_start', {
        trial_number: gameState.currentTrial,
        difficulty: 'normal'
    }, trialId);

    gameState.trialStartTime = Date.now();

    // Generate trial
    const trial = generateTrial();
    gameState.currentTarget = trial.target;
    gameState.currentOptions = trial.options;
    gameState.correctOptionIndex = trial.correctIndex;

    // Render target
    const targetEl = document.getElementById('targetShape');
    targetEl.innerHTML = renderShape(trial.target.shape, trial.target.color, 100);
    targetEl.classList.add('animate-pop');

    // Log stimulus shown
    gameState.stimulusShownTime = Date.now();
    logGameEvent('stimulus_shown', {
        stimulus_type: 'shape',
        stimulus_id: `${trial.target.shape}_${trial.target.color}`,
        options: trial.options.map(o => `${o.shape}_${o.color}`)
    }, trialId);

    // Render options
    const optionsGrid = document.getElementById('optionsGrid');
    optionsGrid.innerHTML = '';

    trial.options.forEach((option, index) => {
        const optionEl = document.createElement('div');
        optionEl.className = 'shape-option bg-game-card border-2 border-white/10 rounded-2xl p-6 cursor-pointer flex items-center justify-center';
        optionEl.dataset.index = index;
        optionEl.innerHTML = renderShape(option.shape, option.color, 80);

        // Event listeners
        optionEl.addEventListener('mouseenter', () => handleOptionHover(index, trialId));
        optionEl.addEventListener('click', () => handleOptionSelect(index, trialId));

        optionsGrid.appendChild(optionEl);
    });

    // Update UI
    updateTrialDisplay();
    updateProgressDots();

    // Start timer
    startTimer(trialId);

    // Hide feedback
    document.getElementById('feedbackMessage').classList.add('hidden');
}

function startTimer(trialId) {
    const timerBar = document.getElementById('timerBar');
    const startTime = Date.now();

    gameState.timerInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        gameState.timeRemaining = Math.max(0, GAME_CONFIG.timeLimit - elapsed);

        const percent = (gameState.timeRemaining / GAME_CONFIG.timeLimit) * 100;
        timerBar.style.width = `${percent}%`;

        if (gameState.timeRemaining <= 0) {
            handleTimeout(trialId);
        }
    }, GAME_CONFIG.timerUpdateInterval);
}

function stopTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
}

function handleOptionHover(index, trialId) {
    if (!gameState.isWaitingForResponse) return;

    const hoverTime = Date.now() - gameState.stimulusShownTime;

    logGameEvent('option_hover', {
        option_id: String.fromCharCode(65 + index), // A, B, C, D
        hover_duration_ms: 100 // Approximate
    }, trialId);
}

function handleOptionSelect(index, trialId) {
    if (!gameState.isWaitingForResponse) return;

    const responseTime = Date.now() - gameState.stimulusShownTime;
    const isCorrect = index === gameState.correctOptionIndex;

    // Check for decision change
    if (gameState.selectedOption !== null && gameState.selectedOption !== index) {
        gameState.decisionChanges++;

        logGameEvent('decision_changed', {
            from_option: String.fromCharCode(65 + gameState.selectedOption),
            to_option: String.fromCharCode(65 + index),
            change_count: gameState.decisionChanges
        }, trialId);
    }

    gameState.selectedOption = index;
    gameState.isWaitingForResponse = false;
    stopTimer();

    // Log selection
    logGameEvent('option_selected', {
        selected_option: String.fromCharCode(65 + index),
        correct_option: String.fromCharCode(65 + gameState.correctOptionIndex),
        is_correct: isCorrect,
        response_time_ms: responseTime
    }, trialId);

    // Play sound feedback
    if (window.SoundManager) {
        window.SoundManager.play(isCorrect ? 'success' : 'error');
    }

    // Update score
    if (isCorrect) {
        gameState.score += 100;
        gameState.correctAnswers++;
    }

    // Show feedback
    showFeedback(index, isCorrect, trialId);
}

function handleTimeout(trialId) {
    if (!gameState.isWaitingForResponse) return;

    gameState.isWaitingForResponse = false;
    stopTimer();

    // Play timeout sound
    if (window.SoundManager) {
        window.SoundManager.play('error');
    }

    logGameEvent('timeout', {
        allowed_time_ms: GAME_CONFIG.timeLimit,
        trial_id: trialId
    }, trialId);

    // Mark trial as timeout
    gameState.trialResults.push({ result: 'timeout', trialId });

    // Show timeout feedback
    const feedbackEl = document.getElementById('feedbackMessage');
    feedbackEl.querySelector('p').textContent = "Time's up!";
    feedbackEl.querySelector('p').className = 'text-2xl font-bold text-yellow-400';
    feedbackEl.classList.remove('hidden');

    // Update progress dot
    updateProgressDotResult('timeout');

    // Next trial after delay
    setTimeout(() => {
        proceedToNextTrial();
    }, GAME_CONFIG.feedbackDuration);
}

function showFeedback(selectedIndex, isCorrect, trialId) {
    const optionsGrid = document.getElementById('optionsGrid');
    const options = optionsGrid.children;

    // Highlight selected option
    options[selectedIndex].classList.add(isCorrect ? 'correct' : 'wrong');

    if (!isCorrect) {
        // Show correct answer
        options[gameState.correctOptionIndex].classList.add('correct');
        options[selectedIndex].classList.add('animate-shake');
    } else {
        options[selectedIndex].classList.add('animate-success');
    }

    // Show feedback message
    const feedbackEl = document.getElementById('feedbackMessage');
    feedbackEl.querySelector('p').textContent = isCorrect ? 'Correct! 🎉' : 'Not quite!';
    feedbackEl.querySelector('p').className = `text-2xl font-bold ${isCorrect ? 'text-game-correct' : 'text-game-wrong'}`;
    feedbackEl.classList.remove('hidden');

    // Log trial end
    logGameEvent('trial_end', {
        outcome: isCorrect ? 'correct' : 'incorrect',
        final_response: String.fromCharCode(65 + selectedIndex)
    }, trialId);

    // Record result
    gameState.trialResults.push({ result: isCorrect ? 'correct' : 'incorrect', trialId });

    // Update progress dot
    updateProgressDotResult(isCorrect ? 'correct' : 'incorrect');

    // Update score display
    updateScoreDisplay();

    // Next trial after delay
    setTimeout(() => {
        proceedToNextTrial();
    }, GAME_CONFIG.feedbackDuration);
}

function proceedToNextTrial() {
    if (gameState.currentTrial >= GAME_CONFIG.totalTrials) {
        endGame();
    } else {
        startTrial();
    }
}

async function endGame() {
    // Log game end
    logGameEvent('game_end', {
        total_trials: GAME_CONFIG.totalTrials,
        completed: true,
        reason: 'all_trials_completed'
    }, null);

    // Flush remaining events
    await window.PlayPulseAPI.eventQueue.flush();

    // Close session silently (analysis happens in background for parent to see)
    try {
        await window.PlayPulseAPI.closeSession();
    } catch (error) {
        console.error('Failed to close session:', error);
    }

    // Show celebration instead of report
    if (window.showCelebration) {
        window.showCelebration(gameState.score, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${gameState.score}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${gameState.score}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// =========================================
// Event Logging
// =========================================

function logGameEvent(eventType, payload, trialId) {
    window.PlayPulseAPI.eventQueue.add(eventType, payload, trialId);
}

// =========================================
// UI Updates
// =========================================

function updateScoreDisplay() {
    document.getElementById('scoreDisplay').textContent = gameState.score;
}

function updateTrialDisplay() {
    document.getElementById('trialDisplay').textContent = `${gameState.currentTrial}/${GAME_CONFIG.totalTrials}`;
}

function initProgressDots() {
    const container = document.getElementById('progressDots');
    container.innerHTML = '';

    for (let i = 0; i < GAME_CONFIG.totalTrials; i++) {
        const dot = document.createElement('div');
        dot.className = 'progress-dot w-3 h-3 rounded-full bg-white/20';
        dot.dataset.index = i;
        container.appendChild(dot);
    }
}

function updateProgressDots() {
    const dots = document.querySelectorAll('.progress-dot');

    dots.forEach((dot, index) => {
        dot.classList.remove('current');
        if (index === gameState.currentTrial - 1) {
            dot.classList.add('current');
        }
    });
}

function updateProgressDotResult(result) {
    const dots = document.querySelectorAll('.progress-dot');
    const currentDot = dots[gameState.currentTrial - 1];

    if (currentDot) {
        currentDot.classList.remove('current');
        if (result === 'correct') {
            currentDot.classList.add('completed');
        } else if (result === 'timeout') {
            currentDot.classList.add('timeout');
        } else {
            currentDot.style.backgroundColor = '#ff6b6b'; // Wrong
        }
    }
}

// =========================================
// Game Initialization
// =========================================

async function initGame() {
    try {
        // Start session
        const sessionResult = await window.PlayPulseAPI.startSession(GAME_CONFIG.gameId);

        if (!sessionResult.success) {
            throw new Error(sessionResult.error || 'Failed to start session');
        }

        gameState.sessionId = sessionResult.session_id;

        // Log game start
        logGameEvent('game_start', {
            game_version: '1.0',
            difficulty_level: 'normal'
        }, null);

        // Initialize UI
        initProgressDots();

        // Hide loading, show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

        // Start first trial after short delay
        setTimeout(() => {
            startTrial();
        }, 500);

    } catch (error) {
        console.error('Failed to initialize game:', error);

        // Show error
        const loadingScreen = document.getElementById('loadingScreen');
        loadingScreen.innerHTML = `
            <div class="text-center">
                <div class="text-red-400 text-6xl mb-4">⚠️</div>
                <h2 class="text-2xl font-bold mb-2">Connection Error</h2>
                <p class="text-white/60 mb-4">Unable to connect to the game server.</p>
                <p class="text-sm text-white/40 mb-6">Make sure the backend is running at localhost:5000</p>
                <a href="/play" class="inline-block px-6 py-3 bg-game-accent rounded-xl font-semibold hover:opacity-90 transition">Go Back</a>
            </div>
        `;
    }
}

// Handle page unload (abandonment)
window.addEventListener('beforeunload', async (e) => {
    if (gameState.isWaitingForResponse && gameState.currentTrial < GAME_CONFIG.totalTrials) {
        const trialId = `trial_${String(gameState.currentTrial).padStart(3, '0')}`;

        logGameEvent('task_abandoned', {
            trials_completed: gameState.currentTrial - 1,
            total_trials: GAME_CONFIG.totalTrials,
            time_in_game_ms: Date.now() - gameState.trialStartTime
        }, trialId);

        // Try to flush events
        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game when page loads
document.addEventListener('DOMContentLoaded', initGame);
