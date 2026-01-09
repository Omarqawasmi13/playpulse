/**
 * PlayPulse - Comprehensive Behavioral Report
 * Displays multi-indicator assessment with game-by-game breakdown
 */

// =========================================
// Configuration
// =========================================

const INDICATOR_STYLES = {
    Low: {
        class: 'level-low',
        borderColor: 'border-green-400',
        color: '#10b981'
    },
    Moderate: {
        class: 'level-moderate',
        borderColor: 'border-amber-400',
        color: '#f59e0b'
    },
    High: {
        class: 'level-high',
        borderColor: 'border-red-400',
        color: '#ef4444'
    },
};

const GAME_ICONS = {
    'shape_matcher': '🔷',
    'memory_cards': '🃏',
    'color_sort': '🎨',
    'reaction_time': '⚡',
    'pattern_memory': '🧩',
    'focus_tracker': '🎯',
};

// =========================================
// Main Functions
// =========================================

async function loadComprehensiveReport() {
    // Get child ID from URL or storage
    const urlParams = new URLSearchParams(window.location.search);
    let childId = urlParams.get('child');

    // Try to get from localStorage if not in URL
    if (!childId) {
        const savedChild = localStorage.getItem('playpulse_child_id');
        if (savedChild) {
            childId = savedChild;
        }
    }

    if (!childId) {
        showError('No child profile found. Please play some games first.');
        return;
    }

    try {
        const response = await fetch(`/api/reports/comprehensive/${childId}`);
        const result = await response.json();

        if (!result.success) {
            showError(result.error || 'Could not generate report');
            return;
        }

        displayComprehensiveReport(result.report, result.games_analyzed);

    } catch (error) {
        console.error('Error loading report:', error);
        showError('Unable to connect to the server. Please try again later.');
    }
}

function showError(message) {
    document.getElementById('loadingState').classList.add('hidden');
    document.getElementById('errorState').classList.remove('hidden');
    document.getElementById('errorMessage').textContent = message;
}

function displayComprehensiveReport(report, gamesAnalyzed) {
    // Hide loading, show content
    document.getElementById('loadingState').classList.add('hidden');
    document.getElementById('reportContent').classList.remove('hidden');

    // Date
    const now = new Date();
    document.getElementById('dateValue').textContent = now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    // Display indicators
    displayIndicators(report.indicators);

    // Display summary
    document.getElementById('overallSummary').textContent = report.summary;

    // Display strengths
    displayStrengths(report.strengths);

    // Display areas to explore
    displayAreasToExplore(report.areas_to_explore);

    // Display game reports
    displayGameReports(report.game_reports);
}

function displayIndicators(indicators) {
    // Stress
    const stressStyle = INDICATOR_STYLES[indicators.stress.level] || INDICATOR_STYLES.Low;
    document.getElementById('stressLevel').className = `level-badge ${stressStyle.class}`;
    document.getElementById('stressLevel').textContent = indicators.stress.level;
    document.getElementById('stressCard').className = `indicator-card border-l-4 ${stressStyle.borderColor}`;
    document.getElementById('stressDesc').textContent = indicators.stress.description;

    // Attention
    const attentionStyle = INDICATOR_STYLES[indicators.attention.level] || INDICATOR_STYLES.Low;
    document.getElementById('attentionLevel').className = `level-badge ${attentionStyle.class}`;
    document.getElementById('attentionLevel').textContent = indicators.attention.level;
    document.getElementById('attentionCard').className = `indicator-card border-l-4 ${attentionStyle.borderColor}`;
    document.getElementById('attentionDesc').textContent = indicators.attention.description;

    // Interaction
    const interactionStyle = INDICATOR_STYLES[indicators.interaction.level] || INDICATOR_STYLES.Low;
    document.getElementById('interactionLevel').className = `level-badge ${interactionStyle.class}`;
    document.getElementById('interactionLevel').textContent = indicators.interaction.level;
    document.getElementById('interactionCard').className = `indicator-card border-l-4 ${interactionStyle.borderColor}`;
    document.getElementById('interactionDesc').textContent = indicators.interaction.description;
}

function displayStrengths(strengths) {
    const container = document.getElementById('strengthsList');
    container.innerHTML = '';

    if (!strengths || strengths.length === 0) {
        container.innerHTML = '<li class="text-gray-500 italic">Complete more games to identify strengths.</li>';
        return;
    }

    strengths.forEach(strength => {
        const li = document.createElement('li');
        li.className = 'flex items-start gap-2 text-gray-700';
        li.innerHTML = `
            <span class="text-green-500 mt-0.5">✓</span>
            <span>${strength}</span>
        `;
        container.appendChild(li);
    });
}

function displayAreasToExplore(areas) {
    const section = document.getElementById('areasSection');
    const container = document.getElementById('areasList');

    if (!areas || areas.length === 0) {
        section.classList.add('hidden');
        return;
    }

    section.classList.remove('hidden');
    container.innerHTML = '';

    areas.forEach(area => {
        const li = document.createElement('li');
        li.className = 'flex items-start gap-2 text-gray-700';
        li.innerHTML = `
            <span class="text-amber-500 mt-0.5">•</span>
            <span>${area}</span>
        `;
        container.appendChild(li);
    });
}

function displayGameReports(gameReports) {
    const container = document.getElementById('gameReportsGrid');
    container.innerHTML = '';

    if (!gameReports || gameReports.length === 0) {
        container.innerHTML = `
            <div class="col-span-2 text-center py-8 text-gray-500">
                <p>No game data available yet.</p>
                <a href="/play" class="text-calm-500 hover:underline">Play some games</a>
            </div>
        `;
        return;
    }

    gameReports.forEach(game => {
        const icon = GAME_ICONS[game.game_id] || '🎮';
        const card = document.createElement('div');
        card.className = 'game-card';

        // Build performance stats HTML
        let perfHtml = '';
        Object.entries(game.performance || {}).forEach(([key, value]) => {
            const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            perfHtml += `
                <div class="flex justify-between text-sm">
                    <span class="text-gray-500">${label}</span>
                    <span class="font-medium text-gray-800">${value}</span>
                </div>
            `;
        });

        // Build strengths HTML
        let strengthsHtml = '';
        if (game.strengths && game.strengths.length > 0) {
            game.strengths.forEach(s => {
                strengthsHtml += `<span class="inline-block text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full mr-1 mb-1">✓ ${s}</span>`;
            });
        }

        // Build observations HTML
        let obsHtml = '';
        if (game.observations && game.observations.length > 0) {
            game.observations.forEach(o => {
                obsHtml += `<p class="text-sm text-gray-600 italic">• ${o}</p>`;
            });
        }

        // Contribution bars
        const contrib = game.indicator_contribution || {};
        const stressWidth = Math.min(100, contrib.stress || 0);
        const attentionWidth = Math.min(100, contrib.attention || 0);
        const interactionWidth = Math.min(100, contrib.interaction || 0);

        card.innerHTML = `
            <div class="game-header flex items-center gap-3">
                <span class="text-2xl">${icon}</span>
                <div>
                    <h4 class="font-semibold text-gray-800">${game.game_name}</h4>
                    <p class="text-xs text-gray-500">${game.description}</p>
                </div>
            </div>
            <div class="p-4 space-y-4">
                <!-- Performance -->
                <div class="space-y-1">
                    ${perfHtml}
                </div>

                <!-- Strengths -->
                ${strengthsHtml ? `<div class="flex flex-wrap">${strengthsHtml}</div>` : ''}

                <!-- Observations -->
                ${obsHtml ? `<div class="space-y-1">${obsHtml}</div>` : ''}

                <!-- Contribution to Indicators -->
                <div class="pt-3 border-t border-gray-100">
                    <p class="text-xs text-gray-400 mb-2 uppercase tracking-wide">Indicator Contribution</p>
                    <div class="space-y-2">
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-gray-500 w-20">Stress</span>
                            <div class="contribution-bar flex-1">
                                <div class="contribution-fill" style="width: ${stressWidth}%; background: ${getContribColor(stressWidth)};"></div>
                            </div>
                            <span class="text-xs text-gray-600 w-8">${stressWidth}%</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-gray-500 w-20">Attention</span>
                            <div class="contribution-bar flex-1">
                                <div class="contribution-fill" style="width: ${attentionWidth}%; background: ${getContribColor(attentionWidth)};"></div>
                            </div>
                            <span class="text-xs text-gray-600 w-8">${attentionWidth}%</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-gray-500 w-20">Flexibility</span>
                            <div class="contribution-bar flex-1">
                                <div class="contribution-fill" style="width: ${interactionWidth}%; background: ${getContribColor(interactionWidth)};"></div>
                            </div>
                            <span class="text-xs text-gray-600 w-8">${interactionWidth}%</span>
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(card);
    });
}

function getContribColor(value) {
    if (value <= 30) return '#10b981'; // Green
    if (value <= 60) return '#f59e0b'; // Amber
    return '#ef4444'; // Red
}

// =========================================
// Initialize
// =========================================

document.addEventListener('DOMContentLoaded', loadComprehensiveReport);
