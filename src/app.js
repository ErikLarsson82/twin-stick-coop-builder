
const Box2D = require('./Box2D-module')
const mapLoader = require('./util/mapLoader')
const initGamepad = require('./gamepads/gamepad_interface')
const { assertNotNull } = require('./util/helpers')
const _map_vertical_slice = require('../json/map_vertical_slice.json')
const _spaceship = require('../json/spaceship.json')
const gameobject_player_spaceship = require('./gameobjects/player_spaceship')

const spaceship_sprite = new Image()
spaceship_sprite.src = "images/spaceship.png"

const json = {
    map: _map_vertical_slice,
    spaceship: _spaceship,    
}

/**
 * @type {SpriteSheetMap}
 */
const spritesheets = {
    player_ship: spaceship_sprite
}

/** @type {HTMLCanvasElement | null} */
var canvas
/** @type {CanvasRenderingContext2D | null} */
var context

/** @type {erlWorldWrapper | null} */
var world = null

// @ts-ignore
var debugDraw, contactListener

// @ts-ignore
const b2Vec2 = Box2D.Common.Math.b2Vec2

const FPS = 60
const delta = 1.0/FPS

const PHYSICS_SCALE = 45

const SCREEN_WIDTH = 1920
const SCREEN_HEIGHT = 1080

/**
 * @type {GameState}
 */
const gamestate = {
    axis_left: null,
    axis_right: null,
}

const gameobjects = [gameobject_player_spaceship]

window.addEventListener('load', init)

function init() {
    
    initGamepad(gamestate)
    
    // @ts-ignore
    canvas = document.getElementById('canvas')
    context = assertNotNull(canvas).getContext('2d')

    // @ts-ignore
    debugDraw = new Box2D.Dynamics.b2DebugDraw()
    debugDraw.SetSprite(context)
    debugDraw.SetDrawScale(PHYSICS_SCALE)
    debugDraw.SetFillAlpha(0.3)
    debugDraw.SetLineThickness(1.0)
    // @ts-ignore
    debugDraw.SetFlags(Box2D.Dynamics.b2DebugDraw.e_shapeBit | Box2D.Dynamics.b2DebugDraw.e_jointBit)

    // @ts-ignore
    contactListener = new Box2D.Dynamics.b2ContactListener()

    // @ts-ignore
    world = new Box2D.Dynamics.b2World(new b2Vec2(0, 0), true)
    if (!world) throw new Error('Unable to create Box2D world')
        
    world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)
    
    gameobjects.forEach(({init}) => init(assertNotNull(world), json))
    
    world.SetContactListener(contactListener)

    setInterval(gameTick, (1 / FPS) * 1000)
}


function gameTick() {
    if (!world) throw new Error('Unable to create Box2D world')
    
    world.Step(delta, 4, 4)

    gameobjects.forEach(({update}) => 
        update(gamestate, assertNotNull(world))
    )

    drawWorld()

    gameobjects.forEach(({draw}) => 
        draw(gamestate, assertNotNull(world), assertNotNull(context), spritesheets)
    )
}

function drawWorld() {
    if (!context) throw new Error('Unable to find context for render')
    if (!world) throw new Error('Unable to create Box2D world')
        
    context.fillStyle = "lightgray"
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    context.save()
    context.scale(1, -1)
    world.DrawDebugData()
    context.restore()
}