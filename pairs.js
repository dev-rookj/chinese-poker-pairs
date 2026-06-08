/* ==========================================================================
   VELOUR ROYALE - PAIRS GAME RULES, PROBABILITIES & DECISION AI
   ========================================================================== */

class PairsGameEngine {
    /**
     * Generates a standard 55-card Pairs deck:
     * One 1, two 2s, three 3s, ..., ten 10s.
     */
    static createDeck() {
        const deck = [];
        let id = 0;
        for (let value = 1; value <= 10; value++) {
            for (let count = 0; count < value; count++) {
                deck.push({
                    id: id++,
                    rank: value,
                    // Pairs deck does not have suits, but we assign a suit indicator for card UI rendering
                    suit: 'S' // Spades as default representation
                });
            }
        }
        return this.shuffle(deck);
    }

    static shuffle(deck) {
        const shuffled = [...deck];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const temp = shuffled[i];
            shuffled[i] = shuffled[j];
            shuffled[j] = temp;
        }
        return shuffled;
    }

    /**
     * Calculates the exact probability of busting (drawing a duplicate card)
     * if the player chooses to HIT.
     * returns a decimal between 0 and 1.
     */
    static calculateBustProbability(playerActiveHand, fullDeck, allActiveCards) {
        if (playerActiveHand.length === 0) return 0;
        
        // Count total cards remaining in the deck
        const remainingCountInDeck = fullDeck.length;
        if (remainingCountInDeck === 0) return 1; // Deck empty, technically bust

        // In Pairs, a player busts if they draw a card matching a rank they already have in their active hand.
        // Identify the ranks held by the player
        const heldRanks = playerActiveHand.map(c => c.rank);
        
        // Count how many cards of these ranks are still in the deck
        let matchingCardsInDeckCount = 0;
        
        heldRanks.forEach(rank => {
            // Count total cards of this rank in the initial deck (initial count = rank value)
            const initialCount = rank;
            
            // Count how many of this rank are currently visible in play (all active hands + scores)
            let visibleCount = 0;
            allActiveCards.forEach(c => {
                if (c.rank === rank) visibleCount++;
            });
            
            // Remaining in deck
            const remainingOfRank = Math.max(0, initialCount - visibleCount);
            matchingCardsInDeckCount += remainingOfRank;
        });

        return matchingCardsInDeckCount / remainingCountInDeck;
    }

    /**
     * Find the lowest rank card currently active on the table (which can be claimed upon folding).
     */
    static getLowestCardOnTable(allPlayersActiveHands) {
        let lowestCard = null;
        let lowestRank = Infinity;
        let ownerSeat = -1;

        allPlayersActiveHands.forEach((hand, seatIndex) => {
            hand.forEach(card => {
                if (card.rank < lowestRank) {
                    lowestRank = card.rank;
                    lowestCard = card;
                    ownerSeat = seatIndex;
                }
            });
        });

        return { card: lowestCard, rank: lowestRank, seat: ownerSeat };
    }
}

// ==========================================================================
// PAIRS AI AGENT DECISION LOGIC
// ==========================================================================
class PairsAI {
    /**
     * Determines whether an AI player should HIT or FOLD.
     * Returns 'hit' or 'fold'.
     */
    static makeDecision(aiSeatIndex, aiActiveHand, deckRemaining, allPlayersActiveHands, aiPoints) {
        // If AI has no cards, it must HIT
        if (aiActiveHand.length === 0) return 'hit';

        // 1. Gather all active cards on the table to calculate probabilities
        const allActiveCards = [];
        allPlayersActiveHands.forEach(hand => {
            allActiveCards.push(...hand);
        });

        // 2. Calculate bust risk
        const bustProbability = PairsGameEngine.calculateBustProbability(aiActiveHand, deckRemaining, allActiveCards);
        
        // 3. Find lowest penalty card available if they fold
        const lowestOnTable = PairsGameEngine.getLowestCardOnTable(allPlayersActiveHands);

        // Debug outputs can be piped to the diagnostics console
        
        // Heuristic rules:
        // A. If bust risk is very low (< 20%), always HIT
        if (bustProbability < 0.20) {
            return 'hit';
        }
        
        // B. If bust risk is medium (20% - 35%)
        if (bustProbability >= 0.20 && bustProbability < 0.35) {
            // Fold only if there is an exceptionally low penalty available (e.g. 1 or 2)
            if (lowestOnTable.rank <= 2) {
                return 'fold';
            }
            return 'hit';
        }
        
        // C. If bust risk is high (35% - 50%)
        if (bustProbability >= 0.35 && bustProbability < 0.50) {
            // Fold if lowest card available is small (<= 4)
            if (lowestOnTable.rank <= 4) {
                return 'fold';
            }
            // If folding forces us to take a massive penalty (e.g. 8 points), we press our luck and HIT
            if (lowestOnTable.rank >= 7) {
                return 'hit';
            }
            // Moderate check: if our current score is already close to bust (16), we might hit or fold depending on points
            if (aiPoints >= 10 && lowestOnTable.rank <= 5) {
                return 'fold';
            }
            return 'hit';
        }
        
        // D. If bust risk is extreme (>= 50%)
        // We will fold unless the only card available to take is very high (>= 7)
        if (lowestOnTable.rank < 7) {
            return 'fold';
        }
        
        return 'hit';
    }
}
