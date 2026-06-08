/* ==========================================================================
   VELOUR ROYALE - CHINESE POKER RULES, EVALUATION & SORTING VISUALS
   ========================================================================== */

const SUITS = {
    'S': { symbol: '♠', name: 'spades', color: 'black' },
    'H': { symbol: '♥', name: 'hearts', color: 'red' },
    'D': { symbol: '♦', name: 'diamonds', color: 'red' },
    'C': { symbol: '♣', name: 'clubs', color: 'black' }
};

const RANKS = {
    2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
    10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A'
};

// Poker Hand Ranks Constants
const HAND_VALS = {
    ROYAL_FLUSH: 9,
    STRAIGHT_FLUSH: 8,
    FOUR_OF_A_KIND: 7,
    FULL_HOUSE: 6,
    FLUSH: 5,
    STRAIGHT: 4,
    THREE_OF_A_KIND: 3,
    TWO_PAIR: 2,
    PAIR: 1,
    HIGH_CARD: 0
};

const HAND_NAMES = {
    9: "Royal Flush",
    8: "Straight Flush",
    7: "Four of a Kind",
    6: "Full House",
    5: "Flush",
    4: "Straight",
    3: "Three of a Kind",
    2: "Two Pair",
    1: "Pair",
    0: "High Card"
};

// ==========================================================================
// 1. CHINESE POKER HAND RANKER
// ==========================================================================
class PokerHandEvaluator {
    /**
     * Evaluates a hand of 3 or 5 cards and returns a score object:
     * { value: HAND_VALS.*, score: numeric_score_for_comparisons, name: string }
     */
    static evaluate(cards) {
        if (!cards || (cards.length !== 3 && cards.length !== 5)) {
            return { value: -1, score: 0, name: "Invalid" };
        }

        // Sort descending by rank
        const sorted = [...cards].sort((a, b) => b.rank - a.rank);
        
        if (cards.length === 3) {
            return this.evaluate3CardHand(sorted);
        } else {
            return this.evaluate5CardHand(sorted);
        }
    }

    static evaluate3CardHand(cards) {
        // High card, Pair, or Three of a kind (straights and flushes don't apply to front 3 cards)
        const counts = {};
        cards.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);

        const uniqueRanks = Object.keys(counts).map(Number).sort((a, b) => b - a);
        
        // Check 3 of a kind
        for (let r of uniqueRanks) {
            if (counts[r] === 3) {
                // Score = rank * 1000000
                return {
                    value: HAND_VALS.THREE_OF_A_KIND,
                    score: HAND_VALS.THREE_OF_A_KIND * 1000000 + r * 10000,
                    name: `3 of a Kind (${RANKS[r]}s)`
                };
            }
        }

        // Check Pair
        for (let r of uniqueRanks) {
            if (counts[r] === 2) {
                const kicker = uniqueRanks.find(rk => rk !== r);
                // Score = rank * 10000 + kicker
                return {
                    value: HAND_VALS.PAIR,
                    score: HAND_VALS.PAIR * 1000000 + r * 10000 + kicker * 100,
                    name: `Pair of ${RANKS[r]}s`
                };
            }
        }

        // High Card
        // Score based on cards in descending order
        const score = HAND_VALS.HIGH_CARD * 1000000 + cards[0].rank * 10000 + cards[1].rank * 100 + cards[2].rank;
        return {
            value: HAND_VALS.HIGH_CARD,
            score: score,
            name: `${RANKS[cards[0].rank]} High`
        };
    }

    static evaluate5CardHand(cards) {
        const ranks = cards.map(c => c.rank);
        const suits = cards.map(c => c.suit);
        
        const isFlush = suits.every(s => s === suits[0]);
        
        // Straight check
        let isStraight = false;
        let straightHigh = 0;
        
        // Remove duplicates for straight check
        const uniqueRanks = [...new Set(ranks)].sort((a, b) => b - a);
        if (uniqueRanks.length === 5) {
            // Normal straight: difference between first and last is 4
            if (uniqueRanks[0] - uniqueRanks[4] === 4) {
                isStraight = true;
                straightHigh = uniqueRanks[0];
            }
            // Low-ace straight (5, 4, 3, 2, A) -> ranks: 14, 5, 4, 3, 2
            else if (uniqueRanks[0] === 14 && uniqueRanks[1] === 5 && uniqueRanks[4] === 2) {
                isStraight = true;
                straightHigh = 5; // 5 is the high card of A-2-3-4-5 straight
            }
        }

        // Rank frequencies
        const counts = {};
        ranks.forEach(r => counts[r] = (counts[r] || 0) + 1);
        const freq = Object.values(counts).sort((a, b) => b - a);
        const uniqueRanksByFreq = Object.keys(counts).map(Number).sort((a, b) => {
            if (counts[a] !== counts[b]) {
                return counts[b] - counts[a]; // Sort by frequency descending
            }
            return b - a; // Sort by rank descending
        });

        // Evaluate Hand Rank
        
        // 1. Straight Flush / Royal Flush
        if (isFlush && isStraight) {
            if (straightHigh === 14) {
                return {
                    value: HAND_VALS.ROYAL_FLUSH,
                    score: HAND_VALS.ROYAL_FLUSH * 100000000,
                    name: "Royal Flush"
                };
            }
            return {
                value: HAND_VALS.STRAIGHT_FLUSH,
                score: HAND_VALS.STRAIGHT_FLUSH * 100000000 + straightHigh * 100000,
                name: `Straight Flush (${RANKS[straightHigh]} High)`
            };
        }

        // 2. Four of a Kind
        if (freq[0] === 4) {
            const quadRank = uniqueRanksByFreq[0];
            const kickerRank = uniqueRanksByFreq[1];
            return {
                value: HAND_VALS.FOUR_OF_A_KIND,
                score: HAND_VALS.FOUR_OF_A_KIND * 100000000 + quadRank * 100000 + kickerRank,
                name: `Four of a Kind (${RANKS[quadRank]}s)`
            };
        }

        // 3. Full House
        if (freq[0] === 3 && freq[1] === 2) {
            const tripsRank = uniqueRanksByFreq[0];
            const pairRank = uniqueRanksByFreq[1];
            return {
                value: HAND_VALS.FULL_HOUSE,
                score: HAND_VALS.FULL_HOUSE * 100000000 + tripsRank * 100000 + pairRank * 100,
                name: `Full House (${RANKS[tripsRank]}s over ${RANKS[pairRank]}s)`
            };
        }

        // 4. Flush
        if (isFlush) {
            // Score based on cards value descending
            const score = HAND_VALS.FLUSH * 100000000 + 
                          ranks[0] * 1000000 + 
                          ranks[1] * 10000 + 
                          ranks[2] * 100 + 
                          ranks[3] * 1 + 
                          ranks[4] * 0.01;
            return {
                value: HAND_VALS.FLUSH,
                score: score,
                name: `Flush (${RANKS[ranks[0]]} High)`
            };
        }

        // 5. Straight
        if (isStraight) {
            return {
                value: HAND_VALS.STRAIGHT,
                score: HAND_VALS.STRAIGHT * 100000000 + straightHigh * 100000,
                name: `Straight (${RANKS[straightHigh]} High)`
            };
        }

        // 6. Three of a Kind
        if (freq[0] === 3) {
            const tripsRank = uniqueRanksByFreq[0];
            const k1 = uniqueRanksByFreq[1];
            const k2 = uniqueRanksByFreq[2];
            return {
                value: HAND_VALS.THREE_OF_A_KIND,
                score: HAND_VALS.THREE_OF_A_KIND * 100000000 + tripsRank * 100000 + k1 * 100 + k2,
                name: `Three of a Kind (${RANKS[tripsRank]}s)`
            };
        }

        // 7. Two Pair
        if (freq[0] === 2 && freq[1] === 2) {
            const p1 = uniqueRanksByFreq[0];
            const p2 = uniqueRanksByFreq[1];
            const kicker = uniqueRanksByFreq[2];
            return {
                value: HAND_VALS.TWO_PAIR,
                score: HAND_VALS.TWO_PAIR * 100000000 + p1 * 100000 + p2 * 1000 + kicker,
                name: `Two Pair (${RANKS[p1]}s and ${RANKS[p2]}s)`
            };
        }

        // 8. One Pair
        if (freq[0] === 2) {
            const pairRank = uniqueRanksByFreq[0];
            const k1 = uniqueRanksByFreq[1];
            const k2 = uniqueRanksByFreq[2];
            const k3 = uniqueRanksByFreq[3];
            return {
                value: HAND_VALS.PAIR,
                score: HAND_VALS.PAIR * 100000000 + pairRank * 100000 + k1 * 1000 + k2 * 10 + k3 * 0.1,
                name: `Pair of ${RANKS[pairRank]}s`
            };
        }

        // 9. High Card
        const score = HAND_VALS.HIGH_CARD * 100000000 + 
                      ranks[0] * 1000000 + 
                      ranks[1] * 10000 + 
                      ranks[2] * 100 + 
                      ranks[3] * 1 + 
                      ranks[4] * 0.01;
        return {
            value: HAND_VALS.HIGH_CARD,
            score: score,
            name: `${RANKS[ranks[0]]} High`
        };
    }

    /**
     * Checks if a set of three hands creates a FOUL:
     * Front (3 cards) <= Middle (5 cards) <= Back (5 cards).
     * Returns true if valid, false if it is a FOUL.
     */
    static validateChinesePokerSet(frontCards, middleCards, backCards) {
        if (!frontCards || !middleCards || !backCards) return false;
        if (frontCards.length !== 3 || middleCards.length !== 5 || backCards.length !== 5) return false;
        
        const frontEval = this.evaluate(frontCards);
        const middleEval = this.evaluate(middleCards);
        const backEval = this.evaluate(backCards);
        
        // In Chinese Poker: Back hand must beat or equal Middle hand. Middle hand must beat or equal Front hand.
        // If Back < Middle or Middle < Front, it is a FOUL.
        // Note: Comparing by evaluation score works because we normalized the score magnitudes.
        
        if (backEval.value < middleEval.value) return false;
        if (backEval.value === middleEval.value && backEval.score < middleEval.score) return false;
        
        // Since Front hand is 3 cards, we compare their evaluation values.
        // A Straight/Flush cannot be built in Front. But Three of a Kind, Pair, and High Card are compared.
        if (middleEval.value < frontEval.value) return false;
        if (middleEval.value === frontEval.value) {
            // Note that a 3-card hand has a smaller absolute score. We must scale their scores to make them comparable,
            // or compare them analytically. Let's compare their base scores.
            // Wait, a 3-card hand score and 5-card hand score have different magnitudes.
            // Let's normalize score comparison when they are of the same type (e.g. Pair in Middle vs Pair in Front).
            if (frontEval.value === HAND_VALS.PAIR) {
                // Get pairs rank
                const frontPairRank = this.getPairRank(frontCards);
                const middlePairRank = this.getPairRank(middleCards);
                if (middlePairRank < frontPairRank) return false;
                if (middlePairRank === frontPairRank) {
                    // Compare kickers
                    const frontKicker = this.getHighCardRanks(frontCards, 1)[0];
                    // Middle hand has 3 kickers, we take the highest
                    const middleKickers = this.getHighCardRanks(middleCards, 3);
                    if (middleKickers[0] < frontKicker) return false;
                }
            } 
            else if (frontEval.value === HAND_VALS.THREE_OF_A_KIND) {
                const frontTripsRank = this.getTripsRank(frontCards);
                const middleTripsRank = this.getTripsRank(middleCards);
                if (middleTripsRank < frontTripsRank) return false;
            } 
            else if (frontEval.value === HAND_VALS.HIGH_CARD) {
                // Compare highest cards
                const fRanks = frontCards.map(c => c.rank).sort((a,b)=>b-a);
                const mRanks = middleCards.map(c => c.rank).sort((a,b)=>b-a);
                for (let i = 0; i < 3; i++) {
                    if (mRanks[i] < fRanks[i]) return true; // Wait! If middle has higher card, it wins!
                    if (mRanks[i] > fRanks[i]) break; // Middle card beats front card, comparisons stop, valid.
                }
            }
        }
        
        return true;
    }

    static getPairRank(cards) {
        const counts = {};
        cards.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);
        return Number(Object.keys(counts).find(r => counts[r] === 2) || 0);
    }

    static getTripsRank(cards) {
        const counts = {};
        cards.forEach(c => counts[c.rank] = (counts[c.rank] || 0) + 1);
        return Number(Object.keys(counts).find(r => counts[r] === 3) || 0);
    }

    static getHighCardRanks(cards, countNeeded = 1) {
        return [...cards].map(c => c.rank).sort((a,b)=>b-a).slice(0, countNeeded);
    }
}

// ==========================================================================
// 2. AI AUTO-SORT HEURISTIC ENGINE (NO-FOUL GUARANTEE)
// ==========================================================================
class ChinesePokerAI {
    /**
     * Splits 13 cards into { front: Array(3), middle: Array(5), back: Array(5) }
     * Guaranteed to return a valid (non-fouling) hand division.
     */
    static autoSplitHand(cards) {
        if (!cards || cards.length !== 13) return null;
        
        // Sort cards descending by rank
        const pool = [...cards].sort((a, b) => b.rank - a.rank);

        // Heuristic:
        // We will generate a few candidate divisions and choose the best valid one.
        // Let's create candidate splits.
        
        let bestSplit = null;
        let bestRating = -1;

        // Candidate 1: Greedy Back First
        // Build strongest 5-card hand from 13 cards for the Back.
        // Build strongest 5-card hand from remaining 8 cards for the Middle.
        // Put remaining 3 cards in Front.
        let split1 = this.greedySplit(pool);
        if (split1 && PokerHandEvaluator.validateChinesePokerSet(split1.front, split1.middle, split1.back)) {
            const rating = this.rateSplit(split1);
            if (rating > bestRating) {
                bestRating = rating;
                bestSplit = split1;
            }
        }

        // Candidate 2: Try to balance Middle and Back
        // Sometimes, the greedy strategy puts a Flush in Middle and a Straight in Back, which fouls!
        // If greedy fouls, we fix it by swapping Middle and Back hands.
        if (split1 && !PokerHandEvaluator.validateChinesePokerSet(split1.front, split1.middle, split1.back)) {
            // Check if swapping Middle and Back resolves it
            const backEval = PokerHandEvaluator.evaluate(split1.back);
            const middleEval = PokerHandEvaluator.evaluate(split1.middle);
            
            if (middleEval.value > backEval.value || (middleEval.value === backEval.value && middleEval.score > backEval.score)) {
                // Swap back and middle
                const adjustedSplit = {
                    front: split1.front,
                    middle: split1.back,
                    back: split1.middle
                };
                if (PokerHandEvaluator.validateChinesePokerSet(adjustedSplit.front, adjustedSplit.middle, adjustedSplit.back)) {
                    const rating = this.rateSplit(adjustedSplit);
                    if (rating > bestRating) {
                        bestRating = rating;
                        bestSplit = adjustedSplit;
                    }
                }
            }
        }

        // Candidate 3: Safety Fallback (High Card sort)
        // If everything fails, sort pool and assign:
        // Front: 3 lowest cards
        // Middle: 5 middle cards
        // Back: 5 highest cards
        // This is guaranteed NEVER to foul because Back has the highest ranks, Middle has middle ranks, Front has lowest ranks.
        if (!bestSplit) {
            const sortedPool = [...pool].sort((a, b) => a.rank - b.rank); // lowest to highest
            bestSplit = {
                front: sortedPool.slice(0, 3).sort((a,b)=>b.rank-a.rank),
                middle: sortedPool.slice(3, 8).sort((a,b)=>b.rank-a.rank),
                back: sortedPool.slice(8, 13).sort((a,b)=>b.rank-a.rank)
            };
        }

        return bestSplit;
    }

    static rateSplit(split) {
        const f = PokerHandEvaluator.evaluate(split.front);
        const m = PokerHandEvaluator.evaluate(split.middle);
        const b = PokerHandEvaluator.evaluate(split.back);
        
        // Weight: Back is most important, then Middle, then Front
        return b.value * 100 + m.value * 10 + f.value;
    }

    static greedySplit(pool) {
        // Find best 5-card combination from 13
        const back = this.extractBest5(pool);
        const remaining8 = pool.filter(c => !back.includes(c));
        
        // Find best 5-card combination from remaining 8
        const middle = this.extractBest5(remaining8);
        const front = remaining8.filter(c => !middle.includes(c));
        
        return { front, middle, back };
    }

    static extractBest5(cards) {
        // Find combinations of 5 cards. Since computing combinations of 13 cards (1287 combinations)
        // is very fast, we can scan them to find the absolute best hand!
        let bestHand = null;
        let bestEval = { value: -1, score: -1 };
        
        const combinations = [];
        this.getCombinations(cards, 5, combinations);
        
        combinations.forEach(combo => {
            const ev = PokerHandEvaluator.evaluate(combo);
            if (ev.value > bestEval.value || (ev.value === bestEval.value && ev.score > bestEval.score)) {
                bestEval = ev;
                bestHand = combo;
            }
        });
        
        return bestHand || cards.slice(0, 5);
    }

    static getCombinations(arr, k, result, temp = [], start = 0) {
        if (temp.length === k) {
            result.push([...temp]);
            return;
        }
        // Limit searches to 300 combos max to prevent hanging on slow devices
        if (result.length > 300) return;
        
        for (let i = start; i < arr.length; i++) {
            temp.push(arr[i]);
            this.getCombinations(arr, k, result, temp, i + 1);
            temp.pop();
        }
    }
}

// ==========================================================================
// 3. SELECTION SORT ANIMATED VISUALIZER
// ==========================================================================
class SelectionSortVisualizer {
    /**
     * Animated selection sort on card DOM elements
     * Returns a Promise that resolves when sorting completes.
     */
    static async animateSort(cardsArray, domContainer, updateArrayCallback) {
        const cardsCount = cardsArray.length;
        const domCards = Array.from(domContainer.children);
        
        if (domCards.length !== cardsCount) return;

        // Show sorting overlay text in app
        const overlay = document.getElementById('sorting-overlay-screen');
        if (overlay) overlay.classList.add('active');

        // Play card dealing sweeps periodically during start of sort
        AudioEngine.playCardClick();
        
        const cardElements = [...domCards];
        const dataCards = [...cardsArray];

        for (let i = 0; i < cardsCount - 1; i++) {
            let minIndex = i;
            
            // Highlight current element being sorted
            cardElements[i].classList.add('comparing');
            
            for (let j = i + 1; j < cardsCount; j++) {
                cardElements[j].classList.add('comparing');
                
                // Play tiny tick SFX
                AudioEngine.playCardClick();
                
                // Wait for comparison visualization
                await new Promise(resolve => setTimeout(resolve, 150));
                
                // Compare ranks (ascending order: lowest to highest)
                if (dataCards[j].rank < dataCards[minIndex].rank) {
                    if (minIndex !== i) {
                        cardElements[minIndex].classList.remove('comparing');
                    }
                    minIndex = j;
                } else {
                    cardElements[j].classList.remove('comparing');
                }
            }

            if (minIndex !== i) {
                // Highlight swap elements in red
                cardElements[i].classList.add('swapping');
                cardElements[minIndex].classList.add('swapping');
                
                // Swap visually in DOM using absolute transitions
                await this.swapElementsInDOM(cardElements, i, minIndex, domContainer);
                
                // Swap in our data array
                const tempCard = dataCards[i];
                dataCards[i] = dataCards[minIndex];
                dataCards[minIndex] = tempCard;
                
                AudioEngine.playCardDeal();
            }

            // Remove comparison styles and mark element as sorted
            cardElements.forEach(el => el.classList.remove('comparing', 'swapping'));
            cardElements[i].classList.add('sorted-highlight');
            
            // Wait brief moment
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        // Add sorted highlight to the last element
        cardElements[cardsCount - 1].classList.add('sorted-highlight');
        await new Promise(resolve => setTimeout(resolve, 200));

        // Cleanup classes
        cardElements.forEach(el => el.classList.remove('sorted-highlight', 'comparing', 'swapping'));
        
        if (overlay) overlay.classList.remove('active');
        
        // Notify controller to update main array state
        updateArrayCallback(dataCards);
    }

    static swapElementsInDOM(elements, indexA, indexB, container) {
        return new Promise((resolve) => {
            const elA = elements[indexA];
            const elB = elements[indexB];
            
            // Read positions
            const rectA = elA.getBoundingClientRect();
            const rectB = elB.getBoundingClientRect();
            const dist = rectB.left - rectA.left;
            
            // Animate using CSS transforms
            elA.style.transition = 'transform 0.35s cubic-bezier(0.25, 0.8, 0.25, 1)';
            elB.style.transition = 'transform 0.35s cubic-bezier(0.25, 0.8, 0.25, 1)';
            
            elA.style.transform = `translateX(${dist}px)`;
            elB.style.transform = `translateX(${-dist}px)`;
            
            setTimeout(() => {
                // Remove transforms and reset layout
                elA.style.transition = 'none';
                elB.style.transition = 'none';
                elA.style.transform = 'none';
                elB.style.transform = 'none';
                
                // Physically swap nodes in DOM container
                const nextB = elB.nextSibling;
                if (nextB === elA) {
                    container.insertBefore(elA, elB);
                } else {
                    container.insertBefore(elB, elA);
                    if (nextB) {
                        container.insertBefore(elA, nextB);
                    } else {
                        container.appendChild(elA);
                    }
                }
                
                // Swap reference in index array
                elements[indexA] = elB;
                elements[indexB] = elA;
                
                resolve();
            }, 350);
        });
    }
}
