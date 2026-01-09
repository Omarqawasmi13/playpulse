/**
 * PlayPulse - Pattern Memory Game
 * Tests working memory with Simon-style pattern sequences
 */

// Game Configuration
// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const PATTERN_CONFIG = {
    startLength: difficulty === 1 ? 3 : (difficulty === 2 ? 4 : 5),
    maxLength: difficulty === 1 ? 6 : (difficulty === 2 ? 9 : 12),
    maxLevels: difficulty === 1 ? 4 : (difficulty === 2 ? 6 : 8),
    flashDuration: difficulty === 1 ? 700 : (difficulty === 2 ? 500 : 300),
    pauseBetweenFlash: 200,
    inputTimeout: difficulty === 1 ? 8000 : 5000,
    difficulty: difficulty
};

// Game State
const patternState = {
    sessionId: null,
    childId: null,
    level: 0,
    score: 0,
    pattern: [],
    playerInput: [],
    phase: 'idle', // idle, showing, input, result
    inputTimer: null,
    correctCount: 0,
    errorCount: 0,
    bestLevel: 0,
    hesitationTimes: [],
    lastInputTime: null,
};

// DOM Elements
let tiles, instruction, levelDisplay, scoreDisplay, progressText, progressBar;
let bestLevelDisplay, correctCountDisplay, errorCountDisplay;

// Initialize game
async function initGame() {
    // Get DOM elements
    tiles = document.querySelectorAll('.pattern-tile');
    instruction = document.getElementById('instruction');
    levelDisplay = document.getElementById('levelDisplay');
    scoreDisplay = document.getElementById('scoreDisplay');
    progressText = document.getElementById('progressText');
    progressBar = document.getElementById('progressBar');
    bestLevelDisplay = document.getElementById('bestLevel');
    correctCountDisplay = document.getElementById('correctCount');
    errorCountDisplay = document.getElementById('errorCount');

    // Get child ID
    patternState.childId = localStorage.getItem('playpulse_child_id');

    if (!patternState.childId) {
        showError('No child selected. Please go back and select a child.');
        return;
    }

    // Setup tile clicks
    tiles.forEach((tile, index) => {
        tile.addEventListener('click', () => handleTileClick(index));
        tile.disabled = true;
    });

    // Create session
    try {
        const response = await window.PlayPulseAPI.createSession(patternState.childId, 'pattern_memory');
        patternState.sessionId = response.session_id;
        window.PlayPulseAPI.setSession(patternState.sessionId);

        // Log game start
        logPatternEvent('game_start', {
            max_levels: PATTERN_CONFIG.maxLevels,
            start_length: PATTERN_CONFIG.startLength
        }, null);

        // Show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

        // Start first level after brief delay
        setTimeout(() => startLevel(), 1000);

    } catch (error) {
        console.error('Failed to create session:', error);
        showError('Failed to connect to game server.');
    }
}

// Log event
function logPatternEvent(eventType, eventData, reactionTimeMs) {
    if (!patternState.sessionId) return;

    // Correct API format: logEvent(eventType, payload, trialId)
    window.PlayPulseAPI.logEvent(eventType, {
        ...eventData,
        reaction_time_ms: reactionTimeMs,
        level: patternState.level
    }, `level_${patternState.level}`);
}

// Start a new level
function startLevel() {
    patternState.level++;
    patternState.playerInput = [];
    patternState.phase = 'showing';
    patternState.hesitationTimes = [];

    const patternLength = PATTERN_CONFIG.startLength + patternState.level - 1;

    // Generate pattern
    patternState.pattern = [];
    for (let i = 0; i < patternLength; i++) {
        patternState.pattern.push(Math.floor(Math.random() * 9));
    }

    updateDisplay();
    instruction.textContent = 'Watch the pattern...';

    // Disable tiles during showing
    tiles.forEach(t => t.disabled = true);

    logPatternEvent('level_start', {
        level: patternState.level,
        pattern_length: patternLength,
        pattern: patternState.pattern
    }, null);

    // Show pattern
    showPattern();
}

// Show the pattern with flashing tiles
async function showPattern() {
    await sleep(500);

    for (let i = 0; i < patternState.pattern.length; i++) {
        const tileIndex = patternState.pattern[i];
        await flashTile(tileIndex);
        await sleep(PATTERN_CONFIG.pauseBetweenFlash);
    }

    // Now player's turn
    patternState.phase = 'input';
    patternState.lastInputTime = performance.now();
    instruction.textContent = 'Your turn! Repeat the pattern';

    // Enable tiles
    tiles.forEach(t => t.disabled = false);

    // Start input timeout
    resetInputTimer();
}

// Flash a tile
function flashTile(index) {
    return new Promise(resolve => {
        const tile = tiles[index];
        tile.classList.add('active');

        // Play tile tone
        if (window.SoundManager) {
            window.SoundManager.play(`tile${index % 4}`);
        }

        setTimeout(() => {
            tile.classList.remove('active');
            resolve();
        }, PATTERN_CONFIG.flashDuration);
    });
}

// Handle tile click
function handleTileClick(index) {
    if (patternState.phase !== 'input') return;

    const now = performance.now();
    const hesitationTime = Math.round(now - patternState.lastInputTime);
    patternState.hesitationTimes.push(hesitationTime);
    patternState.lastInputTime = now;

    resetInputTimer();

    // Flash the clicked tile briefly
    tiles[index].classList.add('active');

    // Play tile tone on click
    if (window.SoundManager) {
        window.SoundManager.play(`tile${index % 4}`);
    }

    setTimeout(() => tiles[index].classList.remove('active'), 150);

    // Add to player input
    patternState.playerInput.push(index);

    // Check if correct so far
    const inputIndex = patternState.playerInput.length - 1;
    const isCorrect = patternState.pattern[inputIndex] === index;

    logPatternEvent('tile_tap', {
        tile_index: index,
        expected_index: patternState.pattern[inputIndex],
        input_position: inputIndex + 1,
        is_correct: isCorrect,
        hesitation_ms: hesitationTime
    }, hesitationTime);

    updateProgress();

    if (!isCorrect) {
        // Wrong tile - level failed
        handleLevelFail('wrong_tile');
        return;
    }

    // Check if pattern complete
    if (patternState.playerInput.length === patternState.pattern.length) {
        handleLevelComplete();
    }
}

// Handle level completion
function handleLevelComplete() {
    clearTimeout(patternState.inputTimer);
    patternState.phase = 'result';
    patternState.correctCount++;
    patternState.score += patternState.pattern.length * 10;

    if (patternState.level > patternState.bestLevel) {
        patternState.bestLevel = patternState.level;
    }

    tiles.forEach(t => t.disabled = true);

    const avgHesitation = patternState.hesitationTimes.length > 0
        ? Math.round(patternState.hesitationTimes.reduce((a, b) => a + b, 0) / patternState.hesitationTimes.length)
        : null;

    logPatternEvent('level_complete', {
        level: patternState.level,
        pattern_length: patternState.pattern.length,
        avg_hesitation_ms: avgHesitation,
        is_correct: true
    }, null);

    instruction.textContent = '✓ Perfect! Next level...';
    instruction.className = 'text-xl text-green-400';

    // Play success sound
    if (window.SoundManager) {
        window.SoundManager.play('levelUp');
    }

    updateDisplay();

    // Check if game complete
    if (patternState.level >= PATTERN_CONFIG.maxLevels) {
        setTimeout(() => endGame(), 1500);
    } else {
        setTimeout(() => {
            instruction.className = 'text-xl text-white/70';
            startLevel();
        }, 1500);
    }
}

// Handle level failure
function handleLevelFail(reason) {
    clearTimeout(patternState.inputTimer);
    patternState.phase = 'result';
    patternState.errorCount++;

    tiles.forEach(t => t.disabled = true);

    logPatternEvent('level_fail', {
        level: patternState.level,
        pattern_length: patternState.pattern.length,
        input_received: patternState.playerInput.length,
        reason: reason,
        is_correct: false
    }, null);

    if (reason === 'timeout') {
        instruction.textContent = '⏰ Too slow! Game over';
    } else {
        instruction.textContent = '✗ Wrong tile! Game over';
    }
    instruction.className = 'text-xl text-red-400';

    // Play error sound
    if (window.SoundManager) {
        window.SoundManager.play('error');
    }

    updateDisplay();

    setTimeout(() => endGame(), 1500);
}

// Reset input timeout
function resetInputTimer() {
    clearTimeout(patternState.inputTimer);
    patternState.inputTimer = setTimeout(() => {
        if (patternState.phase === 'input') {
            handleLevelFail('timeout');
        }
    }, PATTERN_CONFIG.inputTimeout);
}

// Update progress display
function updateProgress() {
    const current = patternState.playerInput.length;
    const total = patternState.pattern.length;
    progressText.textContent = `${current}/${total}`;
    progressBar.style.width = `${(current / total) * 100}%`;
}

// Update display
function updateDisplay() {
    levelDisplay.textContent = patternState.level;
    scoreDisplay.textContent = patternState.score;
    bestLevelDisplay.textContent = patternState.bestLevel;
    correctCountDisplay.textContent = patternState.correctCount;
    errorCountDisplay.textContent = patternState.errorCount;
}

// End game
async function endGame() {
    logPatternEvent('game_end', {
        final_level: patternState.level,
        best_level: patternState.bestLevel,
        total_score: patternState.score,
        levels_completed: patternState.correctCount,
        errors: patternState.errorCount,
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
    // Show celebration
    if (window.showCelebration) {
        window.showCelebration(patternState.score, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${patternState.score}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${patternState.score}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// Helper: sleep
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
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
    if (patternState.sessionId && patternState.level > 0) {
        logPatternEvent('game_abandoned', {
            level: patternState.level,
            reason: 'page_unload'
        }, null);
        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game when DOM ready
document.addEventListener('DOMContentLoaded', initGame);
