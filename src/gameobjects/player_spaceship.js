const mapLoader = require('../util/mapLoader')
const { iterate_bodies, box2dToScreenPosition, aim } = require('../util/helpers')

let rotation = 0
let scale = 1

window.addEventListener('keydown', (e) => {
    console.log(e.keyCode)
    if (e.keyCode === 82) {
        rotation += 0.01
    } else if (e.keyCode === 66) {
        scale += 0.1
    } else if (e.keyCode === 83) {
        scale -= 0.1
    }
    
    
})
/** @type {GameObject} */
const gameobject_player_spaceship = {
    init: (_gamestate, world, json) => {
        iterate_bodies(world, 'spawn', spawn_body => {
            mapLoader(world, json.spaceship, {x: spawn_body.GetPosition().x, y: spawn_body.GetPosition().y})
        })
    },
    update: (gamestate, world) => {
        // gamestate.angle += 0.01
        iterate_bodies(world, 'spaceship_body', body => {
            if (gamestate.axis_left === null) return
            body.ApplyImpulse(aim(gamestate.axis_left), body.GetPosition())
            body.SetLinearDamping(2)
        })
    },
    draw: (gamestate, world, context, spritesheets) => {
        iterate_bodies(world, 'spaceship_body', body => {            
            context.save()
            const pos = box2dToScreenPosition(body.GetPosition())
            context.translate(pos.x, pos.y)
            context.rotate(gamestate.angle)
            //context.imageSmoothingEnabled = false
            context.save()
            context.scale(scale,scale)
            context.rotate(rotation)
            context.drawImage(spritesheets.player_ship, -(spritesheets.player_ship.width / 2), -(spritesheets.player_ship.height / 2))
            context.restore()

            if (gamestate.axis_left && gamestate.axis_left[0] > 0) {
                context.save()
                context.scale(1,Math.random())
                context.drawImage(spritesheets.puff_of_smoke, -50, -10)
                context.restore()
            }
            if (gamestate.axis_left && gamestate.axis_left[0] < 0) {
                context.save()
                context.scale(-1,Math.random())
                context.drawImage(spritesheets.puff_of_smoke, -50, -10)
                context.restore()
            }
            if (gamestate.axis_left && gamestate.axis_left[1] < 1) {
                context.save()
                context.translate(15, -55)
                context.scale(1, 1)
                context.rotate(Math.PI/2)
                context.drawImage(spritesheets.puff_of_smoke, 0, 0)
                context.restore()

                context.save()
                context.translate(-3, -55)
                context.scale(1, 1)
                context.rotate(Math.PI/2)
                context.drawImage(spritesheets.puff_of_smoke, 0, 0)
                context.restore()  
            }

            context.restore()
        })
    }
}

module.exports = gameobject_player_spaceship