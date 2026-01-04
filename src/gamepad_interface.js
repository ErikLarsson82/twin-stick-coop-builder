const Gamepad = require('./gamepad')

/**
 * @param {GameState} gamestate
 */
function initGamepad(gamestate) {
    const gamepad = new Gamepad()
    
    // @ts-ignore
    gamepad.on('connect', e => console.log(`controller ${e.index} connected`))
    
    gamepad.on('press',   'button_1', () => gamestate.test += 1)
    
    gamepad.on('hold',    'button_2 ', () => gamestate.hold_test = true)
    gamepad.on('release', 'button_2 ', () => gamestate.hold_test = false)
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
    
    gamepad.on('hold',    'stick_axis_left', e => p[e.player].buttons.axis_left = e.value)
    gamepad.on('release', 'stick_axis_left', e => p[e.player].buttons.axis_left = null)

    gamepad.on('hold',    'stick_axis_right', e => p[e.player].buttons.axis_right = e.value)
    gamepad.on('release', 'stick_axis_right', e => p[e.player].buttons.axis_right = null)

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