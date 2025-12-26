const Gamepad = require('./gamepad')
const Box2D = require('./Box2D-module')
const mapLoader = require('./mapLoader')
const _map_1 = require('../json/map_1.json')
const _map_2 = require('../json/map_2.json')
const _map_3 = require('../json/map_3.json')
const _map_4 = require('../json/map_4.json')
const _player = require('../json/player.json')
const _geodes = require('../json/geodes.json')
const _bullet = require('../json/bullet.json')
const _asteroid = require('../json/asteroid.json')

let startTime = new Date()
let endTime = null

const gravityPresets = [-0.5]
let gravityIdx = 0

const json = {
    map: _map_1, // HERE
    player: _player,
    geodes: _geodes,
    bullet: _bullet,
    asteroid: _asteroid,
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

const devices = ['BULLET', 'DAMPER', 'TRACTOR_BEAM', 'FORCE_FIELD']

const players = new Array(4).fill().map((_, index) => ({
    index,
    connected: false,
    body: null,
    angle: 90,
    gun_cooldown: 0,
    device: null,
    buttons: {
        button_1: false,
        button_2: false,
        button_3: false,
        button_4: false,
        shoulder_top_left: false,
        shoulder_top_right: false,
        shoulder_bottom_right: false,
        axis_right: null,
        axis_left: null
    }
}))

players[0].device = 'BULLET'
players[1].device = 'DAMPER'
players[2].device = 'TRACTOR_BEAM'
players[3].device = 'FORCE_FIELD'

window.addEventListener('load', init)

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

    world = new Box2D.Dynamics.b2World(new b2Vec2(0, gravityPresets[0]), true)

    world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)

    const playerSpawn = findName('spawn', world)
    if (playerSpawn) {
        for (let i = 0; i < players.length; i++) {
            const [body] = mapLoader(world, json.player, {x: playerSpawn.GetPosition().x + (i * 1), y: playerSpawn.GetPosition().y})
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
        geode.SetAngularVelocity(10)        
    })

    findAllName('asteroid_spawn', world).forEach(node => {
        const [asteroid] = mapLoader(world, json.asteroid, {x: node.GetPosition().x, y: node.GetPosition().y})
        asteroid.name = "asteroid"
        asteroid.hp = 6
    })

    setupContacts(contactListener)
    world.SetContactListener(contactListener)

    setInterval(gameTick, (1 / FPS) * 1000)
}


function gameTick() {
    if (endTime !== null) return
    world.Step(delta, 4, 4)

    checkGameOver()

    updateGeodes()

    updatePlayers()
    
    removeBodies()

    drawWorld()

    drawPlayers()

    drawGeodes()

    drawLava()

    drawResourcesUI()
}

function checkGameOver() {
    let found = false
    for (let geode = world.GetBodyList(); geode; geode = geode.GetNext()) {
        if (geode.name === 'geode') {
            found = true
        }
    }
    if (!found && !endTime) {
        endTime = new Date()
    }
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

function sum(v1, v2) {
    return {
        x: v1.x + v2.x,
        y: v1.y + v2.y
    }
}

function diff(v1, v2) {
    return {
        x: v1.x - v2.x,
        y: v1.y - v2.y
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

function updateGeodes() {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'geode') {
            body.SetAngularDamping(0)
            body.SetLinearDamping(0)
        }
    }
}

function updatePlayers() {

    players.forEach(player => {
        const { buttons, body, angle, gun_cooldown, enemy_spawn_cooldown } = player
        if (!body) return
        player.gun_cooldown = Math.max(0, gun_cooldown - 1)
        player.enemy_spawn_cooldown = Math.max(0, enemy_spawn_cooldown - 1)

        if (buttons.button_1) {
            if (player.device === 'NONE') {
                
            } else if (player.device === 'LIFTER') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 3.5) {
                        geode_body.ApplyImpulse({ x: 0, y: 1 }, geode_body.GetPosition())
                    }
                }
                for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
                    if (mothership.name === 'mothership' && distance(player.body, mothership) < 3.5) {
                        mothership.ApplyImpulse({ x: 0, y: 1 }, mothership.GetPosition())               
                    }
                }
            } else if (player.device === 'DAMPER') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 3.5) {
                        geode_body.SetAngularDamping(1)
                        geode_body.SetLinearDamping(5)
                        geode_body.ApplyImpulse(new b2Vec2(0,0.03), geode_body.GetPosition())
                    }
                }
                for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
                    if (mothership.name === 'mothership' && distance(player.body, mothership) < 3.5) {
                        mothership.SetAngularDamping(1)
                        mothership.SetLinearDamping(5)
                        mothership.ApplyImpulse(new b2Vec2(0,0.03), mothership.GetPosition())
                    }
                }
            } else if (player.device === 'TRACTOR_BEAM') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 4) {
                        const diff_vec = diff(geode_body.GetPosition(), player.body.GetPosition())
                        diff_vec.x *= -0.1
                        diff_vec.y *= -0.1
                        geode_body.ApplyImpulse(diff_vec, geode_body.GetPosition())
                    }
                }
                for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
                    if (mothership.name === 'mothership' && distance(player.body, mothership) < 4) {
                        const diff_vec = diff(mothership.GetPosition(), player.body.GetPosition())
                        diff_vec.x *= -0.1
                        diff_vec.y *= -0.1
                        mothership.ApplyImpulse(diff_vec, mothership.GetPosition())
                    }
                }
            } else if (player.device === 'FORCE_FIELD') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 4) {
                        const diff_vec = diff(geode_body.GetPosition(), player.body.GetPosition())
                        diff_vec.x *= 0.1
                        diff_vec.y *= 0.1
                        geode_body.ApplyImpulse(diff_vec, geode_body.GetPosition())
                    }
                }
                for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
                    if (mothership.name === 'mothership' && distance(player.body, mothership) < 4) {
                        const diff_vec = diff(mothership.GetPosition(), player.body.GetPosition())
                        diff_vec.x *= 0.1
                        diff_vec.y *= 0.1
                        mothership.ApplyImpulse(diff_vec, mothership.GetPosition())
                    }
                }
            } else if (player.device === 'BULLET' && gun_cooldown === 0) {
                player.gun_cooldown = 15
                const vec = box2dAngleToVector(body.GetAngle())
                setMagnitude(vec, 0.8)
                const [bullet] = mapLoader(world, json.bullet, { x: body.GetPosition().x + vec.x, y: body.GetPosition().y + vec.y })
                setMagnitude(vec, 0.6)
                bullet.ApplyImpulse(vec, bullet.GetPosition())
            }
            
        }
    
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
        
    })
    
}

const colors = {
    DAMPER: 'blue',
    LIFTER: '#6b72d1',
    TRACTOR_BEAM: '#6bbdd1',
    FORCE_FIELD: '#6bd186',
}
const circleSize = {
    DAMPER: 140,
    LIFTER: 140,
    TRACTOR_BEAM: 170,
    FORCE_FIELD: 170,
}

function drawPlayers() {
    players.forEach(({buttons, body, device}) => {
        const bodyPos = body.GetPosition()
        const dotRed = sum(bodyPos, aim(buttons.axis_left))
        const posA = box2dToScreenPosition(dotRed)
        context.fillStyle = "red"
        context.fillRect(posA.x, posA.y, 3, 3)

        const dotGreen = sum(bodyPos, aim(buttons.axis_right))
        const posB = box2dToScreenPosition(dotGreen)
        context.fillStyle = "green"
        context.fillRect(posB.x, posB.y, 3, 3)

        if (buttons.button_1 && ['DAMPER', 'LIFTER', 'TRACTOR_BEAM', 'FORCE_FIELD'].includes(device)) {
            const circlePos = box2dToScreenPosition(bodyPos)
            context.globalAlpha = 0.1
            context.strokeStyle = "black"
            context.fillStyle = colors[device]
            context.beginPath()
            context.arc(circlePos.x, circlePos.y, circleSize[device], 0, 2 * Math.PI)
            context.stroke()
            context.fill()
            context.globalAlpha = 1
        }
    })
    
}

function drawWorld() {
    context.fillStyle = "lightgray"
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    context.save()
    context.scale(1, -1)
    context.translate(camera.x, camera.y)
    world.DrawDebugData()
    context.restore()
}

function drawResourcesUI() {
    context.fillStyle = 'black'
    context.fillRect(250, 900, 540, 180)
    context.fillRect(1200, 900, 200, 70)
    
    context.font = "26px serif"
    context.fillStyle = 'white'
    //context.fillText("Mothership geodes: " + mothershipResources, 270, 930)
    players.forEach((p, idx) => {
        context.fillText(`Player ${idx+1} device: ${players[idx].device}`, 270, 960 + (idx*30))
    })
    context.fillText("Gravity:" + gravityPresets[gravityIdx], 1200, 930)
    if (endTime) {
        context.fillText("Time:" + ((endTime.getTime() - startTime.getTime()) / 1000).toFixed(2), 1200, 960)
    } else {
        context.fillText("Time:" + ((new Date().getTime() - startTime.getTime()) / 1000).toFixed(2), 1200, 960)
    }
    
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

function drawLava() {
    context.save()
    context.translate(camera.x, -camera.y)
    context.fillStyle = '#e36d6d'
    
    const scale = PHYSICS_SCALE
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'lava') {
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
                }
            }
        }
    }
    context.restore()
}

function distance(bodyA, bodyB) {
    let posA = bodyA.GetPosition()
    let posB = bodyB.GetPosition()

    let dx = posB.x - posA.x
    let dy = posB.y - posA.y
    let distance = Math.sqrt(dx * dx + dy * dy)

    return distance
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

function removeBodies() {
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.remove || (bb.name === "remover")) {
            world.DestroyBody(bb)
        }
    }    
}
const hasFixtureName = (contact, name) => {
    return contact.m_fixtureA.name === name || contact.m_fixtureB.name === name
}
const hasBodyName = (contact, name) => {
    return contact.m_fixtureA.m_body.name === name || contact.m_fixtureB.m_body.name === name
}
const getBodyName = (contact, name) => {
    return contact.m_fixtureA.m_body.name === name ? contact.m_fixtureA.m_body : contact.m_fixtureB.m_body
}
const getFixtureName = (contact, name) => {
    return contact.m_fixtureA.name === name ? contact.m_fixtureA : contact.m_fixtureB
}

function setupContacts(contactListener) {

    contactListener.BeginContact = contact => {
        if (hasBodyName(contact, 'lava') && hasFixtureName(contact, 'ship')) {
            const ship = getFixtureName(contact, 'ship')
            ship.m_body.remove = true
            return
        }        
        
        if (hasBodyName(contact, 'lava') && hasBodyName(contact, 'geode')) {
            const geode = getBodyName(contact, 'geode')
            geode.remove = true
            return
        }        
        if (hasBodyName(contact, 'geode_collector') && hasBodyName(contact, 'geode')) {
            const geode = getBodyName(contact, 'geode')
            if (!geode.remove) {
                // TODO 
            }
            geode.remove = true
            return
        }
        if (hasBodyName(contact, 'bullet')) {
            const bullet = getBodyName(contact, 'bullet')
            bullet.remove = true

            if (hasBodyName(contact, 'asteroid')) {
                const asteroid = getBodyName(contact, 'asteroid')
                asteroid.hp -= 1
                if (asteroid.hp === 0) {
                    asteroid.remove = true
                }
            }
        }        
    }
}

function initGamepad() {
    gamepad = new Gamepad()
    const p = players

    gamepad.on('connect', e => console.log(`controller ${e.index} connected`))
    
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
    
    
}

