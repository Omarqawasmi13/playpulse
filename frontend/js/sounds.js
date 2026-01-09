/**
 * PlayPulse - Sound Effects Manager
 * Procedural sound generation using Web Audio API
 * No external audio files needed!
 */

const SoundManager = (function () {
    // Audio context (lazy initialized)
    let audioContext = null;
    let isMuted = false;

    // Initialize audio context on first interaction
    function getContext() {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        // Resume if suspended (browser autoplay policy)
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        return audioContext;
    }

    // Load mute preference
    function loadPreference() {
        const saved = localStorage.getItem('playpulse_sound_muted');
        isMuted = saved === 'true';
        updateToggleButtons();
    }

    // Save mute preference
    function savePreference() {
        localStorage.setItem('playpulse_sound_muted', isMuted.toString());
        updateToggleButtons();
    }

    // Update all toggle buttons on page
    function updateToggleButtons() {
        document.querySelectorAll('.sound-toggle').forEach(btn => {
            btn.textContent = isMuted ? '🔇' : '🔊';
            btn.title = isMuted ? 'Sound Off' : 'Sound On';
        });
    }

    // Toggle mute state
    function toggleMute() {
        isMuted = !isMuted;
        savePreference();
        // Play a click sound to confirm if unmuting
        if (!isMuted) {
            playSound('click');
        }
    }

    // Create oscillator with envelope
    function createTone(frequency, duration, type = 'sine', volume = 0.3) {
        if (isMuted) return;

        const ctx = getContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);

        // Envelope: quick attack, sustain, decay
        gainNode.gain.setValueAtTime(0, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.01);
        gainNode.gain.linearRampToValueAtTime(volume * 0.7, ctx.currentTime + duration * 0.5);
        gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);

        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + duration);
    }

    // Play noise burst (for whoosh, pop effects)
    function playNoise(duration, volume = 0.2) {
        if (isMuted) return;

        const ctx = getContext();
        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const source = ctx.createBufferSource();
        const gainNode = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        source.buffer = buffer;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, ctx.currentTime);

        source.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);

        gainNode.gain.setValueAtTime(volume, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);

        source.start();
    }

    // Sound definitions
    const sounds = {
        // Success - happy rising tone
        success: () => {
            createTone(523.25, 0.1, 'sine', 0.3); // C5
            setTimeout(() => createTone(659.25, 0.1, 'sine', 0.3), 80); // E5
            setTimeout(() => createTone(783.99, 0.15, 'sine', 0.35), 160); // G5
        },

        // Error - low descending buzz
        error: () => {
            createTone(200, 0.15, 'sawtooth', 0.2);
            setTimeout(() => createTone(150, 0.2, 'sawtooth', 0.15), 100);
        },

        // Click - short pop
        click: () => {
            createTone(800, 0.05, 'sine', 0.25);
        },

        // Flip - card flip whoosh
        flip: () => {
            playNoise(0.1, 0.15);
            createTone(400, 0.08, 'sine', 0.1);
        },

        // Pop - bubble pop
        pop: () => {
            createTone(600, 0.08, 'sine', 0.25);
            setTimeout(() => createTone(400, 0.05, 'sine', 0.1), 30);
        },

        // Beep - clean notification tone
        beep: () => {
            createTone(880, 0.12, 'sine', 0.25);
        },

        // Countdown tick
        countdown: () => {
            createTone(440, 0.08, 'square', 0.15);
        },

        // Whoosh - transition sound
        whoosh: () => {
            playNoise(0.25, 0.2);
            const ctx = getContext();
            if (isMuted) return;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.2);
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        },

        // Fanfare - victory melody
        fanfare: () => {
            const notes = [
                { freq: 523.25, delay: 0 },     // C5
                { freq: 659.25, delay: 100 },   // E5
                { freq: 783.99, delay: 200 },   // G5
                { freq: 1046.50, delay: 350 },  // C6
                { freq: 783.99, delay: 500 },   // G5
                { freq: 1046.50, delay: 650 },  // C6
            ];
            notes.forEach(note => {
                setTimeout(() => createTone(note.freq, 0.2, 'sine', 0.3), note.delay);
            });
        },

        // Pattern game tile tones (Simon-style)
        tile0: () => createTone(329.63, 0.3, 'sine', 0.35), // E4 - Green
        tile1: () => createTone(261.63, 0.3, 'sine', 0.35), // C4 - Red  
        tile2: () => createTone(220.00, 0.3, 'sine', 0.35), // A3 - Yellow
        tile3: () => createTone(164.81, 0.3, 'sine', 0.35), // E3 - Blue

        // Match found - sparkle
        match: () => {
            createTone(880, 0.1, 'sine', 0.25);
            setTimeout(() => createTone(1108.73, 0.1, 'sine', 0.25), 80);
            setTimeout(() => createTone(1318.51, 0.15, 'sine', 0.3), 160);
        },

        // Level up
        levelUp: () => {
            createTone(440, 0.1, 'sine', 0.25);
            setTimeout(() => createTone(554.37, 0.1, 'sine', 0.25), 100);
            setTimeout(() => createTone(659.25, 0.1, 'sine', 0.25), 200);
            setTimeout(() => createTone(880, 0.2, 'sine', 0.3), 300);
        },

        // Coin/bonus collect
        coin: () => {
            createTone(987.77, 0.08, 'sine', 0.25);
            setTimeout(() => createTone(1318.51, 0.15, 'sine', 0.3), 60);
        },

        // Ship horn (for adventure)
        shipHorn: () => {
            createTone(220, 0.4, 'sawtooth', 0.15);
            createTone(277.18, 0.4, 'sawtooth', 0.15);
        }
    };

    // Play a sound by name
    function playSound(name) {
        if (isMuted) return;

        // Ensure context is ready
        getContext();

        if (sounds[name]) {
            try {
                sounds[name]();
            } catch (e) {
                console.warn('Sound play failed:', e);
            }
        } else {
            console.warn('Unknown sound:', name);
        }
    }

    // Initialize on DOM ready
    function init() {
        loadPreference();

        // Setup toggle buttons
        document.querySelectorAll('.sound-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                toggleMute();
            });
        });

        // Enable audio on first user interaction
        const enableAudio = () => {
            getContext();
            document.removeEventListener('click', enableAudio);
            document.removeEventListener('touchstart', enableAudio);
        };
        document.addEventListener('click', enableAudio);
        document.addEventListener('touchstart', enableAudio);
    }

    // Auto-init when DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Public API
    return {
        play: playSound,
        toggle: toggleMute,
        mute: () => { isMuted = true; savePreference(); },
        unmute: () => { isMuted = false; savePreference(); },
        isMuted: () => isMuted
    };
})();

// Global access
window.SoundManager = SoundManager;
