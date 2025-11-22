const Gamepad = require('./gamepad')
const Box2D = require('./Box2D-module')
const mapLoader = require('./mapLoader')
const _map = require('../json/map.json')
const _player = require('../json/player.json')
const _mothership = require('../json/mothership.json')
const _geodes = require('../json/geodes.json')

const json = {
    map: _map,
    player: _player,
    mothership: _mothership,
    geodes: _geodes,
}
var canvas, context, world, debugDraw, gamepad, contactListener

const b2Vec2 = Box2D.Common.Math.b2Vec2

const FPS = 60
const delta = 1.0/FPS

const PHYSICS_SCALE = 45

const SCREEN_WIDTH = 1920
const SCREEN_HEIGHT = 1080

let camera = {
    x: 0,
    y: 0
}

let mothershipResources = 0

const players = new Array(4).fill().map((_, index) => ({
    index,
    connected: false,
    body: null,
    angle: 90,
    resources: 0,
    buttons: {
        button_1: false,
        shoulder_top_left: false,
        shoulder_top_right: false,
        axis_right: null,
        axis_left: null
    }
}))

window.addEventListener('load', init)

const mousePointers = new Array(4).fill().map((_, idx) => ({ x: 100 + (idx*40), y: 30 }))
let axis_left = null

function init() {

    initGamepad()
    
    canvas = document.getElementById('canvas')
    context = canvas.getContext('2d')

    debugDraw = new Box2D.Dynamics.b2DebugDraw()
    debugDraw.SetSprite(context)
    debugDraw.SetDrawScale(PHYSICS_SCALE)
    debugDraw.SetFillAlpha(0.3)
    debugDraw.SetLineThickness(1.0)
    debugDraw.SetFlags(Box2D.Dynamics.b2DebugDraw.e_shapeBit | Box2D.Dynamics.b2DebugDraw.e_jointBit)

    contactListener = new Box2D.Dynamics.b2ContactListener()

    world = new Box2D.Dynamics.b2World(new b2Vec2(0, -0.5), true)

    world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)

    const playerSpawn = findName('spawn', world)
    if (playerSpawn) {
        for (let i = 0; i < players.length; i++) {
            const [body] = mapLoader(world, json.player, {x: playerSpawn.GetPosition().x + (i * 5), y: playerSpawn.GetPosition().y})
            body.name = 'player' + i
            players[i].body = body
        }
    } else {
        console.error('Missing player spawn')
    }

    findAllName('geode_spawn', world).forEach(node => {
        const [geode] = mapLoader(world, json.geodes, {x: node.GetPosition().x, y: node.GetPosition().y})
        geode.name = "geode"
        geode.resources = 60
    })    

    const mothershipSpawn = findName('mothership_spawn', world)
    if (mothershipSpawn) {
        mapLoader(world, json.mothership, {x: mothershipSpawn.GetPosition().x, y: mothershipSpawn.GetPosition().y})
    } else {
        console.error('Missing mothership spawn')
    }

    setupContacts(contactListener)
    world.SetContactListener(contactListener)

    setInterval(gameTick, 16.666)
}

function findName(name, world) {
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.name === name) return bb
    }
    return null
}

function findAllName(name, world) {
    let list = []
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.name === name) {
            list.push(bb)
        }
    }
    return list
}

function box2dToScreenPosition(pos) {
    return {
        x: (pos.x * PHYSICS_SCALE) + camera.x,
        y: (pos.y * -PHYSICS_SCALE) + (camera.y * -1)
    }
}

function rotate(angle, vec) {
    return {
        x: (Math.cos(angle) * vec.x) - (Math.sin(angle) * vec.y),
        y: (Math.sin(angle) * vec.x) + (Math.cos(angle) * vec.y),
    }
}

function getAngle(vec) {
    return Math.atan(vec.y/vec.x)
}

function sum(v1, v2) {
    return {
        x: v1.x + v2.x,
        y: v1.y + v2.y
    }
}

function aim(arr, magnitude = 1) {
    if (!arr)
        return { x: 0, y: 0 }

    return {
        x: arr[0] * magnitude,
        y: arr[1] * -magnitude
    }
}

function updatePlayers() {

    players.forEach((player, idx) => {
        const { buttons, body, angle } = player
        if (!body) return

        for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
            if (geode_body.name === 'geode' && distance(player.body, geode_body) < 1.4 && player.resources < 20 && geode_body.resources >= 0) {
                geode_body.resources -= 1
                player.resources += 1

                if (geode_body.resources <= 0) {
                    world.DestroyBody(geode_body)
                }
            }
        }
    
        for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
            if (mothership.name === 'mothership' && distance(player.body, mothership) < 1.4 && player.resources > 0) {
                mothershipResources += player.resources
                player.resources = 0                    
            }
        }
    
        if (buttons.shoulder_top_left) {
          // camera movement!
          if (buttons.axis_left) {
                camera.x += buttons.axis_left[0] * -30
                camera.y += buttons.axis_left[1] * 30
            }  
        } else {
            // normal player movement
            if (buttons.shoulder_top_right) {
                const vec = box2dAngleToVector(body.GetAngle())
                setMagnitude(vec, 0.5)   
                body.ApplyImpulse(vec, body.GetPosition())   
            } else {
                body.ApplyImpulse(aim(buttons.axis_left, 0.05), body.GetPosition())
            }
            
            if (buttons.axis_right) {
                player.angle += buttons.axis_right[0] * -0.1
            }
            let diff = angle - body.GetAngle()

            // Normalize difference into [-π, π]
            diff = Math.atan2(Math.sin(diff), Math.cos(diff))

            const turnSpeed = 5
            body.SetAngularVelocity(diff * turnSpeed)
        }
    })
    
}

function distance(bodyA, bodyB) {
    let posA = bodyA.GetPosition()
    let posB = bodyB.GetPosition()

    let dx = posB.x - posA.x
    let dy = posB.y - posA.y
    let distance = Math.sqrt(dx * dx + dy * dy)

    return distance
}

function drawPlayers() {
    players.forEach(({buttons, body}) => {
        const dotRed = sum(body.GetPosition(), aim(buttons.axis_left))
        const posA = box2dToScreenPosition(dotRed)
        context.fillStyle = "red"
        context.fillRect(posA.x, posA.y, 3, 3)

        const dotGreen = sum(body.GetPosition(), aim(buttons.axis_right))
        const posB = box2dToScreenPosition(dotGreen)
        context.fillStyle = "green"
        context.fillRect(posB.x, posB.y, 3, 3)
    })
    
}

function box2dAngleToVector(angle) {
    return new b2Vec2(Math.cos(angle), Math.sin(angle))
}

function setMagnitude(v, newLength) {
  const len = v.Length()
  if (len > 0) {
    v.x *= newLength / len
    v.y *= newLength / len
  }
  return v
}

function gameTick() {
    world.Step(delta, 4, 4)

    updatePlayers()
    
    tickBodies()

    removeBodies()

    context.fillStyle = "lightgray"
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    context.save()
    context.scale(1, -1)
    context.translate(camera.x, camera.y)
    world.DrawDebugData()
    context.restore()

    drawPlayers()

    drawGeodes()

    drawMiniMap()

    drawResourcesUI()
}

function drawResourcesUI() {
    context.fillStyle = 'black'
    context.fillRect(300, 900, 300, 180)
    context.font = "26px serif"
    context.fillStyle = 'white'
    context.fillText("Mothership geodes: " + mothershipResources, 320, 930);
    players.forEach((p, idx) => {
        context.fillText(`Player ${idx+1} geodes: ${players[idx].resources}`, 320, 960 + (idx*30));    
    })
}

function drawGeodes() {
    context.save()
    context.translate(camera.x, -camera.y)
    context.fillStyle = 'purple'
    context.strokeStyle = 'white'
    const scale = PHYSICS_SCALE
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'geode') {
            const xf = body.GetTransform()

            for (let fixture = body.GetFixtureList(); fixture; fixture = fixture.GetNext()) {
                const shape = fixture.GetShape()

                // Only handle polygon fixtures
                if (shape.GetType() === Box2D.Collision.Shapes.b2Shape.e_polygonShape) {
                    const vertices = shape.GetVertices()
                    const count = shape.GetVertexCount()

                    context.beginPath()
                    for (let i = 0; i < count; i++) {
                        const v = Box2D.Common.Math.b2Math.MulX(xf, vertices[i])

                        const x = (v.x * scale)
                        const y = -1 * (v.y * scale)

                        if (i === 0) context.moveTo(x, y)
                        else context.lineTo(x, y)
                    }
                    context.closePath()
                    context.fill()
                    context.stroke()
                }
            }
        }
    }
    context.restore()
}

function drawMiniMap() {
    const x = 810
    const y = 890
    const width = 300
    const height = 180
    context.save()
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + width, y)
    context.lineTo(x + width, y + height)
    context.lineTo(x, y + height)
    context.lineTo(x, y)
    context.closePath()
    context.clip()

    const scale = 1
    const OFFSET = { x: 100, y: 100 }
    
    context.fillStyle = 'black'
    context.fillRect(x, y, width, height)

    context.fillStyle = 'green'
    context.save()
    context.translate(x, y)


    const DEBUG = false 
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        DEBUG && console.log('finding body')
        const xf = body.GetTransform()

        for (let fixture = body.GetFixtureList(); fixture; fixture = fixture.GetNext()) {
            DEBUG && console.log('finding fixture')
            const shape = fixture.GetShape()

            // Only handle polygon fixtures
            if (shape.GetType() === Box2D.Collision.Shapes.b2Shape.e_polygonShape) {
                const vertices = shape.GetVertices()
                const count = shape.GetVertexCount()

                context.beginPath()
                for (let i = 0; i < count; i++) {
                    DEBUG && console.log('finding i', i)
                    const v = Box2D.Common.Math.b2Math.MulX(xf, vertices[i])

                    const x = (v.x * scale) + OFFSET.x
                    const y = -1 * (v.y * scale) + OFFSET.y

                    DEBUG && console.log(x, y)
                    if (i === 0) context.moveTo(x, y)
                    else context.lineTo(x, y)
                }
                context.closePath()
                context.fill()
            }
        }
    }
    context.strokeStyle = 'red'
    context.strokeRect(
        (-camera.x/PHYSICS_SCALE) + OFFSET.x,
        (camera.y/PHYSICS_SCALE) + OFFSET.y,
        (SCREEN_WIDTH*(scale/PHYSICS_SCALE)),
        (SCREEN_HEIGHT*(scale/PHYSICS_SCALE))
    )

    context.restore()
    context.restore()
}

function renderMousePointers() {
    mousePointers.forEach(({x, y, color}) => {
        context.fillStyle = 'green'
        context.fillRect(x, y, 20, 20)
    })
}

function turnToward(body, target) {
    const targetAngle = Math.atan2(target[0], target[1])
    const currentAngle = body.GetAngle()

    let delta = targetAngle - currentAngle

    while (delta >  Math.PI) delta -= 2 * Math.PI
    while (delta < -Math.PI) delta += 2 * Math.PI

    const turnStrength = 4
    const angularImpulse = delta * turnStrength * body.GetInertia()

    body.ApplyTorque(angularImpulse)
}

function tickBodies() {
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.name === "remover") {
            if (bb.tick === undefined) bb.tick = 0

            bb.tick += 1
        }
    }
}

function removeBodies() {
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.remove || (bb.name === "remover" && bb.tick > 2)) {
            world.DestroyBody(bb)
        }
    }
}

function compare(name1, name2, contact) {
    return (contact.m_fixtureA.GetBody().name === name1 && contact.m_fixtureB.GetBody().name === name2) ||
        (contact.m_fixtureB.GetBody().name === name1 && contact.m_fixtureA.GetBody().name === name2)
}

function name(fix) {
    return fix.GetBody().name
}

function setupContacts(contactListener) {

    contactListener.BeginContact = contact => {
        
        if (compare("remover","placer", contact)) {
            var target = name(contact.m_fixtureA) === "placer" ? contact.m_fixtureA : contact.m_fixtureB;
            target.GetBody().remove = true
        }

    }

}

function initGamepad() {
    gamepad = new Gamepad()

    /*
    const index = 0
    for (let p in players) {
        if (!p.connected) {
            console.log('setting connected')
            players[index].connected = true
            break
        } else {
            index++
        }
    }
    console.log(players)
    */
    gamepad.on('connect', e => {
        console.log(`controller ${e.index} connected`)
    })

    // const target = players[index].buttons
    const p = players
    gamepad.on('hold',    'shoulder_top_right ', e => p[e.player].buttons.shoulder_top_right = true)
    gamepad.on('release', 'shoulder_top_right ', e => p[e.player].buttons.shoulder_top_right = false)

    gamepad.on('hold',    'shoulder_top_left ', e => p[e.player].buttons.shoulder_top_left = true)
    gamepad.on('release', 'shoulder_top_left ', e => p[e.player].buttons.shoulder_top_left = false)

    gamepad.on('hold',    'button_1', e => p[e.player].buttons.button_1 = true)
    gamepad.on('release', 'button_1', e => p[e.player].buttons.button_1 = false)
    
    gamepad.on('hold',    'stick_axis_left', e => p[e.player].buttons.axis_left = e.value)
    gamepad.on('release', 'stick_axis_left', e => p[e.player].buttons.axis_left = null)

    gamepad.on('hold',    'stick_axis_right', e => p[e.player].buttons.axis_right = e.value)
    gamepad.on('release', 'stick_axis_right', e => p[e.player].buttons.axis_right = null)

}
