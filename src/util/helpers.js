
/**
 * 
 * @param {any} world
 * @param {string} id 
 * @param {(arg0: erlBodyWrapper) => void} fn 
 */
function iterate_bodies(world, id, fn) {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === id) {
            fn(body)
        }
    }
}

/**
 * @template T
 * @param {T | null} value
 * @returns {T}
 */
function assertNotNull(value) {
  if (value === null) {
    throw new Error("Unexpected null");
  }
  return value;
}

/**
 * 
 * @param {Vec2} pos 
 * @returns {Vec2}
 */
function box2dToScreenPosition(pos) {
    return {
        x: (pos.x * 45),
        y: (pos.y * -45),
    }
}

/**
 * 
 * @param {[number, number]} arr 
 * @param {number} magnitude 
 * @returns {Vec2}
 */
function aim(arr, magnitude = 1) {
    if (!arr)
        return { x: 0, y: 0 }

    return {
        x: arr[0] * magnitude,
        y: arr[1] * -magnitude
    }
}


module.exports = {
    iterate_bodies,
    assertNotNull,
    box2dToScreenPosition,
    aim,
}

