/**
 * PlayPulse - Color Sort Game
 * Cognitive flexibility game with rule switching for behavioral observation
 */

// =========================================
// Game Configuration
// =========================================

// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const SORT_CONFIG = {
    gameId: 'color_sort',
    totalItems: difficulty === 1 ? 15 : (difficulty === 2 ? 20 : 30),
    ruleswitchEvery: difficulty === 1 ? 8 : (difficulty === 2 ? 5 : 3), // More frequent switches = harder
    colors: ['red', 'blue'],
    shapes: ['circle', 'square'],
    feedbackDuration: 600,
    difficulty: difficulty
};

// Visual representations
const COLOR_EMOJIS = {
    red: { circle: '🔴', square: '🟥' },
    blue: { circle: '🔵', square: '🟦' },
};

// =========================================
// Game State
// =========================================

let sortState = {
    currentItem: 0,
    score: 0,
    correctAnswers: 0,
    currentRule: 'color', // 'color' or 'shape'
    currentItemData: null,
    sessionId: null,
    trialStartTime: null,
    itemShownTime: null,
    isWaiting: false,
    dragCancels: 0,
    ruleSwitchErrors: 0,
    lastRuleSwitch: 0,
};

// =========================================
// Item Generation
// =========================================

function generateItem() {
    const color = SORT_CONFIG.colors[Math.floor(Math.random() * SORT_CONFIG.colors.length)];
    const shape = SORT_CONFIG.shapes[Math.floor(Math.random() * SORT_CONFIG.shapes.length)];

    return {
        color,
        shape,
        emoji: COLOR_EMOJIS[color][shape],
        correctBin: sortState.currentRule === 'color' ? color : shape,
    };
}

function shouldSwitchRule() {
    const itemsSinceSwitch = sortState.currentItem - sortState.lastRuleSwitch;
    return itemsSinceSwitch >= SORT_CONFIG.ruleswitchEvery && sortState.currentItem < SORT_CONFIG.totalItems - 2;
}

function switchRule() {
    sortState.currentRule = sortState.currentRule === 'color' ? 'shape' : 'color';
    sortState.lastRuleSwitch = sortState.currentItem;

    // Update rule display with animation
    const ruleDisplay = document.getElementById('ruleDisplay');
    ruleDisplay.classList.add('rule-change');
    setTimeout(() => ruleDisplay.classList.remove('rule-change'), 500);

    document.getElementById('currentRule').textContent = sortState.currentRule.toUpperCase();

    // Update bin labels
    updateBinLabels();

    // Play whoosh sound
    if (window.SoundManager) {
        window.SoundManager.play('whoosh');
    }

    // Log rule change
    logSortEvent('rule_shown', {
        new_rule: sortState.currentRule,
        item_number: sortState.currentItem + 1,
    }, `trial_${String(sortState.currentItem + 1).padStart(3, '0')}`);
}

function updateBinLabels() {
    if (sortState.currentRule === 'color') {
        document.getElementById('bin1Label').textContent = '🔴';
        document.getElementById('bin1').querySelector('span').textContent = 'Red';
        document.getElementById('bin2Label').textContent = '🔵';
        document.getElementById('bin2').querySelector('span').textContent = 'Blue';
    } else {
        document.getElementById('bin1Label').textContent = '⭕';
        document.getElementById('bin1').querySelector('span').textContent = 'Circle';
        document.getElementById('bin2Label').textContent = '⬜';
        document.getElementById('bin2').querySelector('span').textContent = 'Square';
    }
}

// =========================================
// Rendering
// =========================================

function renderCurrentItem() {
    const item = sortState.currentItemData;
    const container = document.getElementById('currentItem');

    container.innerHTML = `
        <div class="item-shape draggable text-7xl cursor-grab select-none transform hover:scale-110 transition-transform" 
             draggable="true" 
             data-color="${item.color}" 
             data-shape="${item.shape}">
            ${item.emoji}
        </div>
    `;

    // Setup drag events
    const draggable = container.querySelector('.draggable');
    setupDragEvents(draggable);
}

function setupDragEvents(element) {
    let dragStartTime = null;

    element.addEventListener('dragstart', (e) => {
        e.target.classList.add('dragging');
        dragStartTime = Date.now();

        logSortEvent('drag_start', {
            item_color: sortState.currentItemData.color,
            item_shape: sortState.currentItemData.shape,
        }, `trial_${String(sortState.currentItem + 1).padStart(3, '0')}`);
    });

    element.addEventListener('dragend', (e) => {
        e.target.classList.remove('dragging');

        // Check if dropped outside bins (drag cancel)
        const dragDuration = Date.now() - dragStartTime;
        if (dragDuration > 200 && !sortState.isWaiting) {
            // This might be a drag cancel
        }
    });
}

function setupDropZones() {
    const bins = document.querySelectorAll('.drop-zone');

    bins.forEach((bin, index) => {
        bin.addEventListener('dragover', (e) => {
            e.preventDefault();
            bin.classList.add('drag-over');
        });

        bin.addEventListener('dragleave', () => {
            bin.classList.remove('drag-over');
        });

        bin.addEventListener('drop', (e) => {
            e.preventDefault();
            bin.classList.remove('drag-over');
            handleDrop(index === 0 ? getBin1Value() : getBin2Value(), bin);
        });

        // Click to select (for mobile/accessibility)
        bin.addEventListener('click', () => {
            if (sortState.currentItemData && !sortState.isWaiting) {
                handleDrop(index === 0 ? getBin1Value() : getBin2Value(), bin);
            }
        });
    });
}

function getBin1Value() {
    return sortState.currentRule === 'color' ? 'red' : 'circle';
}

function getBin2Value() {
    return sortState.currentRule === 'color' ? 'blue' : 'square';
}

// =========================================
// Game Logic
// =========================================

function startNextItem() {
    sortState.currentItem++;
    sortState.isWaiting = false;
    sortState.trialStartTime = Date.now();

    // Check for rule switch
    if (shouldSwitchRule()) {
        switchRule();
    }

    // Generate new item
    sortState.currentItemData = generateItem();
    renderCurrentItem();

    // Update display
    document.getElementById('itemDisplay').textContent = `${sortState.currentItem}/${SORT_CONFIG.totalItems}`;
    document.getElementById('feedbackText').textContent = '';

    // Log item shown
    sortState.itemShownTime = Date.now();
    const trialId = `trial_${String(sortState.currentItem).padStart(3, '0')}`;

    logSortEvent('item_shown', {
        item_color: sortState.currentItemData.color,
        item_shape: sortState.currentItemData.shape,
        current_rule: sortState.currentRule,
        correct_bin: sortState.currentItemData.correctBin,
    }, trialId);
}

function handleDrop(selectedBin, binElement) {
    if (sortState.isWaiting || !sortState.currentItemData) return;

    sortState.isWaiting = true;

    const responseTime = Date.now() - sortState.itemShownTime;
    const isCorrect = selectedBin === sortState.currentItemData.correctBin;
    const isRuleSwitchTrial = sortState.currentItem === sortState.lastRuleSwitch + 1;

    const trialId = `trial_${String(sortState.currentItem).padStart(3, '0')}`;

    // Log the sort
    logSortEvent('item_sorted', {
        selected_bin: selectedBin,
        correct_bin: sortState.currentItemData.correctBin,
        is_correct: isCorrect,
        response_time_ms: responseTime,
        current_rule: sortState.currentRule,
        is_rule_switch_trial: isRuleSwitchTrial,
    }, trialId);

    // Track rule switch errors
    if (isRuleSwitchTrial && !isCorrect) {
        sortState.ruleSwitchErrors++;
        logSortEvent('rule_switch_error', {
            expected_rule: sortState.currentRule,
            item_number: sortState.currentItem,
        }, trialId);
    }

    // Update score
    if (isCorrect) {
        sortState.score += 100;
        sortState.correctAnswers++;
    }

    // Show feedback
    showFeedback(isCorrect, binElement);
}

function showFeedback(isCorrect, binElement) {
    // Visual feedback on bin
    binElement.classList.add(isCorrect ? 'correct-drop' : 'wrong-drop');
    setTimeout(() => {
        binElement.classList.remove('correct-drop', 'wrong-drop');
    }, 500);

    // Text feedback
    const feedbackEl = document.getElementById('feedbackText');
    feedbackEl.textContent = isCorrect ? '✓ Correct!' : '✗ Try the other bin!';
    feedbackEl.className = `text-lg font-medium ${isCorrect ? 'text-game-correct' : 'text-game-wrong'}`;

    // Play sound
    if (window.SoundManager) {
        window.SoundManager.play(isCorrect ? 'success' : 'error');
    }

    // Update score display
    document.getElementById('scoreDisplay').textContent = sortState.score;

    // Hide current item
    document.getElementById('currentItem').innerHTML = '';

    // Next item or end game
    setTimeout(() => {
        if (sortState.currentItem >= SORT_CONFIG.totalItems) {
            endGame();
        } else {
            startNextItem();
        }
    }, SORT_CONFIG.feedbackDuration);
}

// =========================================
// Event Logging
// =========================================

function logSortEvent(eventType, payload, trialId) {
    window.PlayPulseAPI.eventQueue.add(eventType, payload, trialId);
}

// =========================================
// Game Lifecycle
// =========================================

async function initGame() {
    try {
        // Start session
        const sessionResult = await window.PlayPulseAPI.startSession(SORT_CONFIG.gameId);

        if (!sessionResult.success) {
            throw new Error(sessionResult.error || 'Failed to start session');
        }

        sortState.sessionId = sessionResult.session_id;

        // Log game start
        logSortEvent('game_start', {
            game_version: '1.0',
            total_items: SORT_CONFIG.totalItems,
            rule_switch_every: SORT_CONFIG.ruleswitchEvery,
        }, null);

        // Log initial rule
        logSortEvent('rule_shown', {
            new_rule: sortState.currentRule,
            item_number: 1,
        }, 'trial_001');

        // Setup drop zones
        setupDropZones();
        updateBinLabels();

        // Hide loading, show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

        // Start first item
        setTimeout(() => {
            startNextItem();
        }, 500);

    } catch (error) {
        console.error('Failed to initialize game:', error);

        const loadingScreen = document.getElementById('loadingScreen');
        loadingScreen.innerHTML = `
            <div class="text-center">
                <div class="text-red-400 text-6xl mb-4">⚠️</div>
                <h2 class="text-2xl font-bold mb-2">Connection Error</h2>
                <p class="text-white/60 mb-4">Unable to connect to the game server.</p>
                <a href="/play" class="inline-block px-6 py-3 bg-game-accent rounded-xl font-semibold hover:opacity-90 transition">Go Back</a>
            </div>
        `;
    }
}

async function endGame() {
    // Log game end
    logSortEvent('game_end', {
        total_items: SORT_CONFIG.totalItems,
        correct_answers: sortState.correctAnswers,
        final_score: sortState.score,
        rule_switch_errors: sortState.ruleSwitchErrors,
        completed: true,
    }, null);

    // Flush events
    await window.PlayPulseAPI.eventQueue.flush();

    // Close session silently
    try {
        await window.PlayPulseAPI.closeSession();
    } catch (error) {
        console.error('Failed to close session:', error);
    }

    // Show celebration
    if (window.showCelebration) {
        window.showCelebration(sortState.score, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${sortState.score}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${sortState.score}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// Handle page unload
window.addEventListener('beforeunload', async () => {
    if (sortState.currentItem < SORT_CONFIG.totalItems && sortState.currentItem > 0) {
        logSortEvent('task_abandoned', {
            items_completed: sortState.currentItem,
            total_items: SORT_CONFIG.totalItems,
            score_at_abandon: sortState.score,
        }, null);

        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game
document.addEventListener('DOMContentLoaded', initGame);
