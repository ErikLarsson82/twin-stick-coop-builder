const Gamepad = require('./gamepad')
const Box2D = require('./Box2D-module')
const mapLoader = require('./mapLoader')
const map = require('../json/map.json')
const player = require('../json/player.json')
const placer = require('../json/placer.json')
const remover = require('../json/remover.json')
const pillar = require('../json/pillar.json')

var canvas, context, world, debugDraw, gamepad, contactListener, prevButtons, pIdx

const b2Vec2 = Box2D.Common.Math.b2Vec2

const FPS = 60
const delta = 1.0/FPS

const WIDTH = 1920
const HEIGHT = 1080

window.addEventListener('load', init)

const mousePointers = new Array(4).fill().map((_, idx) => ({ x: 100 + (idx*40), y: 30 }))
let axis_left = null

function init() {

    initGamepad()

    canvas = document.getElementById('canvas')
    context = canvas.getContext('2d')

    debugDraw = new Box2D.Dynamics.b2DebugDraw()
    debugDraw.SetSprite(context)
    debugDraw.SetDrawScale(45.0)
    debugDraw.SetFillAlpha(0.3)
    debugDraw.SetLineThickness(1.0)
    debugDraw.SetFlags(Box2D.Dynamics.b2DebugDraw.e_shapeBit | Box2D.Dynamics.b2DebugDraw.e_jointBit)

    contactListener = new Box2D.Dynamics.b2ContactListener()

    world = new Box2D.Dynamics.b2World(new b2Vec2(0, -4), true)

    world.SetDebugDraw(debugDraw)
    mapLoader(world, map)

    mapLoader(world, player, {x: 6.5, y: -11})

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

function box2dToScreenPosition(pos) {
    return {
        x: pos.x * 45,
        y: pos.y * -45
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

function aim(arr) {
    if (!arr)
        return { x: 0, y: 0 }

    return {
        x: buttons.axis_right[0] * 2,
        y: buttons.axis_right[1] * -2
    }
}

function updatePlayer() {

    const playerBody = findName("player1", world)
    if (!playerBody) return

    // pressed
    if (!prevButtons.shoulder_top_left && buttons.shoulder_top_left) {
        var b = mapLoader(world, pillar, sum(playerBody.GetPosition(), aim(buttons.axis_right)))[0]
        b.name = "pillar_" + pIdx
        for (var ff = b.m_fixtureList; ff; ff = ff.m_next){
            ff.m_filter.categoryBits = 0
            ff.m_filter.maskBits = 65535
        }
    }
    
    //released
    if (prevButtons.shoulder_top_left && !buttons.shoulder_top_left) {
        var b = findName("pillar_" + pIdx, world)
        for (var ff = b.m_fixtureList; ff; ff = ff.m_next){
            ff.m_filter.categoryBits = 1
            ff.m_filter.maskBits = 65535
        }

        pIdx++
    }

    if (buttons.shoulder_top_left) {
        console.log()
        var a = aim(buttons.axis_right)
        var b = findName("pillar_" + pIdx, world)
        var pos = sum(playerBody.GetPosition(), a)
        b.SetPosition(pos)
        if (a.x !== 0 && a.y !== 0) {
            var an = getAngle(rotate(Math.PI/2, a))
            b.SetAngle(an)
        }
    }

    if (!prevButtons.button_1 && buttons.button_1) {
        playerBody.ApplyImpulse(new b2Vec2(0, 10), playerBody.GetPosition())
    }

    if (buttons.axis_left_x !== null) {
        playerBody.ApplyImpulse(new b2Vec2(buttons.axis_left_x / 10, 0), playerBody.GetPosition())
    }

    return

    if (buttons.shoulder_top_right && buttons.axis_right !== null) {
        mapLoader(world, placer, sum(playerBody.GetPosition(), aim(buttons.axis_right)))
        buttons.shoulder_top_right = false
    }
}

function drawPlayer() {
    const playerBody = findName("player1", world)
    if (buttons.axis_right !== null) {
        const dot = sum(playerBody.GetPosition(), aim(buttons.axis_right))
        const pos = box2dToScreenPosition(dot)
        context.fillStyle = "red"
        context.fillRect(pos.x, pos.y, 3, 3)
    }
}

function gameTick() {
    world.Step(delta, 4, 4)

    //updatePlayer()

    //tickBodies()

    //removeBodies()

    context.fillStyle = "lightgray"
    context.fillRect(0, 0, WIDTH, HEIGHT)

    context.save()
    context.scale(1, -1)
    world.DrawDebugData()
    context.restore()

    //drawPlayer()

    //prevButtons = Object.assign({}, buttons)
    
    const p1 = mousePointers[0]
    if (axis_left) {
        p1.x += axis_left[0] * 20
        p1.y += axis_left[1] * 20
    }
    render()
}

function render() {
    mousePointers.forEach(({x, y, color}) => {
        context.fillStyle = 'red'
        context.fillRect(x, y, 20, 20)
    })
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
        
        //console.log(contact.m_fixtureA.GetBody(), contact.m_fixtureB.GetBody())

        if (compare("remover","placer", contact)) {
            var target = name(contact.m_fixtureA) === "placer" ? contact.m_fixtureA : contact.m_fixtureB;
            target.GetBody().remove = true
        }

        /*
        if (genericCollisions.begin(game, contact))
            return
        
        const contactGameObject1 = contact.m_fixtureA.GetBody().gameObject
        const contactGameObject2 = contact.m_fixtureB.GetBody().gameObject

        if (!contactGameObject1 || !contactGameObject2) return

        customCollisions.forEach(element => {
            const condition1 = element.obj1 === contactGameObject1.name && (element.obj2 === contactGameObject2.name || element.obj2 === null)
            const condition2 = element.obj1 === contactGameObject2.name && (element.obj2 === contactGameObject1.name || element.obj2 === null)
            if (condition1 || condition2) {
                if (element.callback) element.callback()
            }
        })
        */
    }

    contactListener.EndContact = contact => {
        
        /*
        // generic "Type" collisions
        if (genericCollisions.end(game, contact))
            return
        
        // Registered collisions
        const contactGameObject1 = contact.m_fixtureA.GetBody().gameObject
        const contactGameObject2 = contact.m_fixtureB.GetBody().gameObject

        if (!contactGameObject1 || !contactGameObject2) return

        customCollisions.forEach(element => {
            const condition1 = element.obj1 === contactGameObject1.name && (element.obj2 === contactGameObject2.name || element.obj2 === null);
            const condition2 = element.obj1 === contactGameObject2.name && (element.obj2 === contactGameObject1.name || element.obj2 === null);
            if ((condition1 || condition2)) {
                if (element.endCallback) element.endCallback()
            }
        })
        */
    }
}

function initGamepad() {
    gamepad = new Gamepad()

    gamepad.on('connect', e => console.log(`controller ${e.index} connected!`))

    /*
    gamepad.on('hold',    'shoulder_top_left ', () => buttons.shoulder_top_left = true)
    gamepad.on('release', 'shoulder_top_left ', () => buttons.shoulder_top_left = false)

    gamepad.on('hold',    'shoulder_top_right ', () => buttons.shoulder_top_right = true)
    gamepad.on('release', 'shoulder_top_right ', () => buttons.shoulder_top_right = false)

    gamepad.on('hold',    'button_1', () => buttons.button_1 = true)
    gamepad.on('release', 'button_1', () => buttons.button_1 = false)
    */
    
    gamepad.on('hold',    'stick_axis_left', e => axis_left = e.value)
    gamepad.on('release', 'stick_axis_left', () => axis_left = null)

    //gamepad.on('hold',    'stick_axis_right', e => buttons.axis_right = e.value)
    //gamepad.on('release', 'stick_axis_right', () => buttons.axis_right = null)

    /*
    gamepad.on('hold', 'd_pad_left', () => buttons.left = true)
    gamepad.on('release', 'd_pad_left', () => buttons.left = false)

    gamepad.on('hold', 'd_pad_right', () => buttons.right = true)
    gamepad.on('release', 'd_pad_right', () => buttons.right = false)

    gamepad.on('hold', 'd_pad_left', () => buttons.left = true)
    gamepad.on('release', 'd_pad_left', () => buttons.left = false)
    */
    //gamepad.on('hold', 'stick_axis_right', e => buttons.axis_left = e.value[0])
    //gamepad.on('release', 'd_pad_right', () => buttons.right = false)

}
