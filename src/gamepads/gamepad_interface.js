const Gamepad = require('./gamepad')

/**
 * 
 * @param {any} arr
 * @returns {[number, number]}
 */
function assert(arr) {
    if (typeof arr[0] !== 'number' || typeof arr[1] !== 'number') throw new Error('Unknown gamepad')
    return arr    
}

/**
 * @param {GameState} gamestate
 */
function initGamepad(gamestate) {
    const gamepad = new Gamepad()
    
    // @ts-ignore
    gamepad.on('connect', e => console.log(`controller ${e.index} connected`))
    
    // @ts-ignore    
    gamepad.on('hold',    'stick_axis_left', e => gamestate.axis_left = assert(e.value))
    // @ts-ignore    
    gamepad.on('release', 'stick_axis_left', e => gamestate.axis_left = null)

    // @ts-ignore    
    gamepad.on('hold',    'stick_axis_right', e => gamestate.axis_right = assert(e.value))
    // @ts-ignore    
    gamepad.on('release', 'stick_axis_right', e => gamestate.axis_right = null)

    /*
    gamepad.on('hold',    'shoulder_bottom_right ', e => p[e.player].buttons.shoulder_bottom_right = true)
    gamepad.on('release', 'shoulder_bottom_right ', e => p[e.player].buttons.shoulder_bottom_right = false)

    gamepad.on('hold',    'shoulder_top_left ', e => p[e.player].buttons.shoulder_top_left = true)
    gamepad.on('release', 'shoulder_top_left ', e => p[e.player].buttons.shoulder_top_left = false)

    gamepad.on('hold',    'button_1', e => p[e.player].buttons.button_1 = true)
    gamepad.on('release', 'button_1', e => p[e.player].buttons.button_1 = false)

    gamepad.on('hold',    'button_2', e => p[e.player].buttons.button_2 = true)
    gamepad.on('release', 'button_2', e => p[e.player].buttons.button_2 = false)

    gamepad.on('hold',    'button_3', e => p[e.player].buttons.button_3 = true)
    gamepad.on('release', 'button_3', e => p[e.player].buttons.button_3 = false)
    
    gamepad.on('hold',    'button_4', e => p[e.player].buttons.button_4 = true)
    gamepad.on('release', 'button_4', e => p[e.player].buttons.button_4 = false)
    
    

    gamepad.on('hold',   'd_pad_up', e => p[e.player].buttons.d_pad_button_up = true)
    gamepad.on('release','d_pad_up', e => p[e.player].buttons.d_pad_button_up = false)
    
    gamepad.on('hold',   'd_pad_down', e => p[e.player].buttons.d_pad_button_down = true)
    gamepad.on('release','d_pad_down', e => p[e.player].buttons.d_pad_button_down = false)

    gamepad.on('hold',   'd_pad_left', e => p[e.player].buttons.d_pad_button_left = true)
    gamepad.on('release','d_pad_left', e => p[e.player].buttons.d_pad_button_left = false)

    gamepad.on('hold',   'd_pad_right', e => p[e.player].buttons.d_pad_button_right = true)
    gamepad.on('release','d_pad_right', e => p[e.player].buttons.d_pad_button_right = false)
    */  
}

module.exports = initGamepad