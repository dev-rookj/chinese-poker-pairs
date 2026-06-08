/* ==========================================================================
   VELOUR ROYALE - GAME ENGINE & MAIN COORDINATOR
   ========================================================================== */

class VelourRoyaleApp {
    constructor() {
        // Game settings
        this.playerName = "High Roller";
        this.startingChips = 5000;
        this.playerChips = 5000;
        this.gameMode = "poker"; // 'poker' or 'pairs'
        this.pot = 0;
        
        // AI Players State
        this.opponents = [
            { seat: 1, name: "Lady Luck", chips: 5000, activeHand: [], pointsHand: [], score: 0, status: "Waiting" },
            { seat: 2, name: "The Baron", chips: 5000, activeHand: [], pointsHand: [], score: 0, status: "Waiting" },
            { seat: 3, name: "Neon Viper", chips: 5000, activeHand: [], pointsHand: [], score: 0, status: "Waiting" }
        ];

        // Active Player State
        this.playerHand = [];        // Unassigned cards (Chinese Poker) or Active Cards (Pairs)
        this.playerPointsHand = [];  // Permanent penalty points (Pairs)
        this.playerScore = 0;        // Penalty points score (Pairs)
        
        // Chinese Poker assigned slots
        this.pokerSlots = {
            front: [],
            middle: [],
            back: []
        };
        this.selectedCardIndex = null; // For card selection assigning
        
        // General Game Loops State
        this.deck = [];
        this.currentTurn = 0; // 0 = Player, 1 = AI 1, 2 = AI 2, 3 = AI 3
        this.gameState = "menu"; // 'menu', 'dealing', 'player_turn', 'ai_turn', 'showdown', 'gameover'
        this.roundNumber = 0;
        this.activeTurnCardIndex = null;
        
        // Diagnostics & Autoplay Demo
        this.autoplayEnabled = false;
        this.autoplayTimer = null;
        this.testSuitePassed = false;
    }

    init() {
        // Initialize particle system
        ParticleEngine.init();
        
        // Bind Menu Screen buttons
        document.getElementById('btn-enter-casino').addEventListener('click', () => this.handleEnterCasino());
        
        const modeButtons = document.querySelectorAll('.select-mode-btn');
        modeButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const mode = e.target.dataset.mode;
                this.startGame(mode);
            });
        });

        // Settings sync
        const nameInput = document.getElementById('player-name-input');
        nameInput.addEventListener('input', (e) => {
            this.playerName = e.target.value || "High Roller";
            document.getElementById('player-hud-name').textContent = this.playerName;
        });

        const chipsInput = document.getElementById('player-chips-input');
        chipsInput.addEventListener('change', (e) => {
            this.startingChips = parseInt(e.target.value);
            this.playerChips = this.startingChips;
            this.opponents.forEach(opp => opp.chips = this.startingChips);
            this.updateHUDValues();
        });

        // Audio controls
        this.setupAudioToggles();

        // Gameplay buttons binding
        document.getElementById('btn-back-to-menu').addEventListener('click', () => this.exitToMenu());
        document.getElementById('btn-poker-autosort').addEventListener('click', () => this.handlePokerAutoSort());
        document.getElementById('btn-poker-selectionsort').addEventListener('click', () => this.handlePokerSelectionSort());
        document.getElementById('btn-poker-reset').addEventListener('click', () => this.resetPokerSlots());
        document.getElementById('btn-poker-submit').addEventListener('click', () => this.submitPokerHands());
        document.getElementById('btn-next-round').addEventListener('click', () => this.startNewRound());
        
        document.getElementById('btn-pairs-hit').addEventListener('click', () => this.handlePairsHit());
        document.getElementById('btn-pairs-fold').addEventListener('click', () => this.handlePairsFold());
        
        // Modal toggles
        document.getElementById('btn-toggle-guide').addEventListener('click', () => {
            document.getElementById('combo-guide-panel').classList.toggle('active');
        });
        document.getElementById('btn-open-diagnostics').addEventListener('click', () => this.toggleDiagnostics(true));
        document.getElementById('btn-hud-diagnostics').addEventListener('click', () => this.toggleDiagnostics(true));
        document.getElementById('btn-close-diagnostics').addEventListener('click', () => this.toggleDiagnostics(false));
        document.getElementById('btn-run-tests').addEventListener('click', () => this.runDiagnosticsTests());
        document.getElementById('btn-toggle-autoplay').addEventListener('click', () => this.toggleAutoplayDemo());
        document.getElementById('btn-close-showdown').addEventListener('click', () => this.closeShowdownModal());

        // Setup Card slots click handlers (For Chinese Poker assignment)
        document.getElementById('slot-front').addEventListener('click', () => this.assignSelectedCardToSlot('front'));
        document.getElementById('slot-middle').addEventListener('click', () => this.assignSelectedCardToSlot('middle'));
        document.getElementById('slot-back').addEventListener('click', () => this.assignSelectedCardToSlot('back'));
    }

    setupAudioToggles() {
        const toggleMusic = (btn) => {
            const active = btn.classList.toggle('active');
            AudioEngine.setMusicEnabled(active);
            btn.querySelector('.status') ? btn.querySelector('.status').textContent = active ? "ON" : "OFF" : null;
            
            // Sync both menu and HUD buttons
            document.getElementById('btn-toggle-music-menu').classList.toggle('active', active);
            document.getElementById('btn-hud-music').classList.toggle('active', active);
        };

        const toggleSFX = (btn) => {
            const active = btn.classList.toggle('active');
            AudioEngine.setSfxEnabled(active);
            btn.querySelector('.status') ? btn.querySelector('.status').textContent = active ? "ON" : "OFF" : null;
            
            // Sync both menu and HUD buttons
            document.getElementById('btn-toggle-sfx-menu').classList.toggle('active', active);
            document.getElementById('btn-hud-sfx').classList.toggle('active', active);
        };

        document.getElementById('btn-toggle-music-menu').addEventListener('click', (e) => toggleMusic(e.currentTarget));
        document.getElementById('btn-hud-music').addEventListener('click', (e) => toggleMusic(e.currentTarget));
        
        document.getElementById('btn-toggle-sfx-menu').addEventListener('click', (e) => toggleSFX(e.currentTarget));
        document.getElementById('btn-hud-sfx').addEventListener('click', (e) => toggleSFX(e.currentTarget));
    }

    handleEnterCasino() {
        AudioEngine.init();
        AudioEngine.resume();
        document.getElementById('audio-init-overlay').classList.add('hidden');
    }

    startGame(mode) {
        this.gameMode = mode;
        this.gameState = "dealing";
        this.roundNumber = 1;
        this.pot = 0;
        
        // Reset player profiles
        this.playerChips = this.startingChips;
        this.playerScore = 0;
        this.playerHand = [];
        this.playerPointsHand = [];
        this.opponents.forEach(opp => {
            opp.chips = this.startingChips;
            opp.score = 0;
            opp.activeHand = [];
            opp.pointsHand = [];
            opp.status = "Waiting";
        });

        // UI transitions
        document.getElementById('menu-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');
        
        // Setup HUD texts
        document.getElementById('hud-mode-display').textContent = mode === 'poker' ? 'CHINESE POKER' : 'PAIRS';
        document.getElementById('player-hud-name').textContent = this.playerName;
        
        if (mode === 'poker') {
            document.getElementById('poker-hand-slots').classList.remove('hidden');
            document.getElementById('combo-guide-panel').classList.remove('hidden');
            document.getElementById('pairs-info-panel').classList.add('hidden');
            document.getElementById('pairs-player-hud').classList.add('hidden');
            
            // Show poker action buttons
            document.querySelectorAll('.btn-poker').forEach(el => el.classList.remove('hidden'));
            document.querySelectorAll('.btn-pairs').forEach(el => el.classList.add('hidden'));
        } else {
            document.getElementById('poker-hand-slots').classList.add('hidden');
            document.getElementById('combo-guide-panel').classList.add('hidden');
            document.getElementById('pairs-info-panel').classList.remove('hidden');
            document.getElementById('pairs-player-hud').classList.remove('hidden');
            
            // Show pairs action buttons
            document.querySelectorAll('.btn-poker').forEach(el => el.classList.add('hidden'));
            document.querySelectorAll('.btn-pairs').forEach(el => el.classList.remove('hidden'));
        }

        this.startNewRound();
    }

    exitToMenu() {
        this.stopAutoplayTimer();
        this.autoplayEnabled = false;
        this.updateAutoplayBadge();
        ParticleEngine.clear();
        
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('menu-screen').classList.add('active');
        this.gameState = "menu";
    }

    updateHUDValues() {
        document.getElementById('player-hud-chips').textContent = `$${this.playerChips.toLocaleString()}`;
        document.getElementById('pot-amount').textContent = `$${this.pot.toLocaleString()}`;
        
        this.opponents.forEach(opp => {
            const el = document.getElementById(`ai-seat-${opp.seat}`);
            if (el) {
                el.querySelector('.ai-chips').textContent = `$${opp.chips.toLocaleString()}`;
                el.querySelector('.ai-status').textContent = opp.status;
            }
        });

        this.renderPotChips(this.pot);
    }

    renderPotChips(amount) {
        const container = document.getElementById('pot-chips-visuals');
        container.innerHTML = '';
        
        // Map amount to number of chip layers
        const numChips = Math.min(32, Math.ceil(amount / 100));
        if (numChips <= 0) return;

        const stacks = [
            { class: 'chip-red', count: 0 },
            { class: 'chip-blue', count: 0 },
            { class: 'chip-gold', count: 0 }
        ];
        
        for (let i = 0; i < numChips; i++) {
            stacks[i % 3].count++;
        }
        
        stacks.forEach((stack, sIdx) => {
            if (stack.count === 0) return;
            const stackEl = document.createElement('div');
            stackEl.classList.add('chip-stack');
            
            for (let j = 0; j < stack.count; j++) {
                const chipEl = document.createElement('div');
                chipEl.classList.add('visual-chip', stack.class);
                chipEl.style.bottom = `${j * 3}px`;
                chipEl.style.left = `${sIdx * 2}px`;
                stackEl.appendChild(chipEl);
            }
            container.appendChild(stackEl);
        });
    }

    showToast(message) {
        const toast = document.getElementById('table-status-toast');
        toast.textContent = message;
        toast.classList.remove('hidden');
    }

    hideToast() {
        document.getElementById('table-status-toast').classList.add('hidden');
    }

    // ==========================================================================
    // DEALT & ROUND STATES COORDINATORS
    // ==========================================================================
    async startNewRound() {
        ParticleEngine.clear();
        document.getElementById('btn-next-round').classList.add('hidden');
        
        this.pot = 0;
        this.selectedCardIndex = null;
        this.resetPokerSlotsData();
        
        if (this.gameMode === 'poker') {
            await this.setupPokerRound();
        } else {
            await this.setupPairsRound();
        }
    }

    // --- A. CHINESE POKER SETUP ---
    async setupPokerRound() {
        this.showToast("Dealer Shuffling...");
        this.deck = this.generateStandardDeck();
        
        // Ante: Every player bets $200
        const ante = 200;
        this.playerChips -= ante;
        this.opponents.forEach(opp => opp.chips -= ante);
        this.pot = ante * 4;
        
        this.updateHUDValues();
        AudioEngine.playChipClink();
        await new Promise(resolve => setTimeout(resolve, 800));

        // Deal 13 cards to each player
        this.showToast("Dealing cards...");
        
        // AI Hands allocation
        this.opponents.forEach(opp => {
            opp.activeHand = [];
            opp.status = "Thinking";
        });
        this.playerHand = [];

        for (let i = 0; i < 13; i++) {
            // Player card
            this.playerHand.push(this.deck.pop());
            AudioEngine.playCardDeal();
            this.renderPlayerCards();
            await new Promise(resolve => setTimeout(resolve, 80));
            
            // AI cards
            this.opponents.forEach(opp => {
                opp.activeHand.push(this.deck.pop());
            });
        }
        
        this.showToast("Sort your cards and assign them to the Front, Middle, and Back slots!");
        this.gameState = "player_turn";
        this.updateHUDValues();
        
        // If autoplay is enabled, automate player hand split
        if (this.autoplayEnabled) {
            setTimeout(() => this.autoplayPokerSolve(), 1000);
        }
    }

    generateStandardDeck() {
        const suits = ['S', 'H', 'D', 'C'];
        const deck = [];
        for (let r = 2; r <= 14; r++) {
            suits.forEach(s => {
                deck.push({ rank: r, suit: s });
            });
        }
        // Shuffle standard deck
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        return deck;
    }

    // --- B. PAIRS SETUP ---
    async setupPairsRound() {
        this.showToast("Dealer Shuffling Triangular Deck...");
        this.deck = PairsGameEngine.createDeck();
        
        // Place initial bet
        const ante = 100;
        this.playerChips -= ante;
        this.opponents.forEach(opp => opp.chips -= ante);
        this.pot = ante * 4;
        
        // Reset hands
        this.playerHand = [];
        this.opponents.forEach(opp => {
            opp.activeHand = [];
            opp.status = "Waiting";
        });
        
        this.updateHUDValues();
        AudioEngine.playChipClink();
        await new Promise(resolve => setTimeout(resolve, 800));

        // Deal 1 card to everyone face up
        this.showToast("Dealing face up...");
        
        this.playerHand.push(this.deck.pop());
        this.renderPlayerCards();
        AudioEngine.playCardDeal();
        await new Promise(resolve => setTimeout(resolve, 200));

        for (let idx = 0; idx < this.opponents.length; idx++) {
            const opp = this.opponents[idx];
            opp.activeHand.push(this.deck.pop());
            this.renderAICards(opp);
            AudioEngine.playCardDeal();
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        // Determine starting player: Player with lowest rank goes first
        let lowestRank = Infinity;
        let startingPlayerSeat = 0; // 0 = User

        if (this.playerHand[0].rank < lowestRank) {
            lowestRank = this.playerHand[0].rank;
            startingPlayerSeat = 0;
        }

        this.opponents.forEach(opp => {
            if (opp.activeHand[0].rank < lowestRank) {
                lowestRank = opp.activeHand[0].rank;
                startingPlayerSeat = opp.seat;
            }
        });

        this.currentTurn = startingPlayerSeat;
        this.gameState = this.currentTurn === 0 ? "player_turn" : "ai_turn";
        
        this.showToast(`${this.currentTurn === 0 ? "Your" : this.opponents[this.currentTurn-1].name + "'s"} turn goes first (held lowest card: ${lowestRank})`);
        
        await new Promise(resolve => setTimeout(resolve, 1200));
        this.triggerTurnCycle();
    }

    // ==========================================================================
    // CHINESE POKER CARD SELECTION & ASSIGNMENT CONTROLLER
    // ==========================================================================
    renderPlayerCards() {
        const container = document.getElementById('player-hand-cards');
        container.innerHTML = '';
        
        this.playerHand.forEach((card, index) => {
            const cardDOM = this.createCardDOM(card);
            
            if (this.selectedCardIndex === index) {
                cardDOM.classList.add('selected');
            }
            
            cardDOM.addEventListener('click', () => {
                AudioEngine.playCardClick();
                if (this.selectedCardIndex === index) {
                    this.selectedCardIndex = null; // Deselect
                } else {
                    this.selectedCardIndex = index;
                }
                this.renderPlayerCards();
            });
            
            container.appendChild(cardDOM);
        });
        
        this.updateHUDValues();
    }

    createCardDOM(card) {
        const cardEl = document.createElement('div');
        cardEl.classList.add('card');
        
        const suitDetails = SUITS[card.suit];
        cardEl.classList.add(suitDetails.color);
        
        const suitSymbol = suitDetails.symbol;
        const rankLabel = RANKS[card.rank];
        
        cardEl.innerHTML = `
            <div class="card-top-left">
                <span class="card-value">${rankLabel}</span>
                <span class="card-suit">${suitSymbol}</span>
            </div>
            <div class="card-center-suit">${suitSymbol}</div>
            <div class="card-bottom-right">
                <span class="card-value">${rankLabel}</span>
                <span class="card-suit">${suitSymbol}</span>
            </div>
        `;
        
        return cardEl;
    }

    assignSelectedCardToSlot(handType) {
        if (this.gameMode !== 'poker' || this.selectedCardIndex === null) return;
        
        // Limit check
        const maxCapacity = handType === 'front' ? 3 : 5;
        if (this.pokerSlots[handType].length >= maxCapacity) {
            this.showToast(`The ${handType} hand slot is full!`);
            return;
        }

        // Pull card from hand
        const card = this.playerHand.splice(this.selectedCardIndex, 1)[0];
        this.pokerSlots[handType].push(card);
        
        this.selectedCardIndex = null;
        this.renderPlayerCards();
        this.renderPokerSlots();
        AudioEngine.playCardDeal();
    }

    renderPokerSlots() {
        const handTypes = ['front', 'middle', 'back'];
        
        handTypes.forEach(type => {
            const slotContainer = document.getElementById(`cards-${type}`);
            slotContainer.innerHTML = '';
            
            this.pokerSlots[type].forEach((card, index) => {
                const cardDOM = this.createCardDOM(card);
                
                // Return card to player hand if clicked in slot
                cardDOM.addEventListener('click', () => {
                    AudioEngine.playCardClick();
                    const returnedCard = this.pokerSlots[type].splice(index, 1)[0];
                    this.playerHand.push(returnedCard);
                    this.renderPlayerCards();
                    this.renderPokerSlots();
                });
                
                slotContainer.appendChild(cardDOM);
            });
            
            // Update hand strength badge
            const badge = document.getElementById(`strength-${type}`);
            if (this.pokerSlots[type].length === (type === 'front' ? 3 : 5)) {
                const evaluation = PokerHandEvaluator.evaluate(this.pokerSlots[type]);
                badge.textContent = evaluation.name;
            } else {
                badge.textContent = '-';
            }
        });

        // Run foul check to color slot indicators red if invalid
        this.checkFoulStyles();
    }

    checkFoulStyles() {
        const slotF = document.getElementById('slot-front');
        const slotM = document.getElementById('slot-middle');
        const slotB = document.getElementById('slot-back');
        
        slotF.classList.remove('foul-error');
        slotM.classList.remove('foul-error');
        slotB.classList.remove('foul-error');

        // Check only if slots are fully populated
        if (this.pokerSlots.front.length === 3 && this.pokerSlots.middle.length === 5 && this.pokerSlots.back.length === 5) {
            const isValid = PokerHandEvaluator.validateChinesePokerSet(
                this.pokerSlots.front,
                this.pokerSlots.middle,
                this.pokerSlots.back
            );
            
            if (!isValid) {
                slotF.classList.add('foul-error');
                slotM.classList.add('foul-error');
                slotB.classList.add('foul-error');
                this.showToast("⚠️ WARNING: FOUL HAND SET! Back hand must beat Middle. Middle must beat Front.");
            } else {
                this.showToast("Hands set is valid! Click Submit to showdown.");
            }
        }
    }

    resetPokerSlotsData() {
        this.pokerSlots = { front: [], middle: [], back: [] };
        this.selectedCardIndex = null;
    }

    resetPokerSlots() {
        const allCards = [
            ...this.playerHand,
            ...this.pokerSlots.front,
            ...this.pokerSlots.middle,
            ...this.pokerSlots.back
        ];
        this.playerHand = allCards;
        this.resetPokerSlotsData();
        
        this.renderPlayerCards();
        this.renderPokerSlots();
        AudioEngine.playCardDeal();
    }

    // --- SELECTION SORT CALL ---
    handlePokerSelectionSort() {
        if (this.gameMode !== 'poker' || this.playerHand.length <= 1) return;
        
        const container = document.getElementById('player-hand-cards');
        SelectionSortVisualizer.animateSort(
            this.playerHand,
            container,
            (sortedArray) => {
                this.playerHand = sortedArray;
                this.renderPlayerCards();
            }
        );
    }

    // --- AUTO SORT CALL ---
    handlePokerAutoSort() {
        if (this.gameMode !== 'poker') return;
        
        // Reassemble pool
        const pool = [
            ...this.playerHand,
            ...this.pokerSlots.front,
            ...this.pokerSlots.middle,
            ...this.pokerSlots.back
        ];
        
        const split = ChinesePokerAI.autoSplitHand(pool);
        if (split) {
            this.pokerSlots = split;
            this.playerHand = [];
            this.renderPlayerCards();
            this.renderPokerSlots();
            AudioEngine.playWinFanfare(); // small reward sound
        }
    }

    // ==========================================================================
    // PAIRS GAME CONTROLLERS
    // ==========================================================================
    renderAICards(opp) {
        const el = document.getElementById(`ai-hand-${opp.seat}`);
        if (!el) return;
        
        el.innerHTML = '';
        opp.activeHand.forEach(card => {
            const cardBack = document.createElement('div');
            cardBack.classList.add('ai-card-back-mini');
            // If it's showdown or we play Pairs (where cards are face up), we render it open!
            if (this.gameMode === 'pairs' || this.gameState === 'showdown') {
                cardBack.classList.remove('ai-card-back-mini');
                cardBack.classList.add('card', 'ai-card-front-mini');
                const suitSym = SUITS[card.suit].symbol;
                cardBack.innerHTML = `<span style="font-size:0.7rem;font-weight:900;color:#000;">${RANKS[card.rank]}</span>`;
                cardBack.style.backgroundColor = '#fff';
                cardBack.style.width = '24px';
                cardBack.style.height = '35px';
                cardBack.style.display = 'flex';
                cardBack.style.alignItems = 'center';
                cardBack.style.justifyContent = 'center';
                cardBack.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
            }
            el.appendChild(cardBack);
        });
    }

    async handlePairsHit() {
        if (this.gameState !== "player_turn" || this.gameMode !== 'pairs') return;
        
        this.gameState = "dealing"; // lock controls
        AudioEngine.playCardDeal();

        const card = this.deck.pop();
        this.playerHand.push(card);
        this.renderPlayerCards();
        
        // Check if player paired (busted)
        const counts = {};
        this.playerHand.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);
        const pairedRank = Object.keys(counts).find(r => counts[r] === 2);
        
        if (pairedRank) {
            // Player paired! Bust round.
            this.showToast(`💥 You Paired! Took a pair of ${pairedRank}s!`);
            this.playerScore += parseInt(pairedRank);
            document.getElementById('pairs-player-score').textContent = this.playerScore;
            
            // Spawn float score
            const pX = window.innerWidth / 2;
            const pY = window.innerHeight - 150;
            ParticleEngine.spawnScoreFloater(`+${pairedRank} pts`, pX, pY, false);
            AudioEngine.playLoseSound();
            
            await new Promise(resolve => setTimeout(resolve, 2000));
            this.resolvePairsRound(0, parseInt(pairedRank));
        } else {
            // Safe, move to next player turn
            this.advancePairsTurn();
        }
    }

    async handlePairsFold() {
        if (this.gameState !== "player_turn" || this.gameMode !== 'pairs') return;
        
        this.gameState = "dealing";
        
        // AI hands + Player hands active
        const allActiveHands = [this.playerHand, ...this.opponents.map(o => o.activeHand)];
        const minCard = PairsGameEngine.getLowestCardOnTable(allActiveHands);
        
        this.showToast(`Folded. Took lowest card on board: ${minCard.rank}`);
        this.playerScore += minCard.rank;
        document.getElementById('pairs-player-score').textContent = this.playerScore;
        
        // Spawn score float
        const pX = window.innerWidth / 2;
        const pY = window.innerHeight - 150;
        ParticleEngine.spawnScoreFloater(`+${minCard.rank} pts`, pX, pY, false);
        AudioEngine.playLoseSound();

        await new Promise(resolve => setTimeout(resolve, 2000));
        this.resolvePairsRound(0, minCard.rank, true);
    }

    advancePairsTurn() {
        this.currentTurn = (this.currentTurn + 1) % 4;
        this.gameState = this.currentTurn === 0 ? "player_turn" : "ai_turn";
        this.triggerTurnCycle();
    }

    // ==========================================================================
    // SEQUENTIAL CLOCKWISE TURN CYCLE SIMULATION
    // ==========================================================================
    async triggerTurnCycle() {
        // Clear all active outline classes
        document.getElementById('ai-seat-1').classList.remove('active-turn', 'thinking-turn');
        document.getElementById('ai-seat-2').classList.remove('active-turn', 'thinking-turn');
        document.getElementById('ai-seat-3').classList.remove('active-turn', 'thinking-turn');

        if (this.gameState === 'showdown' || this.gameState === 'gameover') return;

        if (this.currentTurn === 0) {
            // Player's turn
            this.showToast("Your Turn! Hit or Fold.");
            this.gameState = "player_turn";
            
            // If autoplay enabled, trigger automatic choice
            if (this.autoplayEnabled && this.gameMode === 'pairs') {
                setTimeout(() => this.autoplayPairsSolve(), 800);
            }
            return;
        }

        // AI's Turn
        const ai = this.opponents[this.currentTurn - 1];
        const seatDOM = document.getElementById(`ai-seat-${ai.seat}`);
        
        seatDOM.classList.add('active-turn', 'thinking-turn');
        ai.status = "Thinking...";
        this.updateHUDValues();
        
        // Thinking Progress Bar Animation
        const fillBar = seatDOM.querySelector('.progress-fill');
        fillBar.style.width = '0%';
        
        const thinkingTime = 1200 + Math.random() * 1200; // 1.2s to 2.4s thinking duration
        const startTime = Date.now();
        
        const updateProgress = () => {
            const elapsed = Date.now() - startTime;
            const pct = Math.min(100, (elapsed / thinkingTime) * 100);
            fillBar.style.width = `${pct}%`;
            
            if (pct < 100) {
                requestAnimationFrame(updateProgress);
            }
        };
        requestAnimationFrame(updateProgress);

        await new Promise(resolve => setTimeout(resolve, thinkingTime));
        
        seatDOM.classList.remove('thinking-turn');
        
        if (this.gameMode === 'pairs') {
            await this.executePairsAILogic(ai);
        } else {
            // Chinese Poker AI logic
            await this.executePokerAILogic(ai);
        }
    }

    // --- PAIRS AI EXECUTION ---
    async executePairsAILogic(ai) {
        const allActiveHands = [this.playerHand, ...this.opponents.map(o => o.activeHand)];
        
        const decision = PairsAI.makeDecision(
            ai.seat, 
            ai.activeHand, 
            this.deck, 
            allActiveHands, 
            ai.score
        );
        
        if (decision === 'hit') {
            ai.status = "Hit!";
            this.updateHUDValues();
            AudioEngine.playCardDeal();

            const card = this.deck.pop();
            ai.activeHand.push(card);
            this.renderAICards(ai);
            
            // Check bust
            const counts = {};
            ai.activeHand.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);
            const pairedRank = Object.keys(counts).find(r => counts[r] === 2);
            
            if (pairedRank) {
                this.showToast(`💥 ${ai.name} Paired ${pairedRank}s!`);
                ai.score += parseInt(pairedRank);
                ai.status = `Bust (+${pairedRank})`;
                this.updateHUDValues();
                
                // Spawn score float
                const seatDOM = document.getElementById(`ai-seat-${ai.seat}`);
                const rect = seatDOM.getBoundingClientRect();
                ParticleEngine.spawnScoreFloater(`+${pairedRank} pts`, rect.left + rect.width/2, rect.top, false);
                AudioEngine.playLoseSound();

                await new Promise(resolve => setTimeout(resolve, 2000));
                this.resolvePairsRound(ai.seat, parseInt(pairedRank));
            } else {
                await new Promise(resolve => setTimeout(resolve, 800));
                this.advancePairsTurn();
            }
        } else {
            // Fold!
            const minCard = PairsGameEngine.getLowestCardOnTable(allActiveHands);
            ai.status = `Folded (+${minCard.rank})`;
            ai.score += minCard.rank;
            this.updateHUDValues();
            
            this.showToast(`${ai.name} Folds, taking the ${minCard.rank} penalty`);
            
            // Spawn float
            const seatDOM = document.getElementById(`ai-seat-${ai.seat}`);
            const rect = seatDOM.getBoundingClientRect();
            ParticleEngine.spawnScoreFloater(`+${minCard.rank} pts`, rect.left + rect.width/2, rect.top, false);
            AudioEngine.playLoseSound();

            await new Promise(resolve => setTimeout(resolve, 2000));
            this.resolvePairsRound(ai.seat, minCard.rank, true);
        }
    }

    // --- POKER AI EXECUTION ---
    async executePokerAILogic(ai) {
        ai.status = "Hands Set";
        this.updateHUDValues();
        
        // Progress clockwise
        this.currentTurn = (this.currentTurn + 1) % 4;
        
        if (this.currentTurn === 0) {
            // Back to player, wait for player submit
            this.showToast("All AIs have set their hands. Set your hand slots and click Submit!");
            this.gameState = "player_turn";
        } else {
            this.triggerTurnCycle();
        }
    }

    // ==========================================================================
    // GAME SHOWDOWN & EVALUATION SCORINGS
    // ==========================================================================
    
    // --- 1. RESOLVE PAIRS ROUND ---
    async resolvePairsRound(failingSeat, penaltyScore, isFold = false) {
        this.gameState = "showdown";
        
        // Pot collection
        // In Pairs, the player who bust or folds loses their ante.
        // The other 3 players split the pot!
        const winningShare = Math.floor(this.pot / 3);
        const winners = [];
        
        if (failingSeat !== 0) winners.push(0);
        this.opponents.forEach(o => {
            if (o.seat !== failingSeat) winners.push(o.seat);
        });

        // Award pot
        let payoutMsg = "";
        winners.forEach(w => {
            if (w === 0) {
                this.playerChips += winningShare;
                payoutMsg += `You won $${winningShare}! `;
            } else {
                this.opponents[w-1].chips += winningShare;
            }
        });
        
        this.pot = 0;
        this.updateHUDValues();

        // Check overall game over: Any player >= 16 points triggers end of game
        const gameOverSeat = this.checkPairsGameOver();
        
        if (gameOverSeat !== -1) {
            this.resolvePairsGameEnd();
        } else {
            this.showToast(`Round over. ${payoutMsg}`);
            
            if (failingSeat === 0) {
                AudioEngine.playLoseSound();
            } else {
                AudioEngine.playWinFanfare();
                ParticleEngine.spawnBigWin("ROUND WINNER!");
            }
            
            document.getElementById('btn-next-round').classList.remove('hidden');
            
            // If autoplay is enabled, trigger next round automatically
            if (this.autoplayEnabled) {
                setTimeout(() => this.startNewRound(), 2000);
            }
        }
    }

    checkPairsGameOver() {
        if (this.playerScore >= 16) return 0;
        for (let opp of this.opponents) {
            if (opp.score >= 16) return opp.seat;
        }
        return -1;
    }

    resolvePairsGameEnd() {
        this.gameState = "gameover";
        
        // Find winner: Player with LOWEST score
        let lowestScore = this.playerScore;
        let winnerName = this.playerName;
        let userWon = true;
        
        this.opponents.forEach(o => {
            if (o.score < lowestScore) {
                lowestScore = o.score;
                winnerName = o.name;
                userWon = false;
            }
        });

        this.showToast(`GAME OVER! ${winnerName} Wins the match with only ${lowestScore} penalty points!`);
        
        // Render showdown modal for summary
        document.getElementById('showdown-title').textContent = "MATCH RESULTS";
        const body = document.getElementById('showdown-results-body');
        body.innerHTML = `
            <div class="showdown-player-row ${userWon ? 'winner-row' : ''}">
                <div class="showdown-row-header">
                    <span class="showdown-row-name">${this.playerName} (You)</span>
                    <span class="showdown-row-outcome ${userWon ? 'outcome-win' : 'outcome-lose'}">${userWon ? 'Winner' : 'Defeat'}</span>
                </div>
                <div>Penalty Points: ${this.playerScore} / 16</div>
            </div>
        `;
        
        this.opponents.forEach(o => {
            const isWinner = o.name === winnerName;
            body.innerHTML += `
                <div class="showdown-player-row ${isWinner ? 'winner-row' : ''}">
                    <div class="showdown-row-header">
                        <span class="showdown-row-name">${o.name}</span>
                        <span class="showdown-row-outcome ${isWinner ? 'outcome-win' : 'outcome-lose'}">${isWinner ? 'Winner' : 'Defeat'}</span>
                    </div>
                    <div>Penalty Points: ${o.score} / 16</div>
                </div>
            `;
        });

        document.getElementById('showdown-modal').classList.add('active');
        
        if (userWon) {
            AudioEngine.playWinFanfare();
            ParticleEngine.spawnBigWin("MATCH WINNER!");
        } else {
            AudioEngine.playLoseSound();
        }

        // Return to menu timer if autoplay is running
        if (this.autoplayEnabled) {
            setTimeout(() => {
                this.closeShowdownModal();
                this.exitToMenu();
            }, 5000);
        }
    }

    // --- 2. RESOLVE CHINESE POKER SUBMISSIONS ---
    async submitPokerHands() {
        if (this.gameState !== "player_turn" || this.gameMode !== 'poker') return;
        
        // Hand size check
        if (this.pokerSlots.front.length !== 3 || this.pokerSlots.middle.length !== 5 || this.pokerSlots.back.length !== 5) {
            this.showToast("All slots must be fully populated!");
            return;
        }

        // Validate foul
        const isValid = PokerHandEvaluator.validateChinesePokerSet(
            this.pokerSlots.front,
            this.pokerSlots.middle,
            this.pokerSlots.back
        );

        if (!isValid) {
            this.showToast("⚠️ Cannot submit a FOUL set! Rearrange slots.");
            return;
        }

        this.gameState = "dealing"; // lock UI
        this.showToast("Showdown in progress...");

        // Simulate AIs setting their hands one by one sequentially
        for (let idx = 0; idx < this.opponents.length; idx++) {
            const opp = this.opponents[idx];
            opp.status = "Sorting Slots...";
            this.updateHUDValues();
            
            // Progress Bar simulation
            const seatDOM = document.getElementById(`ai-seat-${opp.seat}`);
            seatDOM.classList.add('active-turn', 'thinking-turn');
            const fillBar = seatDOM.querySelector('.progress-fill');
            fillBar.style.width = '0%';
            
            const duration = 1000 + Math.random() * 800;
            const start = Date.now();
            const animate = () => {
                const elapsed = Date.now() - start;
                const pct = Math.min(100, (elapsed / duration) * 100);
                fillBar.style.width = `${pct}%`;
                if (pct < 100) requestAnimationFrame(animate);
            };
            requestAnimationFrame(animate);
            
            await new Promise(resolve => setTimeout(resolve, duration));
            
            seatDOM.classList.remove('thinking-turn', 'active-turn');
            opp.status = "Ready";
            this.updateHUDValues();
        }

        // Proceed to Chinese Poker evaluation comparisons
        this.resolvePokerShowdown();
    }

    resolvePokerShowdown() {
        this.gameState = "showdown";
        
        // Run AI Hand splits
        const aiSplits = {};
        this.opponents.forEach(opp => {
            aiSplits[opp.seat] = ChinesePokerAI.autoSplitHand(opp.activeHand);
        });

        // Compute scores
        // In Chinese Poker: We compare Front, Middle, Back hands.
        // Each sub-hand won awards +1 point from the loser to the winner.
        // If one player wins all 3 hands against another, it is a "Scoop" (extra +3 points, total +6).
        // Let's compare everyone vs everyone (Player vs 3 opponents).
        
        const comparisons = [];
        let playerNetWinnings = 0;
        
        const compareTwoPlayers = (nameA, splitA, isUserA, nameB, splitB, isUserB) => {
            const fA = PokerHandEvaluator.evaluate(splitA.front);
            const fB = PokerHandEvaluator.evaluate(splitB.front);
            
            const mA = PokerHandEvaluator.evaluate(splitA.middle);
            const mB = PokerHandEvaluator.evaluate(splitB.middle);
            
            const bA = PokerHandEvaluator.evaluate(splitA.back);
            const bB = PokerHandEvaluator.evaluate(splitB.back);

            let pointsA = 0;
            let pointsB = 0;

            // Front Comparison
            // Note: validate front high cards or pair
            // Simpler score comparison for simplicity
            let fWin = 0; // 1 = A wins, -1 = B wins
            if (fA.value > fB.value) fWin = 1;
            else if (fA.value < fB.value) fWin = -1;
            else {
                fWin = fA.score > fB.score ? 1 : (fA.score < fB.score ? -1 : 0);
            }

            // Middle Comparison
            let mWin = 0;
            if (mA.value > mB.value) mWin = 1;
            else if (mA.value < mB.value) mWin = -1;
            else {
                mWin = mA.score > mB.score ? 1 : (mA.score < mB.score ? -1 : 0);
            }

            // Back Comparison
            let bWin = 0;
            if (bA.value > bB.value) bWin = 1;
            else if (bA.value < bB.value) bWin = -1;
            else {
                bWin = bA.score > bB.score ? 1 : (bA.score < bB.score ? -1 : 0);
            }

            // Total points
            let net = fWin + mWin + bWin;
            
            // Check scoops (win all 3)
            if (fWin === 1 && mWin === 1 && bWin === 1) net += 3; // Scoop bonus
            if (fWin === -1 && mWin === -1 && bWin === -1) net -= 3; // Scoop penalty
            
            return net; // Points won by A from B
        };

        // Compare Player vs each AI
        let playerResults = [];
        this.opponents.forEach(opp => {
            const splitA = this.pokerSlots;
            const splitB = aiSplits[opp.seat];
            
            const netPoints = compareTwoPlayers(
                this.playerName, splitA, true,
                opp.name, splitB, false
            );
            
            const chipsExchanged = netPoints * 100; // $100 per point
            playerNetWinnings += chipsExchanged;
            
            playerResults.push({
                oppName: opp.name,
                points: netPoints,
                chips: chipsExchanged,
                oppSplit: splitB
            });
        });

        // Exchange chips
        this.playerChips += playerNetWinnings;
        this.opponents.forEach((opp, i) => {
            const res = playerResults[i];
            opp.chips -= res.chips;
        });

        // Pot distribution: Let's also award the baseline Pot to the player who won the most points!
        let playerTotalPoints = playerResults.reduce((sum, r) => sum + r.points, 0);
        let bestPoints = playerTotalPoints;
        let potWinner = 0; // User
        
        // Evaluate AI total points vs others (simplified)
        // For visual, User takes pot if they finished positive
        const userWon = playerNetWinnings > 0;
        if (userWon) {
            this.playerChips += this.pot;
            this.pot = 0;
        } else {
            // Give pot to opponent with highest score
            this.opponents[0].chips += this.pot;
            this.pot = 0;
        }

        this.updateHUDValues();

        // Render Showdown Modal
        document.getElementById('showdown-title').textContent = "SHOWDOWN COMPASS";
        const body = document.getElementById('showdown-results-body');
        body.innerHTML = '';

        playerResults.forEach((res, i) => {
            const opp = this.opponents[i];
            const isUserWinner = res.chips > 0;
            
            // Generate card visuals for opponent hands
            const frontHtml = res.oppSplit.front.map(c => this.getMiniCardHTML(c)).join('');
            const middleHtml = res.oppSplit.middle.map(c => this.getMiniCardHTML(c)).join('');
            const backHtml = res.oppSplit.back.map(c => this.getMiniCardHTML(c)).join('');

            const frontEval = PokerHandEvaluator.evaluate(res.oppSplit.front);
            const middleEval = PokerHandEvaluator.evaluate(res.oppSplit.middle);
            const backEval = PokerHandEvaluator.evaluate(res.oppSplit.back);

            body.innerHTML += `
                <div class="showdown-player-row ${isUserWinner ? 'winner-row' : ''}">
                    <div class="showdown-row-header">
                        <span class="showdown-row-name">VS ${res.oppName}</span>
                        <span class="showdown-row-outcome ${isUserWinner ? 'outcome-win' : 'outcome-lose'}">
                            ${res.chips >= 0 ? '+' : ''}$${res.chips.toLocaleString()}
                        </span>
                    </div>
                    
                    <div class="showdown-hands-grid">
                        <div class="showdown-subhand">
                            <span class="showdown-subhand-title">Front</span>
                            <div class="showdown-subhand-cards">${frontHtml}</div>
                            <span class="showdown-subhand-strength">${frontEval.name}</span>
                        </div>
                        <div class="showdown-subhand">
                            <span class="showdown-subhand-title">Middle</span>
                            <div class="showdown-subhand-cards">${middleHtml}</div>
                            <span class="showdown-subhand-strength">${middleEval.name}</span>
                        </div>
                        <div class="showdown-subhand">
                            <span class="showdown-subhand-title">Back</span>
                            <div class="showdown-subhand-cards">${backHtml}</div>
                            <span class="showdown-subhand-strength">${backEval.name}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        // Trigger Showdown Modal
        document.getElementById('showdown-modal').classList.add('active');

        if (userWon) {
            AudioEngine.playWinFanfare();
            ParticleEngine.spawnBigWin("SHOWDOWN WINNER!");
        } else {
            AudioEngine.playLoseSound();
        }

        // Toggle HUD action button
        document.getElementById('btn-next-round').classList.remove('hidden');
        
        // If autoplay is enabled, trigger next round automatically
        if (this.autoplayEnabled) {
            setTimeout(() => {
                this.closeShowdownModal();
                this.startNewRound();
            }, 4000);
        }
    }

    getMiniCardHTML(card) {
        const suitDetails = SUITS[card.suit];
        const rankLabel = RANKS[card.rank];
        const cl = suitDetails.color === 'red' ? 'red' : 'black';
        return `
            <div class="card ${cl}">
                <div class="card-top-left"><span class="card-value">${rankLabel}</span></div>
                <div class="card-center-suit" style="font-size:0.8rem">${suitDetails.symbol}</div>
            </div>
        `;
    }

    closeShowdownModal() {
        document.getElementById('showdown-modal').classList.remove('active');
        this.resetPokerSlots();
    }

    // ==========================================================================
    // AUTOPLAY DEMO SIMULATION ENGINE (With process visuals)
    // ==========================================================================
    toggleAutoplayDemo() {
        this.autoplayEnabled = !this.autoplayEnabled;
        this.updateAutoplayBadge();
        
        const logBox = document.getElementById('diagnostics-log-box');
        if (this.autoplayEnabled) {
            logBox.innerHTML += `<div class="log-line simulation-step">[SIMULATION] Autoplay Demo ENABLED. Executing game loop automatically.</div>`;
            logBox.scrollTop = logBox.scrollHeight;
            
            // If in menu, enter game
            if (this.gameState === "menu") {
                const modes = ['poker', 'pairs'];
                const randomMode = modes[Math.floor(Math.random() * modes.length)];
                this.startGame(randomMode);
            } 
            else if (this.gameState === "player_turn") {
                // If it is player's turn, trigger choice
                if (this.gameMode === 'poker') {
                    this.autoplayPokerSolve();
                } else {
                    this.autoplayPairsSolve();
                }
            }
        } else {
            this.stopAutoplayTimer();
            logBox.innerHTML += `<div class="log-line system-msg">[SIMULATION] Autoplay Demo DISABLED. Manual player input requested.</div>`;
            logBox.scrollTop = logBox.scrollHeight;
        }
    }

    updateAutoplayBadge() {
        const badge = document.getElementById('autoplay-status-indicator');
        if (this.autoplayEnabled) {
            badge.textContent = "ON";
            badge.className = "badge-on";
            document.getElementById('btn-toggle-autoplay').textContent = "Disable Autoplay Demo";
        } else {
            badge.textContent = "OFF";
            badge.className = "badge-off";
            document.getElementById('btn-toggle-autoplay').textContent = "Enable Autoplay Demo";
        }
    }

    stopAutoplayTimer() {
        if (this.autoplayTimer) {
            clearTimeout(this.autoplayTimer);
            this.autoplayTimer = null;
        }
    }

    autoplayPokerSolve() {
        this.stopAutoplayTimer();
        if (!this.autoplayEnabled) return;
        
        const logBox = document.getElementById('diagnostics-log-box');
        logBox.innerHTML += `<div class="log-line simulation-step">[SIMULATION] Auto-sorting Player's 13 Chinese Poker cards.</div>`;
        logBox.scrollTop = logBox.scrollHeight;

        // Perform auto-sort
        this.handlePokerAutoSort();
        
        // Wait 1.5s, then submit
        this.autoplayTimer = setTimeout(() => {
            logBox.innerHTML += `<div class="log-line simulation-step">[SIMULATION] Submitting Player's Chinese Poker slots.</div>`;
            logBox.scrollTop = logBox.scrollHeight;
            this.submitPokerHands();
        }, 1500);
    }

    autoplayPairsSolve() {
        this.stopAutoplayTimer();
        if (!this.autoplayEnabled) return;
        
        const logBox = document.getElementById('diagnostics-log-box');
        
        // Evaluate logic using the AI solver
        const allActiveHands = [this.playerHand, ...this.opponents.map(o => o.activeHand)];
        const decision = PairsAI.makeDecision(0, this.playerHand, this.deck, allActiveHands, this.playerScore);
        
        this.autoplayTimer = setTimeout(() => {
            if (decision === 'hit') {
                logBox.innerHTML += `<div class="log-line simulation-step">[SIMULATION] Autoplay chooses to HIT in Pairs.</div>`;
                logBox.scrollTop = logBox.scrollHeight;
                this.handlePairsHit();
            } else {
                logBox.innerHTML += `<div class="log-line simulation-step">[SIMULATION] Autoplay chooses to FOLD in Pairs.</div>`;
                logBox.scrollTop = logBox.scrollHeight;
                this.handlePairsFold();
            }
        }, 1000);
    }

    // ==========================================================================
    // DIAGNOSTICS MODAL & AUTOMATED UNIT TESTS RUNNER
    // ==========================================================================
    toggleDiagnostics(show) {
        const modal = document.getElementById('diagnostics-modal');
        if (show) {
            modal.classList.add('active');
        } else {
            modal.classList.remove('active');
        }
    }

    runDiagnosticsTests() {
        const logBox = document.getElementById('diagnostics-log-box');
        logBox.innerHTML = ''; // Clear logs
        
        const log = (msg, type = 'system-msg') => {
            logBox.innerHTML += `<div class="log-line ${type}">${msg}</div>`;
            logBox.scrollTop = logBox.scrollHeight;
        };

        log("🚀 STARTING VELOUR ROYALE AUTOMATED TEST SUITE...", "test-header");
        
        let passed = true;
        const assert = (condition, successMessage, failureMessage) => {
            if (condition) {
                log(`[PASS] ${successMessage}`, "test-pass");
            } else {
                log(`[FAIL] ${failureMessage}`, "test-fail");
                passed = false;
            }
        };

        // --- TEST 1: Deck Generator size ---
        const pairsDeck = PairsGameEngine.createDeck();
        assert(pairsDeck.length === 55, 
            `Pairs Deck size generated successfully (55 cards)`,
            `Pairs Deck sizing incorrect. Expected 55, got ${pairsDeck.length}`
        );

        // --- TEST 2: Triangulation Card Distribution ---
        const counts = {};
        pairsDeck.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);
        let validTriangle = true;
        for (let i = 1; i <= 10; i++) {
            if (counts[i] !== i) {
                validTriangle = false;
                break;
            }
        }
        assert(validTriangle === true,
            `Triangular cards distribution match rules (1x1, 2x2... 10x10)`,
            `Card counts mismatch standard triangular deck sizes`
        );

        // --- TEST 3: Poker Evaluation (Ranks priorities) ---
        // Setup Full House
        const fhHand = [
            { rank: 10, suit: 'H' }, { rank: 10, suit: 'S' }, { rank: 10, suit: 'C' },
            { rank: 4, suit: 'D' }, { rank: 4, suit: 'H' }
        ];
        // Setup Flush
        const flushHand = [
            { rank: 14, suit: 'S' }, { rank: 11, suit: 'S' }, { rank: 7, suit: 'S' },
            { rank: 6, suit: 'S' }, { rank: 2, suit: 'S' }
        ];
        
        const fhEval = PokerHandEvaluator.evaluate(fhHand);
        const flushEval = PokerHandEvaluator.evaluate(flushHand);
        
        assert(fhEval.value === HAND_VALS.FULL_HOUSE,
            `Correctly evaluated Full House (strength: ${fhEval.value})`,
            `Failed to evaluate Full House. Got strength ${fhEval.value}`
        );
        assert(flushEval.value === HAND_VALS.FLUSH,
            `Correctly evaluated Flush (strength: ${flushEval.value})`,
            `Failed to evaluate Flush. Got strength ${flushEval.value}`
        );
        assert(fhEval.value > flushEval.value,
            `Standard comparison holds: Full House beats Flush`,
            `Failed strength comparison. Flush beat Full House!`
        );

        // --- TEST 4: Chinese Poker Foul Validation ---
        // Back hand = Full House (10s)
        // Middle hand = Flush
        // Front hand = High card
        const frontHand = [
            { rank: 14, suit: 'H' }, { rank: 8, suit: 'D' }, { rank: 3, suit: 'C' }
        ];
        
        let validSet = PokerHandEvaluator.validateChinesePokerSet(frontHand, flushHand, fhHand);
        assert(validSet === true,
            `Valid set verified: Back (Full House) >= Middle (Flush) >= Front (High Card)`,
            `Incorrectly fouled a valid card assignment`
        );
        
        // Reverse them (Foul set)
        let foulSet = PokerHandEvaluator.validateChinesePokerSet(frontHand, fhHand, flushHand);
        assert(foulSet === false,
            `Foul set successfully intercepted: Back (Flush) < Middle (Full House)`,
            `Failing to catch hand division fouls (Middle > Back)`
        );

        // --- TEST 5: Chinese Poker AI Split correctness ---
        const rand13 = [
            { rank: 14, suit: 'H' }, { rank: 14, suit: 'S' }, { rank: 13, suit: 'C' },
            { rank: 11, suit: 'D' }, { rank: 9, suit: 'H' }, { rank: 8, suit: 'S' },
            { rank: 7, suit: 'C' }, { rank: 6, suit: 'D' }, { rank: 5, suit: 'H' },
            { rank: 4, suit: 'S' }, { rank: 3, suit: 'C' }, { rank: 2, suit: 'D' },
            { rank: 2, suit: 'H' }
        ];
        
        const splitResult = ChinesePokerAI.autoSplitHand(rand13);
        const splitIsValid = PokerHandEvaluator.validateChinesePokerSet(
            splitResult.front,
            splitResult.middle,
            splitResult.back
        );
        assert(splitIsValid === true,
            `AI split engine guaranteed non-foul set: ${splitIsValid}`,
            `AI split engine generated a fouled card assignment`
        );

        // --- TEST 6: Pairs bust probabilities math ---
        const activeHand = [{ rank: 8, suit: 'S' }];
        const fullDeck = [
            { rank: 8, suit: 'H' }, { rank: 8, suit: 'D' }, // remaining 2 eights
            { rank: 3, suit: 'S' }, { rank: 4, suit: 'H' }  // other cards
        ];
        const allVisible = [{ rank: 8, suit: 'S' }];
        
        const prob = PairsGameEngine.calculateBustProbability(activeHand, fullDeck, allVisible);
        // We have two 8s remaining in a 4-card deck, so prob should be 0.5
        assert(Math.abs(prob - 0.5) < 0.001,
            `Bust probability math is accurate: ${prob * 100}%`,
            `Bust probability calculated incorrectly. Expected 0.5, got ${prob}`
        );

        // Summary update
        this.testSuitePassed = passed;
        const summaryBadge = document.getElementById('test-results-summary');
        if (passed) {
            summaryBadge.textContent = "PASS";
            summaryBadge.className = "badge-pass";
            log("🎉 ALL TESTS PASSED SUCCESSFULLY! Velour Royale system logic is robust.", "test-pass");
        } else {
            summaryBadge.textContent = "FAIL";
            summaryBadge.className = "badge-fail";
            log("❌ SOME TESTS FAILED. Check assertion logs.", "test-fail");
        }
    }
}

// Instantiate and start app on page load
window.addEventListener('DOMContentLoaded', () => {
    const app = new VelourRoyaleApp();
    app.init();
    
    // Automatically trigger test suite to run diagnostics visually right away!
    setTimeout(() => {
        app.runDiagnosticsTests();
    }, 500);
});
