const Gamepad = require('./gamepad')
const Box2D = require('./Box2D-module')
const mapLoader = require('./mapLoader')
const _map = require('../json/map.json')
const _ship_concorde = require('../json/ship_concorde.json')
const _astronaut = require('../json/astronaut.json')
const _mothership = require('../json/mothership.json')
const _geodes = require('../json/geodes.json')
const _bullet = require('../json/bullet.json')
const _asteroid = require('../json/asteroid.json')
const _damper = require('../json/damper.json')
const ship_interior_spec = require('../ship_interior/ship.json').ship
const hangar_interior_spec = require('../ship_interior/hangar.json').ship

const INTERIOR_SIZE = 20

const cockpit = { x: 4 * INTERIOR_SIZE, y: 5 * INTERIOR_SIZE }
const terminal = { x: 8 * INTERIOR_SIZE, y: 4 * INTERIOR_SIZE }
const ship_exit = { x: 2 * INTERIOR_SIZE, y: 1 * INTERIOR_SIZE }

const json = {
    map: _map,
    ship_concorde: _ship_concorde,
    mothership: _mothership,
    geodes: _geodes,
    bullet: _bullet,
    asteroid: _asteroid,
    damper: _damper,
    astronaut: _astronaut,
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

let enemies = []

let temp_ship_body_reference = null

const devices = ['NONE', 'LIFTER', 'DAMPER', 'PLACE_DAMPER', 'TRACTOR_BEAM', 'FORCE_FIELD']
const gravityPresets = [0, -0.5, -1, -2, -5, -10]
let gravityIdx = 1
/*
const ship_state = {
    player_state: [
        null,
        null,
        null,
        null
    ],
    pilot: null,
    driller: null,
    angle: null
}*/
let ship_states = []

const players = new Array(4).fill().map((_, index) => ({
    index,
    connected: false,
    body: null,
    state: null,
    device: 'NONE',
    buttons: {
        button_1: false,
        button_1_token: false,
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

window.addEventListener('load', init)

const mousePointers = new Array(4).fill().map((_, idx) => ({ x: 100 + (idx*40), y: 30 }))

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

    world = new Box2D.Dynamics.b2World(new b2Vec2(0, gravityPresets[1]), true)

    world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)

    /*
    const [body_ship] = mapLoader(world, json.ship_concorde, {x: shipSpawn.GetPosition().x, y: shipSpawn.GetPosition().y})
    body_ship.name = 'ship0'
    temp_ship_body_reference = body_ship
    */

    findAllName('hangar', world).forEach(node => {
        ship_states.push({
            id: 'hangar',
            player_state: [
                null,
                null,
                null,
                null
            ],
            interior_spec: hangar_interior_spec
        })
    })

    const shipSpawn = findName('spawn', world)
    
    const [body_astronaut_a] = mapLoader(world, json.astronaut, {x: shipSpawn.GetPosition().x + 0.2, y: shipSpawn.GetPosition().y})
    body_astronaut_a.name = 'astronaut0'
    players[0].state = "astronaut"
    players[0].body = body_astronaut_a

    const [body_astronaut_b] = mapLoader(world, json.astronaut, {x: shipSpawn.GetPosition().x + 0.8, y: shipSpawn.GetPosition().y})
    body_astronaut_b.name = 'astronaut1'
    players[1].state = "astronaut"
    players[1].body = body_astronaut_b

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

    findAllName('damper_spawn', world).forEach(node => {
        const [damper] = mapLoader(world, json.damper, {x: node.GetPosition().x, y: node.GetPosition().y})
        damper.name = "damper"
        damper.hp = 1
    })

    setupContacts(contactListener)
    world.SetContactListener(contactListener)

    setInterval(gameTick, (1 / FPS) * 1000)
}


function gameTick() {
    world.Step(delta, 4, 4)

    updateMothership()
    
    updateGeodes()

    updateDampers()

    updatePlayers()

    updateEnemies()
    
    removeBodies()

    drawWorld()

    drawPlayers()

    drawGeodes()

    drawLava()

    drawDampers()

    drawEnemies()

    drawMiniMap()

    drawResourcesUI()

    drawShipInterior()
}

function drawShipInterior() {
    const right_margin = 1660
    context.fillStyle = "black"
    context.fillRect(right_margin, 0, 260, 200)
    context.save()
    context.translate(right_margin, 0)

    ship_states.forEach((ship, idx) => {
        //let shouldDraw = players.filter(player => player.state === "ship_interior").length > 0
        //if (!shouldDraw) return
        ship.interior_spec.forEach((row,y) => {
            row.split("").forEach((r, x) => {
                if (r === "X") {
                    context.fillStyle = "green"
                    context.fillRect(x*INTERIOR_SIZE, y*INTERIOR_SIZE, INTERIOR_SIZE, INTERIOR_SIZE)
                }
                if (r === "H") {
                    context.fillStyle = "lightgray"
                    context.fillRect(x*INTERIOR_SIZE, y*INTERIOR_SIZE, INTERIOR_SIZE, INTERIOR_SIZE)
                }
            })
        })
    })
    

    context.fillStyle = "purple"
    context.fillRect(cockpit.x, cockpit.y, INTERIOR_SIZE, INTERIOR_SIZE)
    context.fillStyle = "blue"
    context.fillRect(terminal.x, terminal.y, INTERIOR_SIZE, INTERIOR_SIZE)
    context.fillStyle = "white"
    context.fillRect(ship_exit.x, ship_exit.y, INTERIOR_SIZE, INTERIOR_SIZE)

    context.restore()

    players.forEach(player => {
        if (player.state === "ship_interior") {
            const pos = ship_state.player_state[player.index]
            if (!pos) return
            context.save()
            context.translate(right_margin, 0)

            const c = ["red", "purple", "green", "blue"]
            context.fillStyle = c[player.index]
            context.fillRect(pos.x, pos.y, INTERIOR_SIZE/3, INTERIOR_SIZE/3)
            context.restore()    
        }
    })
}

function isInside(player_pos, destination) {
    return (
        isInsideSub(player_pos, destination) ||
        isInsideSub({x: player_pos.x + 5, y: player_pos.y }, destination) ||
        isInsideSub({x: player_pos.x, y: player_pos.y + 5 }, destination) ||
        isInsideSub({x: player_pos.x + 5, y: player_pos.y + 5 }, destination)
    )
}

function isInsideSub(pos, posPrime) {
    return (
        pos.x > posPrime.x &&
        pos.x < posPrime.x + INTERIOR_SIZE &&
        pos.y > posPrime.y &&
        pos.y < posPrime.y + INTERIOR_SIZE
    )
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

function spawnEnemy() {
    const DISTANCE = 30
    const mothership = findName('mothership', world)
    const pos = mothership.GetPosition()
    const radians = Math.random()*(Math.PI*2)
    const originalDirection = new b2Vec2(0, -DISTANCE)
    const spawn = rotate(radians, originalDirection)

    enemies.push({
        state: 'APPROACH',
        x: pos.x + spawn.x,
        y: pos.y + spawn.y,
        remove: false
    })
}

function updateDampers() {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'damper') {
            for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                if (geode_body.name === 'geode' && distance(body, geode_body) < 3.5) {
                    geode_body.SetAngularDamping(1)
                    geode_body.SetLinearDamping(5)
                    geode_body.ApplyImpulse(new b2Vec2(0,0.03), geode_body.GetPosition())
                }
            }
            for (let mothership = world.GetBodyList(); mothership; mothership = mothership.GetNext()) {
                if (mothership.name === 'mothership' && distance(body, mothership) < 3.5) {
                    mothership.SetAngularDamping(1)
                    mothership.SetLinearDamping(5)
                    mothership.ApplyImpulse(new b2Vec2(0,0.03), mothership.GetPosition())
                }
            }
        }
    }
    
}

function updateEnemies() {
    const mothership = findName('mothership', world)
    const bullets = findAllName('bullet', world)
    bullets.forEach(b => {
        enemies.forEach(e => {
            const wrapped = { GetPosition: () => ({ x: e.x, y: e.y })}
            if (distance(b, wrapped) < 1) {
                e.remove = true
            }    
        })    
        
    })
    enemies.forEach((e, idx) => {
        const wrapped = { GetPosition: () => ({ x: e.x, y: e.y })}
        if (distance(mothership, wrapped) < 3) {
            e.state = 'ATTACK'
        } else {
            e.state = 'APPROACH'
            
            const _sum = diff(mothership.GetPosition(), wrapped.GetPosition())
            
            const _aim = aim([_sum.x, -_sum.y], 0.002)
            e.x += _aim.x
            e.y += _aim.y            
        }        
    })
    enemies = enemies.filter(e => !e.remove)
}

function updateMothership() {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'mothership') {
            body.SetAngularDamping(0)
            body.SetLinearDamping(0)
        }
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
    players.forEach(({buttons}) => {
        if (!buttons.button_1) {
            buttons.button_1_token = true
        }
    })
    players.forEach(player => {
        const { state, body } = player
        if (!body) return
        if (state === "astronaut") {
            updateAstronaut(player)
        }
        if (state === "ship_interior") {
            updateInterior(player)
        }
        if (state === "ship_pilot") {
            updatePilot(player)
        }
    })
}

function updateAstronaut(player) {
    const { buttons, body, index } = player
    body.ApplyImpulse(aim(buttons.axis_left, 0.05), body.GetPosition())

    if (buttons.button_1 && buttons.button_1_token) {
        buttons.button_1_token = false
        for (let body = world.GetBodyList(); body; body = body.GetNext()) {
            if (body.name === 'hangar' && distance(player.body, body) < 1.4) {
                body.remove = true
                player.state = "ship_interior"
                player.body = body
                ship_states.find(({id}) => id === 'hangar').player_state[player.index] = { x: 22, y: 22 + (player.index * 40) }
            } else if (body.name === 'ship' && distance(player.body, body) < 1.4) {
                body.remove = true
                player.state = "ship_interior"
                player.body = body
                ship_states.find(({id}) => id === 'ship').player_state[player.index] = { x: 22, y: 22 + (player.index * 40) }
            }
        }
    }
}

function updateInterior(player) {
    const { buttons, index } = player
    const player_pos = ship_state.player_state[player.index]
    
    if (buttons.button_1 && buttons.button_1_token) {
        buttons.button_1_token = false
        if (isInside(player_pos, cockpit)) {
            player.state = "ship_pilot"
        }
        if (isInside(player_pos, terminal)) {

        }
        if (isInside(player_pos, ship_exit)) {
            const [body_astronaut] = mapLoader(world, json.astronaut, {x: temp_ship_body_reference.GetPosition().x + 0.2, y: temp_ship_body_reference.GetPosition().y})
            body_astronaut.name = 'astronaut' + player.index
            player.state = "astronaut"
            player.body = body_astronaut
        }

    }
    if (buttons.axis_left === null) return

    let smashed_wall = false
    
    const attempt_pos = {
        x: ship_state.player_state[index].x + buttons.axis_left[0],
        y: ship_state.player_state[index].y + buttons.axis_left[1] 
    }
    ship_interior_spec.forEach((row,y) => {
        row.split("").forEach((r, x) => {
            if (r === "X" && isInside(attempt_pos, {x: x*INTERIOR_SIZE, y: y*INTERIOR_SIZE})) {
                smashed_wall = true
            }
        })
    })
    if (!smashed_wall) {
        ship_state.player_state[index].x += buttons.axis_left[0]
        ship_state.player_state[index].y += buttons.axis_left[1]
    }
}

const ship_state_tmp = {
    angle: 0,
    gun_cooldown: 1000,
    enemy_spawn_cooldown: 1000,
    spawn_stuff_reset: false,
}

function updatePilot(player) {
    const { buttons, body } = player
    const { angle } = ship_state
    const { gun_cooldown, enemy_spawn_cooldown } = ship_state_tmp
    player.gun_cooldown = Math.max(0, gun_cooldown - 1)
    player.enemy_spawn_cooldown = Math.max(0, enemy_spawn_cooldown - 1)

    if (buttons.button_3 && enemy_spawn_cooldown === 0) {
        player.enemy_spawn_cooldown = 10
        spawnEnemy()
    }
    if (buttons.shoulder_bottom_right && gun_cooldown === 0) {
        player.gun_cooldown = 15
        const vec = box2dAngleToVector(body.GetAngle())
        setMagnitude(vec, 0.8)
        const [bullet] = mapLoader(world, json.bullet, { x: body.GetPosition().x + vec.x, y: body.GetPosition().y + vec.y })
        setMagnitude(vec, 0.6)
        bullet.ApplyImpulse(vec, bullet.GetPosition())
    }
    if (buttons.button_2) {
        for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
            if (geode_body.name === 'geode' && distance(player.body, geode_body) < 1.4 && player.resources < 20 && geode_body.resources >= 0) {
                geode_body.resources -= 1
                player.resources += 1

                if (geode_body.resources <= 0) {
                    world.DestroyBody(geode_body)
                }
            }
        }
    }

    if (buttons.button_1 && buttons.button_1_token) {
        buttons.button_1_token = false
        player.state = "ship_interior"
        player.body = temp_ship_body_reference
        ship_state.player_state[player.index] = { x: cockpit.x, y: cockpit.y }
    }
    if (!buttons.button_7) player.spawn_stuff_reset = true
    if (buttons.button_7) {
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
        } else if (player.device === 'PLACE_DAMPER' && player.spawn_stuff_reset) {
            player.spawn_stuff_reset = false
            const target = box2dAngleToVector(player.body.GetAngle())
            setMagnitude(target, 4)
            const damperPos = {
                x: body.GetPosition().x + target.x,
                y: body.GetPosition().y + target.y
            }
            const [damper] = mapLoader(world, json.damper, damperPos)
            damper.name = "damper"
            damper.hp = 1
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
            ship_state.angle += buttons.axis_right[0] * -0.1
        }
        let diff = angle - body.GetAngle()

        // Normalize difference into [-π, π]
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))

        const turnSpeed = 5
        body.SetAngularVelocity(diff * turnSpeed)
    }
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
    return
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

function drawDampers() {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'damper') {
            const circlePos = box2dToScreenPosition(body.GetPosition())
            context.globalAlpha = 0.1
            context.strokeStyle = "black"
            context.fillStyle = "blue"
            context.beginPath()
            context.arc(circlePos.x, circlePos.y, 140, 0, 2 * Math.PI)
            context.stroke()
            context.fill()
            context.globalAlpha = 1        
        }
    }
}

function drawEnemies() {
    enemies.forEach(e => {
        context.fillStyle = e.state === 'APPROACH' ? 'gray' : 'red'
        const pos = box2dToScreenPosition(e)
        context.fillRect(pos.x, pos.y, 30, 30)    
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
    context.fillText("Mothership geodes: " + mothershipResources, 270, 930)
    players.forEach((p, idx) => {
        context.fillText(`Player ${idx+1} geodes: ${players[idx].resources}    device: ${players[idx].device}`, 270, 960 + (idx*30))
    })
    context.fillText("Gravity:" + gravityPresets[gravityIdx], 1200, 930)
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

    const scale = 1.8
    const OFFSET = { x: 100, y: 100 }
    
    context.fillStyle = 'black'
    context.fillRect(x, y, width, height)

    context.fillStyle = 'green'
    context.globalAlpha = 0.6
    context.save()
    context.translate(x, y)
    
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {        
        if (['player0', 'player1', 'player2', 'player3', 'geode'].includes(body.name)) continue

        const xf = body.GetTransform()

        for (let fixture = body.GetFixtureList(); fixture; fixture = fixture.GetNext()) {            
            const shape = fixture.GetShape()

            // Only handle polygon fixtures
            if (shape.GetType() === Box2D.Collision.Shapes.b2Shape.e_polygonShape) {
                const vertices = shape.GetVertices()
                const count = shape.GetVertexCount()

                context.fillStyle = 'green'
                context.globalAlpha = 0.6

                context.beginPath()
                for (let i = 0; i < count; i++) {                    
                    const v = Box2D.Common.Math.b2Math.MulX(xf, vertices[i])

                    const x = (v.x * scale) + OFFSET.x
                    const y = -1 * (v.y * scale) + OFFSET.y
                    
                    if (i === 0) context.moveTo(x, y)
                    else context.lineTo(x, y)
                }
                context.closePath()
                context.fill()
            }
        }
    }
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (['player0', 'player1', 'player2', 'player3'].includes(body.name)) {
            context.fillStyle = 'green'
            context.globalAlpha = 1
            context.beginPath()
            const x = (body.GetPosition().x * scale) + OFFSET.x
            const y = -1 * (body.GetPosition().y * scale) + OFFSET.y
            context.arc(x, y, 2.5, 0, Math.PI * 2)
            context.closePath()
            context.fill()
        }
        if (body.name === 'geode') {
            context.fillStyle = 'purple'
            context.globalAlpha = 1
            context.beginPath()
            const x = (body.GetPosition().x * scale) + OFFSET.x
            const y = -1 * (body.GetPosition().y * scale) + OFFSET.y
            context.arc(x, y, 2.5, 0, Math.PI * 2)
            context.closePath()
            context.fill()
        }
    }

    enemies.forEach(enemy => {
        context.fillStyle = 'red'
        context.globalAlpha = 1
        context.beginPath()
        const x = (enemy.x * scale) + OFFSET.x
        const y = -1 * (enemy.y * scale) + OFFSET.y
        context.arc(x, y, 1.5, 0, Math.PI * 2)
        context.closePath()
        context.fill()
    })
    
    context.globalAlpha = 0.6
    context.strokeStyle = 'red'
    context.strokeWidth = 1
    context.strokeRect(
        (-camera.x/PHYSICS_SCALE) + OFFSET.x,
        (camera.y/PHYSICS_SCALE) + OFFSET.y,
        (SCREEN_WIDTH*(scale/PHYSICS_SCALE)),
        (SCREEN_HEIGHT*(scale/PHYSICS_SCALE))
    )
    context.globalAlpha = 1
    context.strokeWidth = 1

    context.restore()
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

function removeBodies() {
    for (var bb = world.m_bodyList; bb; bb = bb.m_next){
        if (bb.remove || (bb.name === "remover")) {
            world.DestroyBody(bb)
            bb._destroyed = true
            delete bb
        }
        if (bb.replace) {
            makeDynamic(world, bb)        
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

function makeDynamic(world, body) {
  const oldPos = body.GetPosition()
  const oldAngle = body.GetAngle()

  const fixtureData = [];
  for (let f = body.GetFixtureList(); f; f = f.GetNext()) {
    const shape = f.GetShape()

    fixtureData.push({
      shape: shape,
      density: f.GetDensity(),
      friction: f.GetFriction(),
      restitution: f.GetRestitution(),
      isSensor: f.IsSensor()
    })
  }

  
  world.DestroyBody(body)

  const bodyDef = new Box2D.Dynamics.b2BodyDef()
  bodyDef.active = true
  bodyDef.angle = 0
  bodyDef.angularVelocity = 0
  bodyDef.linearVelocity = 0
  bodyDef.name = 'test'
  bodyDef.type = 2 // dynamic
  bodyDef.position = {x: 0, y: 0}
  bodyDef.position.x = oldPos.x
  bodyDef.position.y = oldPos.y
  
  const newBody = world.CreateBody(bodyDef)

  fixtureData.forEach(fx => {
    const fixDef = new Box2D.Dynamics.b2FixtureDef()
    fixDef.friction = fx.friction
    fixDef.density = fx.density
    fixDef.restitution = 0
    fixDef.shape = fx.shape
    newBody.CreateFixture(fixDef)
  })

  return newBody
}

const hasSensor = (contact) => {
    return contact.m_fixtureA.m_isSensor || contact.m_fixtureB.m_isSensor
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

function setupContacts(contactListener) {

    contactListener.BeginContact = contact => {
        if (hasBodyName(contact, 'lava') && hasBodyName(contact, 'geode')) {
            const geode = getBodyName(contact, 'geode')
            geode.remove = true
            return
        }        
        if (hasFixtureName(contact, 'mothership_collector') && hasBodyName(contact, 'geode')) {
            const geode = getBodyName(contact, 'geode')
            if (!geode.remove) {
                mothershipResources += 30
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
        if (hasBodyName(contact, 'damper') && hasBodyName(contact, 'bullet')) {
            const damper = getBodyName(contact, 'damper')
            const bullet = getBodyName(contact, 'bullet')
            damper.remove = true
            bullet.remove = true
        }        
    }
}

const cycleDeviceUp = (name) => {
    const index = devices.findIndex((x) => x === name)
    if (index === -1)
        throw new Error('Cannot find device', name)

    return devices[(index + 1) % devices.length]
}

const cycleDeviceDown = (name) => {
    let index = devices.findIndex((x) => x === name)
    if (index === -1)
        throw new Error('Cannot find device', name)

    index -= 1
    return devices[index === -1 ? devices.length-1 : index]
}

const cycleGravity = () => {
    gravityIdx = (gravityIdx + 1) % gravityPresets.length
    world.SetGravity(new b2Vec2(0, gravityPresets[gravityIdx]))
    world.ClearForces()
}

function initGamepad() {
    gamepad = new Gamepad()
    const p = players

    gamepad.on('connect', e => console.log(`controller ${e.index} connected`))
    
    gamepad.on('hold',    'shoulder_top_right ', e => p[e.player].buttons.shoulder_top_right = true)
    gamepad.on('release', 'shoulder_top_right ', e => p[e.player].buttons.shoulder_top_right = false)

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
    
    gamepad.on('press',   'd_pad_up', e => p[e.player].device = cycleDeviceUp(p[e.player].device))
    gamepad.on('press',   'd_pad_down', e => p[e.player].device = cycleDeviceDown(p[e.player].device))
    gamepad.on('press',   'd_pad_left', e => p[e.player].device = 'TRACTOR_BEAM')
    gamepad.on('press',   'd_pad_right', e => p[e.player].device = 'FORCE_FIELD')
    gamepad.on('press',   'select', e => cycleGravity())
    
}

