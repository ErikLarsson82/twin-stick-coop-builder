const Gamepad = require('./gamepad')
const Box2D = require('./Box2D-module')
const mapLoader = require('./mapLoader')
const _map_asteroid_1 = require('../json/map_asteroid_1.json')
const _ship_shop = require('../json/ship_shop.json')
const _generic_rock = require('../json/generic_rock.json')
const _astronaut = require('../json/astronaut.json')
const _astronaut_observer_cone = require('../json/astronaut_observer_cone.json')
const _astronaut_observer_cone_upgraded = require('../json/astronaut_observer_cone_upgraded.json')
const _geodes = require('../json/geodes.json')
const _bullet = require('../json/bullet.json')
const _asteroid = require('../json/asteroid.json')

const button_help_icon_a = new Image(12, 12)
button_help_icon_a.src = "images/button_help_icon_a.png"

let startTime = new Date()
let endTime = null

const INFINITE_MONEY = true

const MAGIC_NUMBERS = {
    player: {
        backback_limits: {
            standard: {
                BACKPACK_LIMIT_STONE: 5 * 60,
                BACKPACK_LIMIT_GEODE: 20 * 60,
            },
            upgraded_backpack: {
                BACKPACK_LIMIT_STONE: 10 * 60,
                BACKPACK_LIMIT_GEODE: 40 * 60,
            }
        },
        collision: {
            DISTANCE_TO_SHOP: 3
        }
    },
    upgrades: {
        backpack_upgrade_cost: {
            stone: 10 * 60,
            geode: 0,
        },
        vacuum_cone_upgrade_cost: {
            stone: 10 * 60,
            geode: 0,
        },
        vacuum_speed_upgrade_cost: {
            stone: 10 * 60,
            geode: 0,
        }
    }
}

const player_colors = ['black', 'pink', 'blue', 'green']
const json = {
    map: _map_asteroid_1, // HERE
    ship_shop: _ship_shop,
    astronaut: _astronaut,    
    astronaut_observer_cone: _astronaut_observer_cone,
    astronaut_observer_cone_upgraded: _astronaut_observer_cone_upgraded,
    geodes: _geodes,
    bullet: _bullet,
    asteroid: _asteroid,
    generic_rock: _generic_rock,
}

var canvas, context, world, debugDraw, gamepad, contactListener


const b2Vec2 = Box2D.Common.Math.b2Vec2

const FPS = 60
const delta = 1.0/FPS

const PHYSICS_SCALE = 45

const SCREEN_WIDTH = 1920
const SCREEN_HEIGHT = 1080

// needs state management
/*
body: null,
angle: 90,
gun_cooldown: 0,
device: null,
*/

const ship_shop_state = {
    resources: {
        stone: 0,
        geode: 0,
    }
}

const ship_shop_ui = {
    name_label: 'Shop:',
    options: ['Transfer minerals', 'Buy', 'Upgrades'],
    selected: null,
}
const ship_shop_sub_ui_buy = {
    name_label: 'Buy:',
    options: ['Ship: Venom', 'Ship: Clusterman'],
    selected: null,
}
const ship_shop_sub_ui_upgrades = {
    name_label: 'Upgrade:',
    options: ['Vacuum cone', 'Backpack storage', 'Vacuum speed'],
    selected: null,
}
const ui_list = [ship_shop_ui, ship_shop_sub_ui_buy, ship_shop_sub_ui_upgrades]

let generic_rock_states = []

const players = new Array(4).fill(null).map((_, index) => ({
    index,
    connected: false,
    equipment: 'VACUUM',
    vacuum_size: 'SMALL',
    vacuum_speed: 1,
    backpack: {
        content: {
            stone: 0,
            geode: 0,
        },
        limit: {
            stone: MAGIC_NUMBERS.player.backback_limits.standard.BACKPACK_LIMIT_STONE,
            geode: MAGIC_NUMBERS.player.backback_limits.standard.BACKPACK_LIMIT_GEODE,
        }
    },
    vacuum: {
        is_collecting_stone: 0,
        is_collecting_geode: 0,
    },    
    buttons: {
        button_1: false,
        button_1_token: false,
        button_2: false,
        button_2_token: false,
        button_3: false,
        button_4: false,
        shoulder_top_left: false,
        shoulder_top_right: false,
        shoulder_bottom_right: false,
        axis_right: null,
        axis_left: null,
        d_pad_button_up: false,
        d_pad_button_up_token: false,
        d_pad_button_down: false,
        d_pad_button_down_token: false,
        d_pad_button_left: false,
        d_pad_button_left_token: false,
        d_pad_button_right: false,
        d_pad_button_right_token: false,
    }
}))

window.kurt = Box2D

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

    world = new Box2D.Dynamics.b2World(new b2Vec2(0, 0), true)

    world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)

    const playerSpawn = findName('spawn', world)
    if (playerSpawn) {
        const [player] = mapLoader(world, json.astronaut, {x: playerSpawn.GetPosition().x, y: playerSpawn.GetPosition().y})
        player.name = "player_0"
        players[0].body = player

        const [observer_cone_small] = mapLoader(world, json.astronaut_observer_cone, {x: playerSpawn.GetPosition().x, y: playerSpawn.GetPosition().y})
        observer_cone_small.name = "player_0_observer_cone_small"
        observer_cone_small.player = player

        const [observer_cone_large] = mapLoader(world, json.astronaut_observer_cone_upgraded, {x: playerSpawn.GetPosition().x, y: playerSpawn.GetPosition().y})
        observer_cone_large.name = "player_0_observer_cone_large"
        observer_cone_large.player = player
    } else {
        console.error('Missing player spawn')
    }

    findAllName('spawn_ship_shop', world).forEach(node => {
        const [ship_shop] = mapLoader(world, json.ship_shop, {x: node.GetPosition().x, y: node.GetPosition().y})
        ship_shop.name = "ship_shop"        
    })

    findAllName('spawn_generic_rock', world).forEach(node => {
        const [generic_rock] = mapLoader(world, json.generic_rock, {x: node.GetPosition().x, y: node.GetPosition().y})
        generic_rock_states.push({
            body: generic_rock,
            stone: 50,
            geodes: 10,
            remove_me: false
        })
    })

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

    updateRocks()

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

function updateRocks() {
    generic_rock_states = generic_rock_states.filter(x => {
        
        for (let body = world.GetBodyList(); body; body = body.GetNext()) {
            const isRelevantBody = body.name === 'player_0_observer_cone_small' || body.name === 'player_0_observer_cone_large'
            if (!isRelevantBody) continue
            //if (body.name !== 'player_0_observer_cone_small') continue
            let manifold = new Box2D.Collision.b2Manifold()
            Box2D.Collision.b2Collision.CollidePolygonAndCircle(manifold, body.m_fixtureList.m_shape, body.m_xf, x.body.m_fixtureList.m_shape, x.body.m_xf)
            if (manifold.m_pointCount > 0 && players[0].backpack.content.stone < MAGIC_NUMBERS.player.backback_limits.standard.BACKPACK_LIMIT_STONE) {
                x.stone -= 1
                players[0].backpack.content.stone += 1
            }
        }
        if (x.stone <= 0) {
            x.body.remove = true
            x.body = null
            return false
        }
        return true
    })
}

function updateGeodes() {
    // TODO why do i have this!?
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === 'geode') {
            body.SetAngularDamping(0)
            body.SetLinearDamping(0)
        }
    }
}

function updatePlayers() {

    players.forEach(player => {
        
        // TODO get this from where? angle, gun_cooldown
        const { buttons, body } = player
        if (!buttons.button_1) buttons.button_1_token = true
        if (!buttons.button_2) buttons.button_2_token = true
        if (!buttons.d_pad_button_up) buttons.d_pad_button_up_token = true
        if (!buttons.d_pad_button_down) buttons.d_pad_button_down_token = true
        if (!buttons.d_pad_button_left) buttons.d_pad_button_left_token = true
        if (!buttons.d_pad_button_right) buttons.d_pad_button_right_token = true
        if (!body) return

        if (updateUI(player)) return
        /*
        player.gun_cooldown = Math.max(0, gun_cooldown - 1)
        
        if (buttons.button_1) {
            if (player.device === 'NONE') {
                
            } else if (player.device === 'DAMPER') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 3.5) {
                        geode_body.SetAngularDamping(1)
                        geode_body.SetLinearDamping(5)
                        geode_body.ApplyImpulse(new b2Vec2(0,0.03), geode_body.GetPosition())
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
            } else if (player.device === 'FORCE_FIELD') {
                for (let geode_body = world.GetBodyList(); geode_body; geode_body = geode_body.GetNext()) {
                    if (geode_body.name === 'geode' && distance(player.body, geode_body) < 4) {
                        const diff_vec = diff(geode_body.GetPosition(), player.body.GetPosition())
                        diff_vec.x *= 0.1
                        diff_vec.y *= 0.1
                        geode_body.ApplyImpulse(diff_vec, geode_body.GetPosition())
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
        */
        if (player.vacuum.is_collecting_stone > 0 && player.backpack.content.stone < player.backpack.limit.stone) {
            player.backpack.content.stone += players[0].vacuum_speed
        }
        if (player.vacuum.is_collecting_geode > 0 && player.backpack.content.geode < player.backpack.limit.geode) {
            player.backpack.content.geode += players[0].vacuum_speed
        }
        
        body.ApplyImpulse(aim(buttons.axis_left, 0.05), body.GetPosition())
        body.SetLinearDamping(2)

        for (let body = world.GetBodyList(); body; body = body.GetNext()) {
            if (!players[0].body) break
            if (players[0].equipment !== 'VACUUM') break
            if (body.name !== 'player_0_observer_cone_small') continue
            
            const target = buttons.axis_right ? vectorToBox2dAngle({x: buttons.axis_right[0], y: buttons.axis_right[1]*-1}) : 0
            const observer_pos = buttons.axis_right ? players[0].body.GetPosition() : { x: -2, y: -2 }
            players[0].vacuum_size === 'SMALL'
            ? body.SetPositionAndAngle(observer_pos, target)
            : body.SetPositionAndAngle({ x: -2, y: -2 }, 0)
        }
        for (let body = world.GetBodyList(); body; body = body.GetNext()) {
            if (!players[0].body) break
            if (players[0].equipment !== 'VACUUM') break
            if (body.name !== 'player_0_observer_cone_large') continue
            
            const target = buttons.axis_right ? vectorToBox2dAngle({x: buttons.axis_right[0], y: buttons.axis_right[1]*-1}) : 0
            const observer_pos = buttons.axis_right ? players[0].body.GetPosition() : { x: -2, y: -2 }
            players[0].vacuum_size === 'LARGE'
            ? body.SetPositionAndAngle(observer_pos, target)
            : body.SetPositionAndAngle({ x: -2, y: -2 }, 0)
        }

        findBodyAndFn('ship_shop', _body => {
            if (buttons.button_1 && buttons.button_1_token) {
                buttons.button_1_token = false
                if (distance(_body, body) < MAGIC_NUMBERS.player.collision.DISTANCE_TO_SHOP) {
                    ship_shop_ui.selected = 0
                }
            }
        })

        if (buttons.button_1 && buttons.button_1_token) {
            buttons.button_1_token = false
        }
    })
}

function updateUI(player) {
    const { buttons } = player
    let interaction = false
    if (buttons.d_pad_button_up && buttons.d_pad_button_up_token) {
        buttons.d_pad_button_up_token = false
        ui_list.forEach(ui => {
            if (ui.selected !== null) {
                interaction = true
                ui.selected = (ui.selected - 1 + ui.options.length) % ui.options.length
            }
        })
    }
    if (buttons.d_pad_button_down && buttons.d_pad_button_down_token) {
        buttons.d_pad_button_down_token = false
        ui_list.forEach(ui => {
            if (ui.selected !== null) {
                interaction = true
                ui.selected = (ui.selected + 1 + ui.options.length) % ui.options.length
            }
        })
    }
    if (buttons.button_1 && buttons.button_1_token) {        
        if (ship_shop_ui.selected !== null) {
            buttons.button_1_token = false
            interaction = true
            if (ship_shop_ui.selected === 0) {
                // 'Transfer minerals'
                ship_shop_state.resources.stone += players[0].backpack.content.stone
                ship_shop_state.resources.geode += players[0].backpack.content.geode
                players[0].backpack.content.stone = 0
                players[0].backpack.content.geode = 0
            } else if (ship_shop_ui.selected === 1) {
                // 'Buy'
                ship_shop_ui.selected = null
                ship_shop_sub_ui_buy.selected = 0
            } else if (ship_shop_ui.selected === 2) {
                // 'Upgrades'
                ship_shop_ui.selected = null
                ship_shop_sub_ui_upgrades.selected = 0
            }
        } else if (ship_shop_sub_ui_upgrades.selected !== null) {
            buttons.button_1_token = false
            interaction = true
            if (ship_shop_sub_ui_upgrades.selected === 0) {
                // 'Vacuum cone'
                const has_stone = ship_shop_state.resources.stone >= MAGIC_NUMBERS.upgrades.vacuum_cone_upgrade_cost.stone
                const has_geode = ship_shop_state.resources.geode >= MAGIC_NUMBERS.upgrades.vacuum_cone_upgrade_cost.geode
                if (has_stone && has_geode || INFINITE_MONEY) {
                    ship_shop_state.resources.stone -= MAGIC_NUMBERS.upgrades.vacuum_cone_upgrade_cost.stone
                    ship_shop_state.resources.geode -= MAGIC_NUMBERS.upgrades.vacuum_cone_upgrade_cost.geode
                    players[0].vacuum_size = 'LARGE'
                    console.log('Vacuum cone upgraded')
                } else {
                    console.log('Cant afford')
                }
            } else if (ship_shop_sub_ui_upgrades.selected === 1) {
                // 'Backpack storage'
                const has_stone = ship_shop_state.resources.stone >= MAGIC_NUMBERS.upgrades.backpack_upgrade_cost.stone
                const has_geode = ship_shop_state.resources.geode >= MAGIC_NUMBERS.upgrades.backpack_upgrade_cost.geode
                if (has_stone && has_geode || INFINITE_MONEY) {
                    ship_shop_state.resources.stone -= MAGIC_NUMBERS.upgrades.backpack_upgrade_cost.stone
                    ship_shop_state.resources.geode -= MAGIC_NUMBERS.upgrades.backpack_upgrade_cost.geode
                    players[0].backpack.limit.stone = MAGIC_NUMBERS.player.backback_limits.upgraded_backpack.BACKPACK_LIMIT_STONE
                    players[0].backpack.limit.geode = MAGIC_NUMBERS.player.backback_limits.upgraded_backpack.BACKPACK_LIMIT_GEODE
                    console.log('Backpack storage upgraded')
                } else {
                    console.log('Cant afford')
                }
            } else if (ship_shop_sub_ui_upgrades.selected === 2) {
                // 'Drill speed'
                const has_stone = ship_shop_state.resources.stone >= MAGIC_NUMBERS.upgrades.vacuum_speed_upgrade_cost.stone
                const has_geode = ship_shop_state.resources.geode >= MAGIC_NUMBERS.upgrades.vacuum_speed_upgrade_cost.geode
                if (has_stone && has_geode || INFINITE_MONEY) {
                    ship_shop_state.resources.stone -= MAGIC_NUMBERS.upgrades.vacuum_speed_upgrade_cost.stone
                    ship_shop_state.resources.geode -= MAGIC_NUMBERS.upgrades.vacuum_speed_upgrade_cost.geode
                    players[0].vacuum_speed = 2
                    console.log('Vacuum speed upgraded')
                } else {
                    console.log('Cant afford')
                }
            }
        }
    }
    if (buttons.button_2 && buttons.button_2_token) {
        buttons.button_2_token = false
        interaction = true
        if (ship_shop_sub_ui_buy.selected !== null || ship_shop_sub_ui_upgrades.selected !== null) {
            ship_shop_sub_ui_buy.selected = null
            ship_shop_sub_ui_upgrades.selected = null
            ship_shop_ui.selected = 0
        } else {
            ship_shop_ui.selected = null
        }
    }
    return interaction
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
    players.forEach(({buttons, body}, idx) => {
        let device = 'NONE' // TODO get device from ship!?
        if (!body) return
        const bodyPos = body.GetPosition()
        const posC = box2dToScreenPosition(bodyPos)
        const dotRed = sum(bodyPos, aim(buttons.axis_left))
        const posA = box2dToScreenPosition(dotRed)
        context.fillStyle = "red"
        context.fillRect(posA.x, posA.y, 3, 3)

        const dotGreen = sum(bodyPos, aim(buttons.axis_right))
        const posB = box2dToScreenPosition(dotGreen)
        context.fillStyle = "green"
        context.fillRect(posB.x, posB.y, 3, 3)

        context.fillStyle = player_colors[idx]
        context.fillRect(posC.x-10, posC.y-10, 20, 20)

        if (buttons.button_1 && ['DAMPER', 'TRACTOR_BEAM', 'FORCE_FIELD'].includes(device)) {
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

        findBodyAndFn('ship_shop', _body => {
            if (distance(_body, body) < MAGIC_NUMBERS.player.collision.DISTANCE_TO_SHOP) {
                context.save()
                context.translate(posC.x - 12, posC.y - 12)
                context.scale(2,2)                
                context.drawImage(button_help_icon_a, 0, 0)
                context.restore()
            }
        })
    })
    
}

function drawWorld() {
    context.fillStyle = "lightgray"
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    context.save()
    context.scale(1, -1)
    world.DrawDebugData()
    context.restore()
}

function drawResourcesUI() {
    context.fillStyle = 'black'
    context.fillRect(250, 900, 900, 180)
    //context.fillRect(1200, 900, 200, 70)
    
    context.font = "26px serif"
    context.fillStyle = 'white'
    players.forEach((p, idx) => {
        context.fillText(`Player ${idx+1} device: ${p.equipment} backpack: {stone=${p.backpack.content.stone.toFixed(0)},geode=${p.backpack.content.geode.toFixed(0)}} ${players[0].vacuum.is_collecting_stone} ${players[0].vacuum.is_collecting_geode}`, 270, 960 + (idx*30))
    })

    ui_list.forEach(ui => {
        const row_size = 25
        const padding = 20
        if (ui.selected === null) return
        context.save()
        context.translate(1600, 100)
        context.fillStyle = 'black'
        context.fillRect(0, 0, 300, 180)
        context.font = '26px serif'
        context.fillStyle = 'gray'
        context.fillText('Player 1', padding, padding + (row_size * 1))
        context.fillStyle = 'white'
        context.fillText(ui.name_label, padding, padding + (row_size * 2))
        ui.options.forEach((option, option_idx) => {
            const text_option_including_selected = `${ui.selected === option_idx ? '-> ': '   '} ${option}`
            context.fillText(text_option_including_selected, padding, padding + ((3 + option_idx) * row_size))
        })
        context.restore()
    })
    
    /*
    if (endTime) {
        context.fillText("Time:" + ((endTime.getTime() - startTime.getTime()) / 1000).toFixed(2), 1200, 960)
    } else {
        context.fillText("Time:" + ((new Date().getTime() - startTime.getTime()) / 1000).toFixed(2), 1200, 960)
    }
    */
    
}

function drawGeodes() {
    context.save()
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

    // Collection stone and geode
    return 
    contactListener.BeginContact = contact => {
        if (hasBodyName(contact, 'player_0_observer_cone_small') && hasBodyName(contact, 'generic_rock')) {
            // TODO player index
            players[0].vacuum.is_collecting_stone += 1
            return
        }

        // Small
        if (hasBodyName(contact, 'player_0_observer_cone_small') && hasFixtureName(contact, 'stone')) {
            // TODO player index
            players[0].vacuum.is_collecting_stone += 1
            return
        }
        
        if (hasBodyName(contact, 'player_0_observer_cone_small') && hasBodyName(contact, 'geode')) {
            // TODO player index
            players[0].vacuum.is_collecting_geode += 1
            return
        }

        // Large
        if (hasBodyName(contact, 'player_0_observer_cone_large') && hasFixtureName(contact, 'stone')) {
            // TODO player index
            players[0].vacuum.is_collecting_stone += 1
            return
        }
        
        if (hasBodyName(contact, 'player_0_observer_cone_large') && hasBodyName(contact, 'geode')) {
            // TODO player index
            players[0].vacuum.is_collecting_geode += 1
            return
        }
    }
    
    contactListener.EndContact = contact => {
        // Small
        if (hasBodyName(contact, 'player_0_observer_cone_small') && hasFixtureName(contact, 'stone')) {
            // TODO player index
            players[0].vacuum.is_collecting_stone -= 1
            return
        }
        
        if (hasBodyName(contact, 'player_0_observer_cone_small') && hasBodyName(contact, 'geode')) {
            // TODO player index
            players[0].vacuum.is_collecting_geode -= 1
            return
        }

        // Large
        if (hasBodyName(contact, 'player_0_observer_cone_large') && hasFixtureName(contact, 'stone')) {
            // TODO player index
            players[0].vacuum.is_collecting_stone -= 1
            return
        }
        
        if (hasBodyName(contact, 'player_0_observer_cone_large') && hasBodyName(contact, 'geode')) {
            // TODO player index
            players[0].vacuum.is_collecting_geode -= 1
            return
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

    gamepad.on('hold',   'd_pad_up', e => p[e.player].buttons.d_pad_button_up = true)
    gamepad.on('release','d_pad_up', e => p[e.player].buttons.d_pad_button_up = false)
    
    gamepad.on('hold',   'd_pad_down', e => p[e.player].buttons.d_pad_button_down = true)
    gamepad.on('release','d_pad_down', e => p[e.player].buttons.d_pad_button_down = false)

    gamepad.on('hold',   'd_pad_left', e => p[e.player].buttons.d_pad_button_left = true)
    gamepad.on('release','d_pad_left', e => p[e.player].buttons.d_pad_button_left = false)

    gamepad.on('hold',   'd_pad_right', e => p[e.player].buttons.d_pad_button_right = true)
    gamepad.on('release','d_pad_right', e => p[e.player].buttons.d_pad_button_right = false)
    
}




















function findBodyAndFn(name, fn) {
    for (let body = world.GetBodyList(); body; body = body.GetNext()) {
        if (body.name === name) {
            fn(body)
        }
    }  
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

function vectorToBox2dAngle(vec) {
    return Math.atan2(vec.y, vec.x)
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
        x: (pos.x * PHYSICS_SCALE), //  + 0camera.x,
        y: (pos.y * -PHYSICS_SCALE) // + (camera.y * -1)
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
