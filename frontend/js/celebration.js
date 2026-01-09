/**
 * PlayPulse - Celebration Animation
 * Shows confetti and celebration when child completes a game
 */

function showCelebration(score, callback) {
    // Create celebration overlay
    const overlay = document.createElement('div');
    overlay.id = 'celebrationOverlay';
    overlay.className = 'fixed inset-0 z-50 flex items-center justify-center';
    overlay.style.background = 'linear-gradient(135deg, rgba(102, 126, 234, 0.95), rgba(118, 75, 162, 0.95))';

    overlay.innerHTML = `
        <div class="text-center text-white">
            <div class="text-8xl mb-6 animate-bounce">🎉</div>
            <h1 class="text-5xl md:text-6xl font-bold mb-4" style="font-family: 'Fredoka', sans-serif;">
                Great Job!
            </h1>
            <p class="text-2xl mb-6 opacity-90">You're a superstar! ⭐</p>
            <div class="text-6xl mb-8">${score !== null ? `Score: ${score}` : '🏆'}</div>
            <p class="text-lg opacity-75">Taking you back to games...</p>
        </div>
        <div id="confetti" class="fixed inset-0 pointer-events-none"></div>
    `;

    document.body.appendChild(overlay);

    // Play victory fanfare
    if (window.SoundManager) {
        window.SoundManager.play('fanfare');
    }

    // Add celebration styles
    const style = document.createElement('style');
    style.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=swap');
        
        @keyframes confettiFall {
            0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; }
            100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        
        .confetti-piece {
            position: absolute;
            width: 12px;
            height: 12px;
            animation: confettiFall linear forwards;
        }
        
        @keyframes starPop {
            0% { transform: scale(0) rotate(0deg); opacity: 0; }
            50% { transform: scale(1.2) rotate(180deg); opacity: 1; }
            100% { transform: scale(1) rotate(360deg); opacity: 1; }
        }
    `;
    document.head.appendChild(style);

    // Create confetti
    const confettiContainer = overlay.querySelector('#confetti');
    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96e6a1', '#feca57', '#ff9ff3', '#54a0ff'];
    const shapes = ['🎊', '🎈', '⭐', '✨', '🌟', '💫'];

    for (let i = 0; i < 50; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.textContent = shapes[Math.floor(Math.random() * shapes.length)];
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.fontSize = `${Math.random() * 20 + 15}px`;
        piece.style.animationDuration = `${Math.random() * 2 + 2}s`;
        piece.style.animationDelay = `${Math.random() * 1}s`;
        confettiContainer.appendChild(piece);
    }

    // Add color circles
    for (let i = 0; i < 30; i++) {
        const circle = document.createElement('div');
        circle.className = 'confetti-piece';
        circle.style.left = `${Math.random() * 100}%`;
        circle.style.width = `${Math.random() * 15 + 8}px`;
        circle.style.height = circle.style.width;
        circle.style.borderRadius = '50%';
        circle.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        circle.style.animationDuration = `${Math.random() * 2 + 1.5}s`;
        circle.style.animationDelay = `${Math.random() * 0.5}s`;
        confettiContainer.appendChild(circle);
    }

    // Wait and redirect
    setTimeout(() => {
        overlay.style.transition = 'opacity 0.5s';
        overlay.style.opacity = '0';

        setTimeout(() => {
            overlay.remove();
            style.remove();
            if (callback) {
                callback();
            }
        }, 500);
    }, 3000);
}

// Export for use in games
window.showCelebration = showCelebration;
