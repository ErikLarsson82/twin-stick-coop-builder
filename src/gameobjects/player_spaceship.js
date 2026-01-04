const mapLoader = require('../util/mapLoader')
const { iterate_bodies, box2dToScreenPosition } = require('../util/helpers')

/** @type {GameObject} */
const gameobject_player_spaceship = {
    init: (world, json) => {
        iterate_bodies(world, 'spawn', spawn_body => {
            mapLoader(world, json.spaceship, {x: spawn_body.GetPosition().x, y: spawn_body.GetPosition().y})
        })
    },
    update: (gamestate, world) => {
        iterate_bodies(world, 'spaceship_body', body => {
            body.ApplyImpulse({ x: gamestate.test, y: 0 }, body.GetPosition())
            body.SetLinearDamping(2)
        })
    },
    draw: (gamestate, world, context, spritesheets) => {
        if (!gamestate.hold_test) return
        iterate_bodies(world, 'spaceship_body', body => {
            context.save()
            const pos = box2dToScreenPosition(body.GetPosition())
            context.translate(pos.x, pos.y)            
            context.drawImage(spritesheets.player_ship, -(spritesheets.player_ship.width / 2), -(spritesheets.player_ship.height / 2))
            context.restore()  
        })
    }
}

module.exports = gameobject_player_spaceship