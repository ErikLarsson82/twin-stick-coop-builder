
const Box2D = require('./Box2D-module')
const { SCREEN_WIDTH, SCREEN_HEIGHT } = require('./magic_numbers')
const mapLoader = require('./util/mapLoader')
const initGamepad = require('./gamepads/gamepad_interface')
const { assertNotNull } = require('./util/helpers')
const _map_empty = require('../json/map_empty.json')
const _spaceship = require('../json/spaceship.json')
const gameobject_player_spaceship = require('./gameobjects/player_spaceship')
const gameobject_star_handler = require('./gameobjects/star_handler')

const spaceship_sprite = new Image()
spaceship_sprite.src = "images/gameboy_example_ship_8x.png"
const star_sprite = new Image()
star_sprite.src = "images/star.png"
const puff_of_smoke_sprite = new Image()
puff_of_smoke_sprite.src = "images/puff_of_smoke.png"

/**
 * @type {SpriteSheetMap}
 */
const spritesheets = {
    player_ship: spaceship_sprite,
    star: star_sprite,
    puff_of_smoke: puff_of_smoke_sprite,
}

const json = {
    map: _map_empty,
    spaceship: _spaceship,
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

/**
 * @type {GameState}
 */
const gamestate = {
    axis_left: null,
    axis_right: null,
    angle: 0,
    stars: []
}

/**
 * @type {GameObject[]}
 */
const gameobjects = [    
    gameobject_star_handler,
    gameobject_player_spaceship,
]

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
        
    // world.SetDebugDraw(debugDraw)
    mapLoader(world, json.map)
    
    gameobjects.forEach(({init}) => init(gamestate, assertNotNull(world), json))
    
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
        
    context.fillStyle = "#0f380f"
    context.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

    context.save()
    context.scale(1, -1)
    world.DrawDebugData()
    context.restore()
}