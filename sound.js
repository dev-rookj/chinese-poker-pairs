/* ==========================================================================
   VELOUR ROYALE - PROCEDURAL AUDIO SYNTHESIZER
   ========================================================================== */

class CasinoAudio {
    constructor() {
        this.ctx = null;
        this.musicEnabled = true;
        this.sfxEnabled = true;
        
        // Sequencer timing and state variables
        this.schedulerTimer = null;
        this.nextNoteTime = 0.0;
        this.tempo = 80.0; // BPM
        this.lookahead = 25.0; // ms
        this.scheduleAheadTime = 0.1; // seconds
        this.currentBeat = 0;
        
        // Chord progression for lounge jazz (Cm9 -> Fm9 -> Bb13 -> Ebmaj9)
        // Values in Hz
        this.chords = [
            // Cm9: C2 (Bass), C3, Eb3, G3, Bb3, D4
            { bass: 65.41, keys: [130.81, 155.56, 196.00, 233.08, 293.66] },
            // Fm9: F1 (Bass), F2, Ab2, C3, Eb3, G3
            { bass: 43.65, keys: [87.31, 103.83, 130.81, 155.56, 196.00] },
            // Bb13: Bb1 (Bass), Bb2, D3, Ab3, C4, G4
            { bass: 58.27, keys: [116.54, 146.83, 207.65, 261.63, 392.00] },
            // Ebmaj9: Eb2 (Bass), Eb3, G3, Bb3, D4, F4
            { bass: 77.78, keys: [155.56, 196.00, 233.08, 293.66, 349.23] }
        ];
        this.currentChordIndex = 0;
        
        // Master Volume nodes
        this.musicGain = null;
        this.sfxGain = null;
        this.ambientGain = null;
        
        // Ambient noise source
        this.ambientSource = null;
    }

    init() {
        if (this.ctx) return;
        
        // Create audio context
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Setup output nodes
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? 0.35 : 0;
        this.musicGain.connect(this.ctx.destination);
        
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 0.75 : 0;
        this.sfxGain.connect(this.ctx.destination);

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = this.sfxEnabled ? 0.15 : 0;
        this.ambientGain.connect(this.ctx.destination);

        // Start ambient generator
        this.startAmbientNoise();
        
        // Start background music sequencer
        this.startMusicSequencer();
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setMusicEnabled(enabled) {
        this.musicEnabled = enabled;
        if (this.musicGain) {
            this.musicGain.gain.setTargetAtTime(enabled ? 0.35 : 0, this.ctx.currentTime, 0.1);
        }
    }

    setSfxEnabled(enabled) {
        this.sfxEnabled = enabled;
        if (this.sfxGain) {
            this.sfxGain.gain.setTargetAtTime(enabled ? 0.75 : 0, this.ctx.currentTime, 0.1);
        }
        if (this.ambientGain) {
            this.ambientGain.gain.setTargetAtTime(enabled ? 0.15 : 0, this.ctx.currentTime, 0.1);
        }
    }

    // ==========================================================================
    // PROCEDURAL LOUNGE MUSIC SEQUENCER
    // ==========================================================================
    startMusicSequencer() {
        this.nextNoteTime = this.ctx.currentTime;
        this.scheduler();
    }

    scheduler() {
        while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleBeat(this.currentBeat, this.nextNoteTime);
            this.advanceBeat();
        }
        this.schedulerTimer = setTimeout(() => this.scheduler(), this.lookahead);
    }

    advanceBeat() {
        // Eighth note scheduler
        const secondsPerBeat = 60.0 / this.tempo;
        const secondsPerSubdivision = secondsPerBeat / 2.0; // Eighth notes
        
        this.nextNoteTime += secondsPerSubdivision;
        
        this.currentBeat++;
        if (this.currentBeat >= 32) { // 4 measures of 4/4 (8 eighth notes per measure = 32 beats)
            this.currentBeat = 0;
            // Progress chords
            this.currentChordIndex = (this.currentChordIndex + 1) % this.chords.length;
        }
    }

    scheduleBeat(beat, time) {
        if (!this.musicEnabled) return;
        
        const chord = this.chords[this.currentChordIndex];
        const measureBeat = beat % 8; // Beat within current measure (0 to 7)
        
        // --- 1. Bassline (Deep Sine) ---
        // Plays on beat 0 (1) and beat 4 (3) of the measure
        if (measureBeat === 0) {
            this.playBassNote(chord.bass, time, 1.2); // root note
        } else if (measureBeat === 4) {
            this.playBassNote(chord.bass * 1.5, time, 0.8); // play fifth
        } else if (measureBeat === 7) {
            // leading tone back to next chord
            const nextChord = this.chords[(this.currentChordIndex + 1) % this.chords.length];
            this.playBassNote(nextChord.bass * 1.12, time, 0.4);
        }

        // --- 2. Electric Piano Chords (Smooth Filtered Triangle) ---
        // Arpeggiated soft lounge chord pads
        if (measureBeat === 0) {
            // Chord downbeat
            chord.keys.forEach((freq, i) => {
                // Stagger slightly (strum effect)
                this.playEPlanoNote(freq, time + (i * 0.015), 1.8, 0.12);
            });
        } else if (measureBeat === 3) {
            // Soft off-beat swell (2 highest notes)
            if (chord.keys.length >= 2) {
                this.playEPlanoNote(chord.keys[chord.keys.length - 2], time, 0.8, 0.06);
                this.playEPlanoNote(chord.keys[chord.keys.length - 1], time + 0.02, 0.8, 0.06);
            }
        } else if (measureBeat === 5) {
            // Syncopated middle note
            this.playEPlanoNote(chord.keys[2], time, 0.6, 0.06);
        }

        // --- 3. Brush Drums (Hi-Hat / Filtered Noise Sweep) ---
        // Plays a soft swing hi-hat on offbeats
        if (measureBeat === 2 || measureBeat === 6) {
            this.playBrushHat(time, 0.08); // Accent
        } else if (measureBeat === 1 || measureBeat === 3 || measureBeat === 5 || measureBeat === 7) {
            // Soft ghost tap
            if (Math.random() > 0.4) {
                this.playBrushHat(time, 0.03);
            }
        }
    }

    playBassNote(freq, time, duration) {
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        
        // Low-pass filter to keep it deep and clean
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(120, time);
        
        // Bass envelope
        gainNode.gain.setValueAtTime(0, time);
        gainNode.gain.linearRampToValueAtTime(0.35, time + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + duration);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.musicGain);
        
        osc.start(time);
        osc.stop(time + duration);
    }

    playEPlanoNote(freq, time, duration, velocity = 0.1) {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        // Warm electric piano combines a triangle wave (body) and a sine wave (tine)
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, time);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.002, time); // Slightly detuned octave tine
        
        // Filter out harsh highs
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750, time);
        filter.Q.setValueAtTime(1, time);
        
        // Electric piano envelope (slow attack, long decay swell)
        gainNode.gain.setValueAtTime(0, time);
        gainNode.gain.linearRampToValueAtTime(velocity, time + 0.08);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.musicGain);
        
        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + duration);
        osc2.stop(time + duration);
    }

    playBrushHat(time, velocity = 0.05) {
        // Create noise buffer
        const bufferSize = this.ctx.sampleRate * 0.1; // 100ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(9000, time);
        filter.Q.setValueAtTime(3, time);
        
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(velocity, time);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
        
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.musicGain);
        
        noise.start(time);
        noise.stop(time + 0.1);
    }

    // ==========================================================================
    // AMBIENT CASINO BACKGROUND HUM (Chatter & Slots rumble)
    // ==========================================================================
    startAmbientNoise() {
        // Generate 4 seconds of looping low-end brown/pink noise
        const bufferSize = this.ctx.sampleRate * 4.0;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Create pink noise approximation
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
            data[i] *= 0.05; // Scale down
            b6 = white * 0.115926;
        }

        this.ambientSource = this.ctx.createBufferSource();
        this.ambientSource.buffer = buffer;
        this.ambientSource.loop = true;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 350; // Keep it low and warm (chatter rumble)
        
        // LFO to modulate ambient level slightly
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 0.15; // very slow, 6 seconds wave
        
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 0.03; // modulation depth
        
        const ambientVol = this.ctx.createGain();
        ambientVol.gain.value = 0.06;

        lfo.connect(lfoGain);
        lfoGain.connect(ambientVol.gain);
        
        this.ambientSource.connect(filter);
        filter.connect(ambientVol);
        ambientVol.connect(this.ambientGain);
        
        lfo.start();
        this.ambientSource.start();
        
        // Schedule occasional slot machine pings in the distance
        this.scheduleRandomSlots();
    }

    scheduleRandomSlots() {
        if (!this.ctx) return;
        
        const delay = 4000 + Math.random() * 8000; // 4 to 12 seconds
        setTimeout(() => {
            if (this.sfxEnabled) {
                this.playDistantSlotChime();
            }
            this.scheduleRandomSlots();
        }, delay);
    }

    playDistantSlotChime() {
        if (!this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        // High pitched happy arpeggio with high reverb/delay simulated
        const notes = [587.33, 659.25, 698.46, 783.99, 880.00]; // D5, E5, F5, G5, A5
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'triangle';
        filter.type = 'bandpass';
        filter.frequency.value = 1500;
        filter.Q.value = 1;
        
        gain.gain.setValueAtTime(0, now);
        
        // Distant slot sequence
        notes.forEach((freq, idx) => {
            const noteTime = now + (idx * 0.08);
            osc.frequency.setValueAtTime(freq, noteTime);
            gain.gain.setValueAtTime(0.015, noteTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, noteTime + 0.25);
        });
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ambientGain);
        
        osc.start(now);
        osc.stop(now + 1.0);
    }

    // ==========================================================================
    // SOUND EFFECTS (SFX) SYNTHESIS
    // ==========================================================================
    
    // 1. Card deal slide
    playCardDeal() {
        if (!this.sfxEnabled || !this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        // Fast white noise sweep
        const bufferSize = this.ctx.sampleRate * 0.12; // 120ms
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2200, now);
        filter.frequency.exponentialRampToValueAtTime(400, now + 0.1);
        filter.Q.value = 2;
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        
        source.start(now);
        source.stop(now + 0.12);
    }

    // 2. Chip stack clinking
    playChipClink() {
        if (!this.sfxEnabled || !this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        // Multi-layered high metal pings
        const triggerPing = (delay, vol) => {
            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            const pitch = 2400 + Math.random() * 600;
            
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(pitch, now + delay);
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(pitch * 1.341, now + delay); // Metallic ratio
            
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(1500, now + delay);
            
            gain.gain.setValueAtTime(0, now + delay);
            gain.gain.linearRampToValueAtTime(vol, now + delay + 0.002);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.06);
            
            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            
            osc1.start(now + delay);
            osc2.start(now + delay);
            osc1.stop(now + delay + 0.08);
            osc2.stop(now + delay + 0.08);
        };
        
        // 3 pings in rapid succession (simulating a chip placing)
        triggerPing(0.0, 0.15);
        triggerPing(0.015, 0.08);
        triggerPing(0.035, 0.04);
    }

    // 3. Card click selection
    playCardClick() {
        if (!this.sfxEnabled || !this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
        
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        
        osc.connect(gain);
        gain.connect(this.sfxGain);
        
        osc.start(now);
        osc.stop(now + 0.05);
    }

    // 4. Large winning chimes (fanfare)
    playWinFanfare() {
        if (!this.sfxEnabled || !this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        // Upward glowing arpeggio C major 9th: C4, E4, G4, B4, D5, G5
        const freqs = [261.63, 329.63, 392.00, 493.88, 587.33, 783.99];
        
        freqs.forEach((freq, idx) => {
            const delay = idx * 0.08;
            const osc = this.ctx.createOscillator();
            const oscHarmonic = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + delay);
            
            // Retro chime vibrato
            oscHarmonic.type = 'sine';
            oscHarmonic.frequency.setValueAtTime(freq * 2.003, now + delay);
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1200, now + delay);
            
            gain.gain.setValueAtTime(0, now + delay);
            gain.gain.linearRampToValueAtTime(0.12, now + delay + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.6);
            
            osc.connect(filter);
            oscHarmonic.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            
            osc.start(now + delay);
            oscHarmonic.start(now + delay);
            osc.stop(now + delay + 0.7);
            oscHarmonic.stop(now + delay + 0.7);
        });
        
        // Ending ring chime
        setTimeout(() => {
            this.playGlissando(now + 0.5);
        }, 10);
    }

    playGlissando(startTime) {
        // High rapid cascade
        const cascade = [880, 987.77, 1046.50, 1174.66, 1318.51, 1567.98, 2093];
        cascade.forEach((freq, i) => {
            const delay = i * 0.04;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, startTime + delay);
            
            gain.gain.setValueAtTime(0, startTime + delay);
            gain.gain.linearRampToValueAtTime(0.04, startTime + delay + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + delay + 0.2);
            
            osc.connect(gain);
            gain.connect(this.sfxGain);
            
            osc.start(startTime + delay);
            osc.stop(startTime + delay + 0.22);
        });
    }

    // 5. Lose sound
    playLoseSound() {
        if (!this.sfxEnabled || !this.ctx || this.ctx.state === 'suspended') return;
        const now = this.ctx.currentTime;
        
        // Descending detuned minor chord
        const roots = [196.00, 233.08, 277.18]; // G3, Bb3, Db3 (Diminished tri-tone chord)
        
        roots.forEach((freq) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.linearRampToValueAtTime(freq * 0.6, now + 0.8); // Sliding pitch drop
            
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(300, now);
            
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.sfxGain);
            
            osc.start(now);
            osc.stop(now + 0.85);
        });
    }
}

// Global audio object reference
const AudioEngine = new CasinoAudio();
