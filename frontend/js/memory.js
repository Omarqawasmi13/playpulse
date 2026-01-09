/**
 * PlayPulse - Memory Cards Game
 * Classic memory matching game for behavioral observation
 */

// =========================================
// Game Configuration
// =========================================

// Check for difficulty in URL
const urlParams = new URL(window.location.href).searchParams;
const difficulty = parseInt(urlParams.get('difficulty') || 1);

const MEMORY_CONFIG = {
    gameId: 'memory_cards',
    totalPairs: difficulty === 1 ? 3 : (difficulty === 2 ? 6 : 10),
    cardSymbols: ['🌟', '🎈', '🌈', '🎨', '🎭', '🎪', '🎯', '🎲', '🦋', '🌸'],
    flipDelay: 1000,
    pauseThreshold: 8000,
    difficulty: difficulty
};

// =========================================
// Game State
// =========================================

let memoryState = {
    cards: [],
    flippedCards: [],
    matchedPairs: 0,
    moves: 0,
    startTime: null,
    timerInterval: null,
    isLocked: false,
    sessionId: null,
    lastActionTime: null,
    pauseCheckInterval: null,
    trialCount: 0,
};

// =========================================
// Card Shuffling
// =========================================

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function createCards() {
    const symbols = MEMORY_CONFIG.cardSymbols.slice(0, MEMORY_CONFIG.totalPairs);
    const cardPairs = [...symbols, ...symbols]; // Create pairs
    const shuffled = shuffleArray(cardPairs);

    return shuffled.map((symbol, index) => ({
        id: index,
        symbol: symbol,
        isFlipped: false,
        isMatched: false,
    }));
}

// =========================================
// Rendering
// =========================================

function renderCards() {
    const board = document.getElementById('gameBoard');
    board.innerHTML = '';

    // Adjust grid columns based on pair count
    board.className = 'grid gap-4 w-full max-w-lg mx-auto';
    if (MEMORY_CONFIG.totalPairs === 3) board.classList.add('grid-cols-3');
    else if (MEMORY_CONFIG.totalPairs === 6) board.classList.add('grid-cols-4'); // 12 cards -> 4x3
    else board.classList.add('grid-cols-5'); // 20 cards -> 5x4

    memoryState.cards.forEach((card, index) => {
        const cardEl = document.createElement('div');
        cardEl.className = 'card-container aspect-square cursor-pointer';
        cardEl.dataset.index = index;

        cardEl.innerHTML = `
            <div class="card-inner ${card.isFlipped || card.isMatched ? 'flipped' : ''} ${card.isMatched ? 'card-matched' : ''}">
                <div class="card-face card-back">
                    <span class="text-4xl">❓</span>
                </div>
                <div class="card-face card-front">
                    <span class="text-4xl">${card.symbol}</span>
                </div>
            </div>
        `;

        if (!card.isMatched) {
            cardEl.addEventListener('click', () => handleCardClick(index));
        }

        board.appendChild(cardEl);
    });
}

function updateDisplay() {
    document.getElementById('pairsDisplay').textContent =
        `${memoryState.matchedPairs}/${MEMORY_CONFIG.totalPairs}`;
    document.getElementById('movesDisplay').textContent = memoryState.moves;
}

function updateTimer() {
    if (!memoryState.startTime) return;

    const elapsed = Math.floor((Date.now() - memoryState.startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;

    document.getElementById('timeDisplay').textContent =
        `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// =========================================
// Game Logic
// =========================================

function handleCardClick(index) {
    const card = memoryState.cards[index];

    // Ignore if locked, already flipped, or matched
    if (memoryState.isLocked || card.isFlipped || card.isMatched) {
        return;
    }

    // Check for pause
    checkForPause();
    memoryState.lastActionTime = Date.now();

    // Increment trial count for each flip
    memoryState.trialCount++;
    const trialId = `trial_${String(memoryState.trialCount).padStart(3, '0')}`;

    // Log card flip
    logMemoryEvent('card_flip', {
        card_index: index,
        card_symbol: card.symbol,
        flip_number: memoryState.flippedCards.length + 1,
        time_since_start_ms: Date.now() - memoryState.startTime
    }, trialId);

    // Flip the card
    card.isFlipped = true;
    memoryState.flippedCards.push(card);

    // Play flip sound
    if (window.SoundManager) {
        window.SoundManager.play('flip');
    }

    renderCards();

    // Check for match when two cards are flipped
    if (memoryState.flippedCards.length === 2) {
        memoryState.moves++;
        memoryState.isLocked = true;
        updateDisplay();

        const [first, second] = memoryState.flippedCards;

        if (first.symbol === second.symbol) {
            // Match found!
            handleMatch(first, second, trialId);
        } else {
            // No match
            handleMismatch(first, second, trialId);
        }
    }
}

function handleMatch(first, second, trialId) {
    memoryState.matchedPairs++;
    first.isMatched = true;
    second.isMatched = true;

    logMemoryEvent('match_found', {
        symbol: first.symbol,
        pairs_found: memoryState.matchedPairs,
        total_pairs: MEMORY_CONFIG.totalPairs,
        moves_so_far: memoryState.moves
    }, trialId);

    // Add success animation
    setTimeout(() => {
        // Play match sound
        if (window.SoundManager) {
            window.SoundManager.play('match');
        }
        const cards = document.querySelectorAll('.card-container');
        cards[first.id].querySelector('.card-inner').classList.add('pulse-success');
        cards[second.id].querySelector('.card-inner').classList.add('pulse-success');
    }, 100);

    memoryState.flippedCards = [];
    memoryState.isLocked = false;
    updateDisplay();
    renderCards();

    // Check for game complete
    if (memoryState.matchedPairs === MEMORY_CONFIG.totalPairs) {
        endGame();
    }
}

function handleMismatch(first, second, trialId) {
    logMemoryEvent('match_failed', {
        first_symbol: first.symbol,
        second_symbol: second.symbol,
        moves_so_far: memoryState.moves
    }, trialId);

    // Shake animation
    setTimeout(() => {
        // Play error sound
        if (window.SoundManager) {
            window.SoundManager.play('error');
        }
        const cards = document.querySelectorAll('.card-container');
        cards[first.id].querySelector('.card-inner').classList.add('shake');
        cards[second.id].querySelector('.card-inner').classList.add('shake');
    }, 100);

    // Flip back after delay
    setTimeout(() => {
        first.isFlipped = false;
        second.isFlipped = false;
        memoryState.flippedCards = [];
        memoryState.isLocked = false;
        renderCards();
    }, MEMORY_CONFIG.flipDelay);
}

function checkForPause() {
    if (!memoryState.lastActionTime) return;

    const pauseDuration = Date.now() - memoryState.lastActionTime;

    if (pauseDuration >= MEMORY_CONFIG.pauseThreshold) {
        logMemoryEvent('pause_detected', {
            pause_duration_ms: pauseDuration,
            after_event: 'card_interaction'
        }, null);
    }
}

// =========================================
// Event Logging
// =========================================

function logMemoryEvent(eventType, payload, trialId) {
    window.PlayPulseAPI.eventQueue.add(eventType, payload, trialId);
}

// =========================================
// Game Lifecycle
// =========================================

async function initGame() {
    try {
        // Start session
        const sessionResult = await window.PlayPulseAPI.startSession(MEMORY_CONFIG.gameId);

        if (!sessionResult.success) {
            throw new Error(sessionResult.error || 'Failed to start session');
        }

        memoryState.sessionId = sessionResult.session_id;

        // Log game start
        logMemoryEvent('game_start', {
            game_version: '1.0',
            total_pairs: MEMORY_CONFIG.totalPairs
        }, null);

        // Create and render cards
        memoryState.cards = createCards();
        renderCards();
        updateDisplay();

        // Start timer
        memoryState.startTime = Date.now();
        memoryState.lastActionTime = Date.now();
        memoryState.timerInterval = setInterval(updateTimer, 1000);

        // Hide loading, show game
        document.getElementById('loadingScreen').classList.add('hidden');
        document.getElementById('gameContainer').classList.remove('hidden');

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
    // Stop timer
    if (memoryState.timerInterval) {
        clearInterval(memoryState.timerInterval);
    }

    const totalTime = Date.now() - memoryState.startTime;

    // Log game end
    logMemoryEvent('game_end', {
        total_pairs: MEMORY_CONFIG.totalPairs,
        total_moves: memoryState.moves,
        total_time_ms: totalTime,
        completed: true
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
        window.showCelebration(null, () => {
            const urlParams = new URL(window.location.href).searchParams;
            if (urlParams.get('stage')) {
                window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${memoryState.matchedPairs * 10}`;
            } else {
                window.location.href = '/play';
            }
        });
    } else {
        const urlParams = new URL(window.location.href).searchParams;
        if (urlParams.get('stage')) {
            window.location.href = `/adventure?completed=${urlParams.get('stage')}&score=${memoryState.matchedPairs * 10}`;
        } else {
            window.location.href = '/play';
        }
    }
}

// Handle page unload
window.addEventListener('beforeunload', async () => {
    if (memoryState.matchedPairs < MEMORY_CONFIG.totalPairs) {
        logMemoryEvent('task_abandoned', {
            pairs_found: memoryState.matchedPairs,
            total_pairs: MEMORY_CONFIG.totalPairs,
            moves_made: memoryState.moves,
            time_in_game_ms: Date.now() - memoryState.startTime
        }, null);

        await window.PlayPulseAPI.eventQueue.flush();
    }
});

// Start game when page loads
document.addEventListener('DOMContentLoaded', initGame);
