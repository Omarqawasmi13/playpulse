/**
 * PlayPulse - Reaction Time Game
 * Measures reaction speed, consistency, and impulse control
 */

// Game Configuration
// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const REACTION_CONFIG = {
    totalRounds: difficulty === 1 ? 5 : (difficulty === 2 ? 10 : 15),
    minWaitTime: difficulty === 1 ? 1500 : (difficulty === 2 ? 1000 : 500),
    maxWaitTime: difficulty === 1 ? 4000 : (difficulty === 2 ? 3000 : 2000),
    greenProbability: difficulty === 1 ? 0.9 : 0.75, // Easier = mostly green
    targetDuration: difficulty === 1 ? 5000 : (difficulty === 2 ? 3000 : 2000),
    difficulty: difficulty
};

// Game State
const reactionState = {
    sessionId: null,
    childId: null,
    currentRound: 0,
    phase: 'waiting', // waiting, ready, target, result
    targetType: null, // 'green' or 'red'
    targetAppearTime: null,
    reactionTimes: [],
    correctCount: 0,
    errorCount: 0,
    falseStarts: 0,
    impulseErrors: 0,
    bestTime: null,
    waitTimeout: null,
    targetTimeout: null,
};

// DOM Elements
let targetArea, targetCircle, targetText, feedbackText, feedbackDetail;
let roundDisplay, avgTimeDisplay, bestTimeDisplay, correctCountDisplay, errorCountDisplay;

// Initialize game
async function initGame() {
    // Get DOM elements
    targetArea = document.getElementById('targetArea');
    targetCircle = document.getElementById('targetCircle');
    targetText = document.getElementById('targetText');
    feedbackText = document.getElementById('feedbackText');
    feedbackDetail = document.getElementById('feedbackDetail');
    roundDisplay = document.getElementById('roundDisplay');
    avgTimeDisplay = document.getElementById('avgTimeDisplay');
    bestTimeDisplay = document.getElementById('bestTime');
    correctCountDisplay = document.getElementById('correctCount');
    errorCountDisplay = document.getElementById('errorCount');

    // Get child ID
    reactionState.childId = localStorage.getItem('playpulse_child_id');

    if (!reactionState.childId) {
        showError('No child selected. Please go back and select a child.');
        return;
    }

    // Create session
    try {
        const response = await window.PlayPulseAPI.createSession(reactionState.childId, 'reaction_time');
        reactionState.sessionId = response.session_id;
        window.PlayPulseAPI.setSession(reactionState.sessionId);

        // Log game start
        logReactionEvent('game_start', {
            total_rounds: REACTION_CONFIG.totalRounds,
            config: REACTION_CONFIG
        }, null);

        // Show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

        // Setup click handler
        targetArea.addEventListener('click', handleTap);
        targetArea.addEventListener('touchstart', (e) => {
            e.preventDefault();
            handleTap();
        });

        // Start first round
        startRound();

    } catch (error) {
        console.error('Failed to create session:', error);
        showError('Failed to connect to game server.');
    }
}

// Log event
function logReactionEvent(eventType, eventData, reactionTimeMs) {
    if (!reactionState.sessionId) return;

    // Correct API format: logEvent(eventType, payload, trialId)
    window.PlayPulseAPI.logEvent(eventType, {
        ...eventData,
        reaction_time_ms: reactionTimeMs,
        trial_number: reactionState.currentRound
    }, `round_${reactionState.currentRound}`);
}

// Start a round
function startRound() {
    reactionState.currentRound++;
    reactionState.phase = 'waiting';
    reactionState.targetType = null;
    reactionState.targetAppearTime = null;

    // Update display
    updateDisplay();

    // Set waiting state
    targetCircle.className = 'target-circle w-48 h-48 rounded-full flex items-center justify-center bg-gray-700';
    targetText.textContent = 'Wait...';
    feedbackText.textContent = '';
    feedbackDetail.textContent = '';

    // Random wait time
    const waitTime = REACTION_CONFIG.minWaitTime +
        Math.random() * (REACTION_CONFIG.maxWaitTime - REACTION_CONFIG.minWaitTime);

    reactionState.waitTimeout = setTimeout(() => {
        showTarget();
    }, waitTime);
}

// Show target
function showTarget() {
    reactionState.phase = 'target';

    // Decide green or red
    reactionState.targetType = Math.random() < REACTION_CONFIG.greenProbability ? 'green' : 'red';
    reactionState.targetAppearTime = performance.now();

    // Update visual
    if (reactionState.targetType === 'green') {
        targetCircle.className = 'target-circle w-48 h-48 rounded-full flex items-center justify-center bg-green-500 pop-in';
        targetText.textContent = 'TAP!';
    } else {
        targetCircle.className = 'target-circle w-48 h-48 rounded-full flex items-center justify-center bg-red-500 pop-in';
        targetText.textContent = "DON'T TAP!";
    }

    // Log target appearance
    logReactionEvent('target_shown', {
        target_type: reactionState.targetType,
        round: reactionState.currentRound
    }, null);

    // Play beep sound
    if (window.SoundManager) {
        window.SoundManager.play('beep');
    }

    // Auto-timeout if no response
    reactionState.targetTimeout = setTimeout(() => {
        handleTimeout();
    }, REACTION_CONFIG.targetDuration);
}

// Handle tap
function handleTap() {
    const now = performance.now();

    if (reactionState.phase === 'waiting') {
        // False start - tapped too early!
        clearTimeout(reactionState.waitTimeout);
        reactionState.falseStarts++;
        reactionState.errorCount++;

        logReactionEvent('false_start', {
            round: reactionState.currentRound,
            is_correct: false
        }, null);

        showFeedback('Too Early! ⚠️', 'Wait for the circle to appear', 'text-yellow-400');
        if (window.SoundManager) window.SoundManager.play('error');

        setTimeout(() => nextRoundOrEnd(), 1500);
        reactionState.phase = 'result';
        return;
    }

    if (reactionState.phase === 'target') {
        clearTimeout(reactionState.targetTimeout);
        const reactionTime = Math.round(now - reactionState.targetAppearTime);

        if (reactionState.targetType === 'green') {
            // Correct tap on green!
            reactionState.correctCount++;
            reactionState.reactionTimes.push(reactionTime);

            if (!reactionState.bestTime || reactionTime < reactionState.bestTime) {
                reactionState.bestTime = reactionTime;
            }

            logReactionEvent('correct_tap', {
                target_type: 'green',
                round: reactionState.currentRound,
                is_correct: true
            }, reactionTime);

            showFeedback(`${reactionTime}ms ⚡`, 'Great reaction!', 'text-green-400');
            if (window.SoundManager) window.SoundManager.play('success');
        } else {
            // Impulse error - tapped on red!
            reactionState.impulseErrors++;
            reactionState.errorCount++;

            logReactionEvent('impulse_error', {
                target_type: 'red',
                round: reactionState.currentRound,
                reaction_time_ms: reactionTime,
                is_correct: false
            }, reactionTime);

            showFeedback('Oops! ❌', "Don't tap on red!", 'text-red-400');
            if (window.SoundManager) window.SoundManager.play('error');
        }

        reactionState.phase = 'result';
        targetCircle.className = 'target-circle w-48 h-48 rounded-full flex items-center justify-center bg-gray-700';
        targetText.textContent = '';

        setTimeout(() => nextRoundOrEnd(), 1500);
    }
}

// Handle timeout (no tap)
function handleTimeout() {
    if (reactionState.phase !== 'target') return;

    if (reactionState.targetType === 'green') {
        // Missed green - counts as error
        reactionState.errorCount++;

        logReactionEvent('missed_target', {
            target_type: 'green',
            round: reactionState.currentRound,
            is_correct: false
        }, null);

        showFeedback('Too Slow! 🐢', 'Try to tap faster', 'text-yellow-400');
    } else {
        // Correctly ignored red
        reactionState.correctCount++;

        logReactionEvent('correct_ignore', {
            target_type: 'red',
            round: reactionState.currentRound,
            is_correct: true
        }, null);

        showFeedback('Good! ✓', 'You ignored the red', 'text-green-400');
    }

    reactionState.phase = 'result';
    targetCircle.className = 'target-circle w-48 h-48 rounded-full flex items-center justify-center bg-gray-700';
    targetText.textContent = '';

    setTimeout(() => nextRoundOrEnd(), 1500);
}

// Show feedback
function showFeedback(main, detail, colorClass) {
    feedbackText.textContent = main;
    feedbackText.className = `text-2xl font-bold ${colorClass}`;
    feedbackDetail.textContent = detail;
}

// Next round or end game
function nextRoundOrEnd() {
    updateDisplay();

    if (reactionState.currentRound >= REACTION_CONFIG.totalRounds) {
        endGame();
    } else {
        startRound();
    }
}

// Update display
function updateDisplay() {
    roundDisplay.textContent = `${reactionState.currentRound}/${REACTION_CONFIG.totalRounds}`;

    if (reactionState.reactionTimes.length > 0) {
        const avg = Math.round(reactionState.reactionTimes.reduce((a, b) => a + b, 0) / reactionState.reactionTimes.length);
        avgTimeDisplay.textContent = `${avg}ms`;
    }

    if (reactionState.bestTime) {
        bestTimeDisplay.textContent = `${reactionState.bestTime}ms`;
    }

    correctCountDisplay.textContent = reactionState.correctCount;
    errorCountDisplay.textContent = reactionState.errorCount;
}

// End game
async function endGame() {
    const avgTime = reactionState.reactionTimes.length > 0
        ? Math.round(reactionState.reactionTimes.reduce((a, b) => a + b, 0) / reactionState.reactionTimes.length)
        : null;

    // Calculate variability (standard deviation)
    let variability = null;
    if (reactionState.reactionTimes.length > 1) {
        const mean = avgTime;
        const squaredDiffs = reactionState.reactionTimes.map(t => Math.pow(t - mean, 2));
        variability = Math.round(Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / squaredDiffs.length));
    }

    logReactionEvent('game_end', {
        total_rounds: REACTION_CONFIG.totalRounds,
        correct_count: reactionState.correctCount,
        error_count: reactionState.errorCount,
        false_starts: reactionState.falseStarts,
        impulse_errors: reactionState.impulseErrors,
        avg_reaction_time: avgTime,
        best_reaction_time: reactionState.bestTime,
        reaction_time_variability: variability,
        completed: true
    }, null);

    // Flush events
    await window.PlayPulseAPI.eventQueue.flush();

    // Close session
    try {
        await window.PlayPulseAPI.closeSession();
    } catch (error) {
        console.error('Failed to close session:', error);
    }

    // Show celebration
    if (window.showCelebration) {
        window.showCelebration(reactionState.correctCount, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${reactionState.correctCount}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${reactionState.correctCount}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// Show error
function showError(message) {
    document.getElementById('loadingScreen').innerHTML = `
        <div class="text-center">
            <div class="text-red-400 text-6xl mb-4">⚠️</div>
            <h2 class="text-2xl font-bold mb-2">Error</h2>
            <p class="text-white/60 mb-4">${message}</p>
            <a href="/play" class="inline-block px-6 py-3 bg-game-accent rounded-xl font-semibold hover:opacity-90 transition">Go Back</a>
        </div>
    `;
}

// Handle page unload
window.addEventListener('beforeunload', async () => {
    if (reactionState.sessionId && reactionState.currentRound < REACTION_CONFIG.totalRounds) {
        logReactionEvent('game_abandoned', {
            rounds_completed: reactionState.currentRound,
            reason: 'page_unload'
        }, null);
        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game when DOM ready
document.addEventListener('DOMContentLoaded', initGame);
