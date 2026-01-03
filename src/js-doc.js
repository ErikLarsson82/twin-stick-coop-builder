

/**
 * @typedef {Object} MenuState
 * @property {"menu"} mode
 * @property {number} selectedIndex
 */

/**
 * @typedef {Object} PlayingState
 * @property {"playing"} mode
 * @property {number} level
 * @property {number} score
 * @property {{ x: number, y: number }} playerPosition
 */

/**
 * @typedef {Object} GameOverState
 * @property {"gameover"} mode
 * @property {number} finalScore
 * @property {boolean} isHighScore
 */

/**
 * GameState is determined by the value of `mode`
 * @typedef {MenuState | PlayingState | GameOverState} GameState
 */

/**
 * @type {GameState}
*/
const gamestate = {
    mode: "menu",
    selectedIndex: 5,
}
