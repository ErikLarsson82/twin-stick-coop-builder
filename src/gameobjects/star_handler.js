const { SCREEN_WIDTH, SCREEN_HEIGHT, STARS } = require('../magic_numbers')
const { iterate_bodies } = require('../util/helpers')

/** @type {GameObject} */
const gameobject_star_handler = {
    init: (gamestate, _world, _json) => {
        gamestate.stars = new Array(STARS.STAR_COUNT).fill(null).map(() => {
            return {
                x: Math.random() * SCREEN_WIDTH,
                y: Math.random() * SCREEN_HEIGHT,
                depth: Math.random() * STARS.STAR_DEPTH,
            }
        })
    },
    update: (gamestate, _world) => {
        let modifier = gamestate.axis_left && gamestate.axis_left[1] < 0 ? gamestate.axis_left[1] * -40 : 1
        gamestate.stars.map(star => {
            star.y += STARS.STAR_SPEED * star.depth * modifier
            if (star.y > SCREEN_HEIGHT) {
                star.y = -5
            }
        })        
    },
    draw: (gamestate, world, context, spritesheets) => {
        let modifier = { x: 0, y: 0 }
        iterate_bodies(world, 'spaceship_body', body => {
            modifier.x = body.GetPosition().x * 2
        })
        gamestate.stars.forEach(({x, y}) => {
            context.save()
            context.translate(x + modifier.x, y)
            context.drawImage(spritesheets.star, 0, 0)
            context.restore() 
        })
        
    }
}

module.exports = gameobject_star_handler