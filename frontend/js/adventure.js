/**
 * PlayPulse - Island Adventure Mode Logic
 * Handles stage progression, ship positioning, and treasure map rendering
 */

// Adventure Configuration with Bonus Stages
const ADVENTURE_STAGES = [
    // World 1: Easy Waters
    { id: 1, gameId: 'shape_matcher', name: 'Shape Cove', icon: '🔷', diff: 1, desc: 'Match simple shapes to set sail!' },
    { id: 2, gameId: 'memory', name: 'Memory Bay', icon: '🃏', diff: 1, desc: 'Find 3 pairs of treasure cards' },
    { id: 3, gameId: 'colorsort', name: 'Rainbow Reef', icon: '🎨', diff: 1, desc: 'Sort colorful treasures' },
    { id: 'bonus1', type: 'bonus', name: 'Treasure Island!', icon: '💎', diff: 0, desc: 'Bonus treasure awaits!' },
    { id: 4, gameId: 'reaction', name: 'Lightning Lagoon', icon: '⚡', diff: 1, desc: 'Tap when the fish jumps!' },
    { id: 5, gameId: 'shape_matcher', name: 'Crystal Cavern', icon: '🔶', diff: 2, desc: 'More shapes in the cave!' },

    // World 2: Adventure Waters
    { id: 6, gameId: 'pattern', name: 'Pattern Pier', icon: '🧩', diff: 1, desc: 'Remember 3 island steps' },
    { id: 7, gameId: 'memory', name: 'Sunken Ship', icon: '🎴', diff: 2, desc: 'Find 6 pairs below deck' },
    { id: 'bonus2', type: 'bonus', name: 'Gold Rush!', icon: '🏆', diff: 0, desc: 'Double coins await!' },
    { id: 8, gameId: 'focus', name: 'Lighthouse Point', icon: '🎯', diff: 1, desc: 'Track the light for 15s' },
    { id: 9, gameId: 'colorsort', name: 'Coral Kingdom', icon: '🎭', diff: 2, desc: 'Sort corals quickly!' },
    { id: 10, gameId: 'reaction', name: 'Storm Surge', icon: '🌩️', diff: 2, desc: 'React to lightning!' },

    // World 3: Master Waters
    { id: 11, gameId: 'pattern', name: 'Mystic Maze', icon: '🧠', diff: 2, desc: 'Remember 5 paths' },
    { id: 12, gameId: 'focus', name: 'Kraken\'s Eye', icon: '👁️', diff: 2, desc: 'Focus through 30s of waves' },
    { id: 'bonus3', type: 'bonus', name: 'Pirate\'s Loot!', icon: '👑', diff: 0, desc: 'The ultimate treasure!' },
    { id: 13, gameId: 'shape_matcher', name: 'Ancient Temple', icon: '🛕', diff: 3, desc: 'Complex ancient shapes' },
    { id: 14, gameId: 'memory', name: 'Treasure Trove', icon: '💰', diff: 3, desc: 'Find 10 pairs of gold!' },
    { id: 15, gameId: 'pattern', name: 'Captain\'s Code', icon: '💡', diff: 3, desc: 'Master the longest pattern' },
    { id: 16, gameId: 'focus', name: 'Calm Before Storm', icon: '🧘', diff: 3, desc: 'Perfect focus required' },
    { id: 17, gameId: 'reaction', name: 'Cannonball!', icon: '💥', diff: 3, desc: 'Fastest reflexes needed!' },
    { id: 18, gameId: 'colorsort', name: 'Rainbow\'s End', icon: '🌈', diff: 3, desc: 'Sort the entire rainbow!' }
];

// State
let playerProgress = {
    completedStages: [],
    currentStage: 1,
    coins: 0
};

// DOM Elements
const nodesContainer = document.getElementById('nodesContainer');
const pathSvg = document.getElementById('pathSvg');
const pathLine = document.getElementById('pathLine');
const pathGlow = document.getElementById('pathGlow');
const levelModal = document.getElementById('levelModal');
const shipPlayer = document.getElementById('shipPlayer');
const shipWake = document.getElementById('shipWake');

// Node positions for path drawing
let nodePositions = [];

// Initialize
function initAdventure() {
    loadProgress();

    // Check for level completion from URL
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('completed')) {
        const stageId = urlParams.get('completed');
        const score = parseInt(urlParams.get('score') || 0);
        handleLevelComplete(stageId, score);
    }

    renderMap();
    updateHeader();

    // Position ship after render
    setTimeout(() => {
        positionShip();
        drawPath();
    }, 100);

    // Redraw on resize
    window.addEventListener('resize', () => {
        drawPath();
        positionShip();
    });
}

// Load progress from local storage
function loadProgress() {
    const saved = localStorage.getItem('playpulse_adventure_progress');
    if (saved) {
        const data = JSON.parse(saved);
        playerProgress = {
            completedStages: data.completedStages || [],
            currentStage: data.currentStage || 1,
            coins: data.coins || data.stars || 0
        };
    } else {
        playerProgress = { completedStages: [], currentStage: 1, coins: 0 };
    }
}

// Save progress
function saveProgress() {
    localStorage.setItem('playpulse_adventure_progress', JSON.stringify(playerProgress));
}

// Handle level completion
function handleLevelComplete(stageId, score) {
    const id = isNaN(stageId) ? stageId : parseInt(stageId);

    if (!playerProgress.completedStages.includes(id)) {
        playerProgress.completedStages.push(id);

        // Award coins based on stage type
        const stage = ADVENTURE_STAGES.find(s => s.id === id);
        if (stage && stage.type === 'bonus') {
            playerProgress.coins += 10; // Bonus stages give more
        } else {
            playerProgress.coins += 3;
        }

        // Find next unlockable stage
        const currentIndex = ADVENTURE_STAGES.findIndex(s => s.id === id);
        if (currentIndex >= 0 && currentIndex < ADVENTURE_STAGES.length - 1) {
            const nextStage = ADVENTURE_STAGES[currentIndex + 1];
            if (typeof nextStage.id === 'number' && nextStage.id > playerProgress.currentStage) {
                playerProgress.currentStage = nextStage.id;
            } else if (typeof playerProgress.currentStage === 'number') {
                // Handle progression past bonus stages
                const nextNumeric = ADVENTURE_STAGES.slice(currentIndex + 1).find(s => typeof s.id === 'number');
                if (nextNumeric && nextNumeric.id > playerProgress.currentStage) {
                    playerProgress.currentStage = nextNumeric.id;
                }
            }
        }

        saveProgress();
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

// Get stage unlock status
function isStageUnlocked(stage) {
    if (stage.type === 'bonus') {
        // Bonus unlocked if previous stage is completed
        const idx = ADVENTURE_STAGES.findIndex(s => s.id === stage.id);
        if (idx > 0) {
            const prevStage = ADVENTURE_STAGES[idx - 1];
            return playerProgress.completedStages.includes(prevStage.id);
        }
        return false;
    }
    return typeof stage.id === 'number' && stage.id <= playerProgress.currentStage;
}

// Render the map nodes
function renderMap() {
    nodesContainer.innerHTML = '';
    nodePositions = [];

    const patterns = ['left', 'center', 'right', 'center']; // Zigzag pattern

    ADVENTURE_STAGES.forEach((stage, index) => {
        const isBonus = stage.type === 'bonus';
        const isLocked = !isStageUnlocked(stage);
        const isCompleted = playerProgress.completedStages.includes(stage.id);
        const isCurrent = stage.id === playerProgress.currentStage;

        const row = document.createElement('div');
        row.className = `node-row ${patterns[index % 4]}`;

        if (isBonus) {
            // Bonus treasure chest node
            const bonusNode = document.createElement('div');
            bonusNode.className = `bonus-node ${isLocked ? 'locked' : ''} ${isCompleted ? 'completed' : ''}`;
            bonusNode.innerHTML = `
                <div class="treasure-chest">${stage.icon}</div>
                <div class="stage-number">${stage.name}</div>
            `;
            bonusNode.dataset.stageId = stage.id;

            if (!isLocked) {
                bonusNode.onclick = () => openLevelModal(stage);
            }

            row.appendChild(bonusNode);
        } else {
            // Island node
            const island = document.createElement('div');
            island.className = `island-node ${isLocked ? 'locked' : ''} ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`;
            island.innerHTML = `
                <div class="palm-tree">🌴</div>
                <div class="island-base"></div>
                <div class="stage-icon">${stage.icon}</div>
                <div class="stage-number">${stage.id}. ${stage.name}</div>
            `;
            island.dataset.stageId = stage.id;

            if (!isLocked) {
                island.onclick = () => openLevelModal(stage);
            }

            row.appendChild(island);
        }

        nodesContainer.appendChild(row);
    });
}

// Draw the treasure map path
function drawPath() {
    const nodes = nodesContainer.querySelectorAll('.island-node, .bonus-node');
    if (nodes.length < 2) return;

    nodePositions = [];
    const containerRect = nodesContainer.getBoundingClientRect();
    const svgRect = pathSvg.getBoundingClientRect();

    nodes.forEach(node => {
        const rect = node.getBoundingClientRect();
        nodePositions.push({
            x: rect.left - svgRect.left + rect.width / 2,
            y: rect.top - svgRect.top + rect.height / 2,
            id: node.dataset.stageId
        });
    });

    // Generate curved path
    let pathD = `M ${nodePositions[0].x} ${nodePositions[0].y}`;

    for (let i = 1; i < nodePositions.length; i++) {
        const prev = nodePositions[i - 1];
        const curr = nodePositions[i];

        // Control points for smooth curve
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;

        // Add some curve variation
        const curveOffset = (i % 2 === 0 ? 30 : -30);

        pathD += ` Q ${midX + curveOffset} ${midY - 20}, ${curr.x} ${curr.y}`;
    }

    pathLine.setAttribute('d', pathD);
    pathGlow.setAttribute('d', pathD);
}

// Position the ship at current stage
function positionShip() {
    const currentNode = nodesContainer.querySelector(`.island-node.current, .island-node[data-stage-id="${playerProgress.currentStage}"]`);

    if (currentNode && shipPlayer) {
        const rect = currentNode.getBoundingClientRect();
        const containerRect = document.body.getBoundingClientRect();

        shipPlayer.style.left = `${rect.left - containerRect.left + rect.width / 2 - 25}px`;
        shipPlayer.style.top = `${rect.top - containerRect.top - 60}px`;

        // Position wake
        if (shipWake) {
            shipWake.style.left = `${rect.left - containerRect.left + rect.width / 2 - 30}px`;
            shipWake.style.top = `${rect.top - containerRect.top - 20}px`;
        }
    }
}

// Open level modal
function openLevelModal(stage) {
    document.getElementById('modalIcon').textContent = stage.icon;
    document.getElementById('modalTitle').textContent = stage.name;
    document.getElementById('modalDesc').textContent = stage.desc;

    const diffEl = document.getElementById('modalDifficulty');
    if (stage.type === 'bonus') {
        diffEl.textContent = '✨ BONUS ✨';
        diffEl.className = 'difficulty-badge difficulty-1';
    } else {
        const diffText = ['', 'Easy Sailing', 'Choppy Waters', 'Stormy Seas'];
        diffEl.textContent = diffText[stage.diff] || 'Unknown';
        diffEl.className = `difficulty-badge difficulty-${stage.diff}`;
    }

    document.getElementById('playBtn').onclick = () => {
        if (stage.type === 'bonus') {
            // Bonus stages award coins directly
            handleLevelComplete(stage.id, 100);
            closeModal();
            renderMap();
            updateHeader();
            positionShip();
            // Show celebration
            showCelebration();
        } else {
            const url = `/${getGameUrl(stage.gameId)}?stage=${stage.id}&difficulty=${stage.diff}`;
            window.location.href = url;
        }
    };

    levelModal.classList.add('active');
}

// Close modal
function closeModal() {
    levelModal.classList.remove('active');
}

// Show celebration for bonus
function showCelebration() {
    const celebration = document.createElement('div');
    celebration.style.cssText = `
        position: fixed; inset: 0; z-index: 200;
        display: flex; align-items: center; justify-content: center;
        font-size: 80px; animation: celebPop 1.5s ease-out forwards;
        pointer-events: none;
    `;
    celebration.textContent = '🎉💰🎉';

    const style = document.createElement('style');
    style.textContent = `
        @keyframes celebPop {
            0% { opacity: 0; transform: scale(0.5); }
            50% { opacity: 1; transform: scale(1.2); }
            100% { opacity: 0; transform: scale(1) translateY(-50px); }
        }
    `;
    document.head.appendChild(style);
    document.body.appendChild(celebration);

    setTimeout(() => {
        celebration.remove();
        style.remove();
    }, 1500);
}

function getGameUrl(gameId) {
    const map = {
        'shape_matcher': 'game',
        'memory': 'memory',
        'colorsort': 'colorsort',
        'reaction': 'reaction',
        'pattern': 'pattern',
        'focus': 'focus'
    };
    return map[gameId] || 'game';
}

function updateHeader() {
    document.getElementById('totalCoins').textContent = playerProgress.coins;
}

// Run
document.addEventListener('DOMContentLoaded', initAdventure);
window.closeModal = closeModal;
