
/**
 * @typedef {Object} GameState
 * @property {[number] | null} axis_left
 * @property {[number] | null} axis_right
 */

/**
 * @typedef {Object} erlBodyWrapper 
 * @property {any} ApplyImpulse
 * @property {any} GetPosition
 * @property {any} SetLinearDamping
 */

/**
 * @typedef {Object} erlWorldWrapper
 * @property {any} SetDebugDraw
 * @property {any} SetContactListener
 * @property {any} Step
 * @property {any} DrawDebugData
 */

/**
 * @typedef {Object} GameObject
 * @property {(world: erlWorldWrapper, json: any) => void} init
 * @property {(arg0: GameState, arg1: erlWorldWrapper) => void} update
 * @property {(gamestate: GameState, world: erlWorldWrapper,context: CanvasRenderingContext2D, spritesheets: SpriteSheetMap) => void} draw
 */

/**
 * @typedef {Object} Vec2
 * @property {number} x
 * @property {number} y
 */

/**
 * @typedef {Object<string, HTMLImageElement>} SpriteSheetMap
 */