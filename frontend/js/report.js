/**
 * PlayPulse - Behavioral Report
 * Displays multi-indicator assessment with game-by-game breakdown
 */

// =========================================
// Configuration
// =========================================

const LEVEL_STYLES = {
    Low: { class: 'level-low', fillClass: 'fill-low', color: '#10b981' },
    Moderate: { class: 'level-moderate', fillClass: 'fill-moderate', color: '#f59e0b' },
    High: { class: 'level-high', fillClass: 'fill-high', color: '#ef4444' },
};

const GAME_ICONS = {
    'shape_matcher': '🔷',
    'memory_cards': '🃏',
    'memory': '🃏',
    'color_sort': '🎨',
    'colorsort': '🎨',
    'reaction_time': '⚡',
    'reaction': '⚡',
    'pattern_memory': '🧩',
    'pattern': '🧩',
    'focus_tracker': '🎯',
    'focus': '🎯',
};

// =========================================
// Main Functions
// =========================================

async function loadReport() {
    // Try to get child ID from URL or storage
    const urlParams = new URLSearchParams(window.location.search);
    let childId = urlParams.get('child') || urlParams.get('session');

    // Try PlayPulseAPI first (preferred)
    if (!childId && window.PlayPulseAPI) {
        childId = window.PlayPulseAPI.getChildId();
    }

    // Fallback to localStorage directly
    if (!childId) {
        childId = localStorage.getItem('playpulse_child_id');
    }

    if (!childId) {
        showError('No child profile found. Please play some games first to generate a report.');
        return;
    }

    try {
        let result;

        // Use PlayPulseAPI if available (has correct API_BASE_URL)
        if (window.PlayPulseAPI && window.PlayPulseAPI.getComprehensiveReport) {
            result = await window.PlayPulseAPI.getComprehensiveReport(childId);
        } else {
            // Fallback: direct API call
            const baseUrl = (typeof PLAYPULSE_CONFIG !== 'undefined') ? PLAYPULSE_CONFIG.API_BASE_URL : 'http://localhost:5000/api';
            const response = await fetch(`${baseUrl}/reports/comprehensive/${childId}`);
            result = await response.json();
        }

        if (!result.success) {
            showError(result.error || 'Could not generate behavioral report. Play more games!');
            return;
        }

        displayReport(result.report, result.games_analyzed || 0);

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

function displayReport(report, gamesAnalyzed) {
    // Hide loading, show content
    document.getElementById('loadingState').classList.add('hidden');
    document.getElementById('reportContent').classList.remove('hidden');

    // Set date
    const now = new Date();
    document.getElementById('reportDate').textContent = now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    // Display indicators
    displayIndicators(report.indicators);

    // Display summary
    document.getElementById('overallSummary').textContent = report.summary ||
        'Complete more games to generate a comprehensive behavioral summary.';

    // Display strengths
    displayStrengths(report.strengths);

    // Display areas to explore
    displayAreasToExplore(report.areas_to_explore);

    // Display game reports
    displayGameReports(report.game_reports);
}

function displayIndicators(indicators) {
    if (!indicators) return;

    // Stress
    if (indicators.stress) {
        const style = LEVEL_STYLES[indicators.stress.level] || LEVEL_STYLES.Low;
        const el = document.getElementById('stressLevel');
        el.className = `level-badge ${style.class}`;
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-current"></span> ${indicators.stress.level}`;

        // Update progress bar
        document.getElementById('stressPercent').textContent = `${indicators.stress.score}%`;
        setTimeout(() => {
            document.getElementById('stressBar').style.width = `${indicators.stress.score}%`;
        }, 100);
    }

    // Attention
    if (indicators.attention) {
        const style = LEVEL_STYLES[indicators.attention.level] || LEVEL_STYLES.Low;
        const el = document.getElementById('attentionLevel');
        el.className = `level-badge ${style.class}`;
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-current"></span> ${indicators.attention.level}`;

        // Update progress bar
        document.getElementById('attentionPercent').textContent = `${indicators.attention.score}%`;
        setTimeout(() => {
            document.getElementById('attentionBar').style.width = `${indicators.attention.score}%`;
        }, 100);
    }

    // Interaction/Flexibility
    if (indicators.interaction) {
        const style = LEVEL_STYLES[indicators.interaction.level] || LEVEL_STYLES.Low;
        const el = document.getElementById('interactionLevel');
        el.className = `level-badge ${style.class}`;
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-current"></span> ${indicators.interaction.level}`;

        // Update progress bar
        document.getElementById('interactionPercent').textContent = `${indicators.interaction.score}%`;
        setTimeout(() => {
            document.getElementById('interactionBar').style.width = `${indicators.interaction.score}%`;
        }, 100);
    }
}

function displayStrengths(strengths) {
    const container = document.getElementById('strengthsList');
    container.innerHTML = '';

    if (!strengths || strengths.length === 0) {
        container.innerHTML = '<span class="text-gray-500 italic text-sm">Play more games to identify strengths.</span>';
        return;
    }

    strengths.forEach(strength => {
        const pill = document.createElement('span');
        pill.className = 'strength-pill';
        pill.innerHTML = `✓ ${strength}`;
        container.appendChild(pill);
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
        const item = document.createElement('div');
        item.className = 'flex items-start gap-2';
        item.innerHTML = `
            <span class="observation-pill">${area}</span>
        `;
        container.appendChild(item);
    });
}

function displayGameReports(gameReports) {
    const container = document.getElementById('gameReportsGrid');
    container.innerHTML = '';

    if (!gameReports || gameReports.length === 0) {
        container.innerHTML = `
            <div class="col-span-2 text-center py-12 bg-white rounded-2xl">
                <div class="text-5xl mb-4">🎮</div>
                <p class="text-gray-600 font-medium">No game data yet</p>
                <a href="/play" class="text-purple-500 hover:underline text-sm">Play some games to see analysis</a>
            </div>
        `;
        return;
    }

    gameReports.forEach(game => {
        const icon = GAME_ICONS[game.game_id] || '🎮';
        const card = document.createElement('div');
        card.className = 'game-card';

        // Build performance stats
        let perfHtml = '';
        if (game.performance) {
            Object.entries(game.performance).forEach(([key, value]) => {
                const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                perfHtml += `
                    <div class="flex justify-between text-sm py-1">
                        <span class="text-gray-500">${label}</span>
                        <span class="font-medium text-gray-800">${value}</span>
                    </div>
                `;
            });
        }

        // Build strengths
        let strengthsHtml = '';
        if (game.strengths && game.strengths.length > 0) {
            game.strengths.slice(0, 2).forEach(s => {
                strengthsHtml += `<span class="strength-pill text-xs">${s}</span> `;
            });
        }

        // Build observations
        let obsHtml = '';
        if (game.observations && game.observations.length > 0) {
            game.observations.slice(0, 1).forEach(o => {
                obsHtml += `<p class="text-sm text-amber-700 italic mt-2">💡 ${o}</p>`;
            });
        }

        // Contribution meters
        const contrib = game.indicator_contribution || {};
        const stressVal = Math.min(100, contrib.stress || 0);
        const attentionVal = Math.min(100, contrib.attention || 0);
        const interactionVal = Math.min(100, contrib.interaction || 0);

        card.innerHTML = `
            <div class="game-header">
                <div class="flex items-center gap-3">
                    <span class="text-2xl">${icon}</span>
                    <div>
                        <h4 class="font-display font-semibold text-gray-800">${game.game_name}</h4>
                        <p class="text-xs text-gray-500">${game.description || ''}</p>
                    </div>
                </div>
            </div>
            <div class="p-4 space-y-4">
                <!-- Performance -->
                <div class="space-y-1">
                    ${perfHtml}
                </div>

                <!-- Strengths & Observations -->
                ${strengthsHtml || obsHtml ? `
                    <div>
                        ${strengthsHtml ? `<div class="flex flex-wrap gap-1">${strengthsHtml}</div>` : ''}
                        ${obsHtml}
                    </div>
                ` : ''}

                <!-- Contribution Meters -->
                <div class="pt-3 border-t border-gray-100">
                    <p class="text-xs text-gray-400 mb-3 uppercase tracking-wide font-medium">Indicator Impact</p>
                    <div class="space-y-3">
                        <div>
                            <div class="flex justify-between text-xs mb-1">
                                <span class="text-gray-500">Stress</span>
                                <span class="font-medium ${getContribLevel(stressVal)}">${getLevelLabel(stressVal)}</span>
                            </div>
                            <div class="contribution-meter">
                                <div class="contribution-fill ${getContribFillClass(stressVal)}" style="width: ${stressVal}%"></div>
                            </div>
                        </div>
                        <div>
                            <div class="flex justify-between text-xs mb-1">
                                <span class="text-gray-500">Attention</span>
                                <span class="font-medium ${getContribLevel(attentionVal)}">${getLevelLabel(attentionVal)}</span>
                            </div>
                            <div class="contribution-meter">
                                <div class="contribution-fill ${getContribFillClass(attentionVal)}" style="width: ${attentionVal}%"></div>
                            </div>
                        </div>
                        <div>
                            <div class="flex justify-between text-xs mb-1">
                                <span class="text-gray-500">Flexibility</span>
                                <span class="font-medium ${getContribLevel(interactionVal)}">${getLevelLabel(interactionVal)}</span>
                            </div>
                            <div class="contribution-meter">
                                <div class="contribution-fill ${getContribFillClass(interactionVal)}" style="width: ${interactionVal}%"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(card);
    });
}

function getContribFillClass(value) {
    if (value <= 30) return 'fill-low';
    if (value <= 60) return 'fill-moderate';
    return 'fill-high';
}

function getContribLevel(value) {
    if (value <= 30) return 'text-green-600';
    if (value <= 60) return 'text-amber-600';
    return 'text-red-600';
}

function getLevelLabel(value) {
    if (value <= 30) return 'Low';
    if (value <= 60) return 'Moderate';
    return 'High';
}

// =========================================
// Initialize
// =========================================

document.addEventListener('DOMContentLoaded', loadReport);
