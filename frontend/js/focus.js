/**
 * PlayPulse - Focus Tracker Game
 * Tests sustained attention by tracking a moving target
 */

// Game Configuration
// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const FOCUS_CONFIG = {
    gameDuration: difficulty === 1 ? 15000 : (difficulty === 2 ? 30000 : 45000),
    targetSpeed: difficulty === 1 ? 1.5 : (difficulty === 2 ? 2.5 : 4),
    trackingRadius: difficulty === 1 ? 70 : (difficulty === 2 ? 50 : 40),
    distractorInterval: difficulty === 1 ? 8000 : (difficulty === 2 ? 4000 : 2000),
    distractorDuration: 2500,
    samplingRate: 100,
    difficulty: difficulty
};

// Game State
const focusState = {
    sessionId: null,
    childId: null,
    isTracking: false,
    isPlaying: false,
    startTime: null,
    timeRemaining: FOCUS_CONFIG.gameDuration,
    targetX: 0,
    targetY: 0,
    targetVX: 3,
    targetVY: 2,
    fingerX: 0,
    fingerY: 0,
    trackingSamples: 0,
    onTargetSamples: 0,
    distractorCount: 0,
    distractorLosses: 0, // times lost tracking when distractor appeared
    score: 0,
    animationId: null,
    distractorTimer: null,
    samplingTimer: null,
    gameTimer: null,
};

// DOM Elements
let arena, targetBall, fingerIndicator, instruction;
let timeDisplay, focusDisplay, accuracyDisplay, distractionsDisplay, scoreDisplay;

// Initialize game
async function initGame() {
    // Get DOM elements
    arena = document.getElementById('gameArena');
    targetBall = document.getElementById('targetBall');
    fingerIndicator = document.getElementById('fingerIndicator');
    instruction = document.getElementById('instruction');
    timeDisplay = document.getElementById('timeDisplay');
    focusDisplay = document.getElementById('focusDisplay');
    accuracyDisplay = document.getElementById('accuracyDisplay');
    distractionsDisplay = document.getElementById('distractionsDisplay');
    scoreDisplay = document.getElementById('scoreDisplay');

    // Get child ID
    focusState.childId = localStorage.getItem('playpulse_child_id');

    if (!focusState.childId) {
        showError('No child selected. Please go back and select a child.');
        return;
    }

    // Create session
    try {
        const response = await window.PlayPulseAPI.createSession(focusState.childId, 'focus_tracker');
        focusState.sessionId = response.session_id;
        window.PlayPulseAPI.setSession(focusState.sessionId);

        // Log game start
        logFocusEvent('game_start', {
            duration_ms: FOCUS_CONFIG.gameDuration,
            config: FOCUS_CONFIG
        }, null);

        // Show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

        // Setup touch/mouse handlers
        setupInputHandlers();

        // Position target in center
        const rect = arena.getBoundingClientRect();
        focusState.targetX = rect.width / 2 - 30;
        focusState.targetY = rect.height / 2 - 30;
        updateTargetPosition();

        // Show start instruction
        instruction.textContent = 'Touch the green ball to start!';

        // Wait for first touch on target
        targetBall.addEventListener('pointerdown', startGame, { once: true });

    } catch (error) {
        console.error('Failed to create session:', error);
        showError('Failed to connect to game server.');
    }
}

// Setup input handlers
function setupInputHandlers() {
    arena.addEventListener('pointerdown', handlePointerDown);
    arena.addEventListener('pointermove', handlePointerMove);
    arena.addEventListener('pointerup', handlePointerUp);
    arena.addEventListener('pointerleave', handlePointerUp);
}

// Handle pointer down
function handlePointerDown(e) {
    e.preventDefault();
    focusState.isTracking = true;
    updateFingerPosition(e);
    fingerIndicator.classList.remove('hidden');
}

// Handle pointer move
function handlePointerMove(e) {
    if (!focusState.isTracking) return;
    e.preventDefault();
    updateFingerPosition(e);
}

// Handle pointer up
function handlePointerUp(e) {
    focusState.isTracking = false;
    fingerIndicator.classList.add('hidden');
    fingerIndicator.classList.remove('tracking');
}

// Update finger indicator position
function updateFingerPosition(e) {
    const rect = arena.getBoundingClientRect();
    focusState.fingerX = e.clientX - rect.left;
    focusState.fingerY = e.clientY - rect.top;

    fingerIndicator.style.left = `${focusState.fingerX}px`;
    fingerIndicator.style.top = `${focusState.fingerY}px`;

    // Check if on target
    if (isOnTarget()) {
        fingerIndicator.classList.add('tracking');
    } else {
        fingerIndicator.classList.remove('tracking');
    }
}

// Check if finger is on target
function isOnTarget() {
    const targetCenterX = focusState.targetX + 30;
    const targetCenterY = focusState.targetY + 30;

    const dx = focusState.fingerX - targetCenterX;
    const dy = focusState.fingerY - targetCenterY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance <= FOCUS_CONFIG.trackingRadius && focusState.isTracking;
}

// Start the game
function startGame() {
    if (focusState.isPlaying) return;

    focusState.isPlaying = true;
    focusState.startTime = Date.now();

    instruction.textContent = 'Keep tracking the ball!';
    targetBall.classList.add('active');

    // Start movement animation
    focusState.animationId = requestAnimationFrame(gameLoop);

    // Start sampling for focus %
    focusState.samplingTimer = setInterval(sampleTracking, FOCUS_CONFIG.samplingRate);

    // Start spawning distractors
    focusState.distractorTimer = setInterval(spawnDistractor, FOCUS_CONFIG.distractorInterval);

    // Start countdown
    focusState.gameTimer = setInterval(updateTimer, 100);

    logFocusEvent('tracking_start', {}, null);
}

// Main game loop
function gameLoop() {
    if (!focusState.isPlaying) return;

    moveTarget();
    updateTargetPosition();

    focusState.animationId = requestAnimationFrame(gameLoop);
}

// Move target with bouncing
function moveTarget() {
    const rect = arena.getBoundingClientRect();
    const maxX = rect.width - 60;
    const maxY = rect.height - 60;

    // Move
    focusState.targetX += focusState.targetVX;
    focusState.targetY += focusState.targetVY;

    // Bounce off walls
    if (focusState.targetX <= 0 || focusState.targetX >= maxX) {
        focusState.targetVX *= -1;
        focusState.targetX = Math.max(0, Math.min(focusState.targetX, maxX));

        // Slight random angle change
        focusState.targetVY += (Math.random() - 0.5) * 1;
    }

    if (focusState.targetY <= 0 || focusState.targetY >= maxY) {
        focusState.targetVY *= -1;
        focusState.targetY = Math.max(0, Math.min(focusState.targetY, maxY));

        focusState.targetVX += (Math.random() - 0.5) * 1;
    }

    // Clamp speeds
    const maxSpeed = 5;
    focusState.targetVX = Math.max(-maxSpeed, Math.min(maxSpeed, focusState.targetVX));
    focusState.targetVY = Math.max(-maxSpeed, Math.min(maxSpeed, focusState.targetVY));
}

// Update target DOM position
function updateTargetPosition() {
    targetBall.style.left = `${focusState.targetX}px`;
    targetBall.style.top = `${focusState.targetY}px`;
}

// Sample tracking state
function sampleTracking() {
    focusState.trackingSamples++;

    if (isOnTarget()) {
        focusState.onTargetSamples++;
        focusState.score += 1;
    }

    updateStats();
}

// Spawn distractor
function spawnDistractor() {
    if (!focusState.isPlaying) return;

    const rect = arena.getBoundingClientRect();
    const wasOnTarget = isOnTarget();

    // Create distractor element
    const distractor = document.createElement('div');
    distractor.className = 'distractor';
    distractor.style.left = `${Math.random() * (rect.width - 40)}px`;
    distractor.style.top = `${Math.random() * (rect.height - 40)}px`;

    arena.appendChild(distractor);
    focusState.distractorCount++;

    logFocusEvent('distractor_shown', {
        distractor_number: focusState.distractorCount,
        was_tracking: wasOnTarget
    }, null);

    // Remove after duration
    setTimeout(() => {
        distractor.remove();

        // Check if tracking was lost during distraction
        const stillOnTarget = isOnTarget();
        if (wasOnTarget && !stillOnTarget) {
            focusState.distractorLosses++;
            logFocusEvent('distractor_loss', {
                distractor_number: focusState.distractorCount
            }, null);
        }
    }, FOCUS_CONFIG.distractorDuration);

    updateStats();
}

// Update timer display
function updateTimer() {
    const elapsed = Date.now() - focusState.startTime;
    const remaining = Math.max(0, FOCUS_CONFIG.gameDuration - elapsed);

    const seconds = Math.ceil(remaining / 1000);
    timeDisplay.textContent = `0:${String(seconds).padStart(2, '0')}`;

    if (remaining <= 0) {
        endGame();
    }
}

// Update stats display
function updateStats() {
    const focusPercent = focusState.trackingSamples > 0
        ? Math.round((focusState.onTargetSamples / focusState.trackingSamples) * 100)
        : 100;

    focusDisplay.textContent = `${focusPercent}%`;
    accuracyDisplay.textContent = `${focusPercent}%`;
    distractionsDisplay.textContent = focusState.distractorCount;
    scoreDisplay.textContent = focusState.score;

    // Color code focus
    if (focusPercent >= 80) {
        focusDisplay.className = 'text-2xl font-bold text-green-400';
    } else if (focusPercent >= 50) {
        focusDisplay.className = 'text-2xl font-bold text-yellow-400';
    } else {
        focusDisplay.className = 'text-2xl font-bold text-red-400';
    }
}

// End game
async function endGame() {
    focusState.isPlaying = false;

    // Stop all timers
    cancelAnimationFrame(focusState.animationId);
    clearInterval(focusState.samplingTimer);
    clearInterval(focusState.distractorTimer);
    clearInterval(focusState.gameTimer);

    const focusPercent = focusState.trackingSamples > 0
        ? Math.round((focusState.onTargetSamples / focusState.trackingSamples) * 100)
        : 0;

    logFocusEvent('game_end', {
        duration_ms: FOCUS_CONFIG.gameDuration,
        focus_percent: focusPercent,
        total_samples: focusState.trackingSamples,
        on_target_samples: focusState.onTargetSamples,
        distractor_count: focusState.distractorCount,
        distractor_losses: focusState.distractorLosses,
        final_score: focusState.score,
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
        window.showCelebration(focusState.score, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${focusState.score}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${focusState.score}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// Log event
function logFocusEvent(eventType, eventData, reactionTimeMs) {
    if (!focusState.sessionId) return;

    // Correct API format: logEvent(eventType, payload, trialId)
    window.PlayPulseAPI.logEvent(eventType, {
        ...eventData,
        reaction_time_ms: reactionTimeMs
    }, null);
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
    if (focusState.sessionId && focusState.isPlaying) {
        logFocusEvent('game_abandoned', {
            reason: 'page_unload'
        }, null);
        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game when DOM ready
document.addEventListener('DOMContentLoaded', initGame);
