"""Prueba automática de Peak Day Survival (Chrome headless + Playwright). Uso: python tests/game_test.py"""
from pathlib import Path
import threading, http.server, functools, math, sys
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Q.extensions_map['.js'] = 'application/javascript'
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'web')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
OUT = ROOT / 'build/test-results'; OUT.mkdir(parents=True, exist_ok=True)
errors, fails = [], []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 860, 'height': 412}, has_touch=True)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append('console: ' + m.text))
    pg.on('response', lambda r: r.status >= 400 and errors.append(f'{r.status} {r.url}'))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); pg.wait_for_function('!!window.__peakday', timeout=60000)
    J = pg.evaluate; S = lambda: J('window.__peakday.state'); W = pg.wait_for_timeout
    def until(expr, ms=15000): 
        try: pg.wait_for_function(expr, timeout=ms); return True
        except Exception: return False
    W(1200); pg.screenshot(path=str(OUT / '01-title.png'))
    check(S()['state'] == 'title', f"pantalla de título ({S()['cols']} colisiones)")
    pg.click('#btnPlay'); W(300); check(S()['state'] == 'dialog', 'intro con diálogo')
    J('window.__peakday.skip()'); check(S()['state'] == 'play', 'empieza la partida')
    J('window.__peakday.god(true)')
    W(1500); pg.screenshot(path=str(OUT / '02-cantina.png'))
    s0 = S(); J('window.__peakday.input(0,-1)'); W(1200); J('window.__peakday.input(0,0)'); s1 = S()
    check(math.hypot(s1['x'] - s0['x'], s1['z'] - s0['z']) > 1.5, f"andar con el joystick ({s0['x']:.1f},{s0['z']:.1f}) → ({s1['x']:.1f},{s1['z']:.1f})")
    J('window.__peakday.act("jump")'); W(150); check(S()['y'] > 0.2, f"saltar (y={S()['y']:.2f})")
    # carretilla
    J('window.__peakday.tp(4,-27.6)'); W(300); J('window.__peakday.act("car")'); s = S()
    check(s['veh'] == 'forklift', 'subir a la carretilla')
    J('window.__peakday.setCam(0, 0.3)'); J('window.__peakday.input(0,-1)'); W(1500); s = S()
    check(s['vspeed'] > 3 and s['z'] > -27, f"conducir la carretilla (velocidad {s['vspeed']:.1f}, z={s['z']:.1f})")
    pg.screenshot(path=str(OUT / '03-carretilla.png'))
    J('window.__peakday.input(0,0)'); W(800); J('window.__peakday.act("car")'); check(S()['veh'] is None, 'bajar de la carretilla')
    # pistola de cinta contra un robot (disparo real con auto-apuntado)
    J('window.__peakday.setStars(0)')
    rb = J('window.__peakday.ents().filter(e=>e.type==="robot").sort((a,b)=>Math.hypot(a.x-25,a.z+10)-Math.hypot(b.x-25,b.z+10))[0]')
    J(f"window.__peakday.tp({rb['x']}, {rb['z'] - 4})"); J('window.__peakday.setCam(0, 0.3)')
    a0 = S()['ammo']; J('window.__peakday.act("shoot")')
    check(until('window.__peakday.state.stuck > 0', 6000), 'la cinta deja pegado al robot')
    check(S()['ammo'] == a0 - 1, 'gasta cinta al disparar'); W(200); pg.screenshot(path=str(OUT / '04-cinta.png'))
    # nivel de bronca
    J('window.__peakday.setStars(3)'); check(until('window.__peakday.state.guards >= 1 && window.__peakday.state.drones >= 1', 30000), f"3★: llegan guardias y el dron ({S()['guards']} guardias, {S()['drones']} drones)")
    W(2500); pg.screenshot(path=str(OUT / '05-persecucion.png'))
    J('window.__peakday.setStars(5)'); check(until('window.__peakday.state.drones >= 2', 30000), '5★: dos drones')
    J('window.__peakday.setStars(0)'); check(until('window.__peakday.state.guards == 0 && window.__peakday.state.drones == 0', 20000), 'sin bronca se retiran')
    J('window.__peakday.setStars(2)'); J('window.__peakday.tp(66,20)'); check(until('window.__peakday.state.stars == 0', 8000), 'las taquillas quitan la bronca (chaleco nuevo)')
    # pillado
    J('window.__peakday.god(false)'); J('window.__peakday.setHp(0)'); check(S()['state'] == 'busted', '¡te han pillado!'); pg.screenshot(path=str(OUT / '06-pillado.png'))
    J('window.__peakday.retry()'); s = S(); check(s['state'] == 'play' and s['hp'] == 100 and s['stars'] == 0, 'vuelves a la cantina'); J('window.__peakday.god(true)')
    # misión 1
    J('window.__peakday.tp(40,-1.6)'); check(until('window.__peakday.state.state == "dialog"', 8000), 'M1: Paco da la misión')
    J('window.__peakday.skip()'); check(S()['mission']['cur'] == 0, 'M1: empieza el pedido imposible')
    for x, z, y in [(-42.5, -33, 0), (30, -28, 1.0), (40, 58, 0)]:
        J(f'window.__peakday.tp({x},{z},{y})'); W(500)
    s = S(); check(all(s['mission']['items'] or [False]), f"M1: recoge pato, tostadora (en la cinta) y calcetín {s['mission']['items']}")
    check(s['stars'] >= 1, 'M1: el pedido raro da bronca')
    J('window.__peakday.setStars(0)'); J('window.__peakday.tp(40,-2.5)'); check(until('window.__peakday.state.state == "dialog"', 8000), 'M1: entrega en la estación de pack')
    J('window.__peakday.skip()'); check(S()['done'] == 1, 'M1 superada')
    # misión 2
    J('window.__peakday.setStars(0)'); J('window.__peakday.tp(10,24)'); check(until('window.__peakday.state.state == "dialog"', 8000), 'M2: Lola da la misión'); J('window.__peakday.skip()')
    check(S()['mission']['cur'] == 1, 'M2: empieza el palé maldito')
    J('window.__peakday.tp(5,22.2)'); W(200); J('window.__peakday.act("car")'); check(S()['veh'] is not None, 'M2: sube a un vehículo')
    J('const v=window.__peakday.P.veh; v.p.set(-40.6,0,-20); v.yaw=-Math.PI/2;'); check(until('window.__peakday.state.cargo', 6000), 'M2: engancha el palé maldito')
    W(600); pg.screenshot(path=str(OUT / '07-pale-maldito.png')); check(S()['stars'] >= 2, f"M2: el palé despierta a seguridad ({S()['stars']}★)")
    J('const v=window.__peakday.P.veh; v.p.set(-10,0,24.6); v.yaw=0;'); check(until('window.__peakday.state.state == "dialog"', 10000), 'M2: entrega en el MUELLE 3')
    J("window.dispatchEvent(new Event('peakday-back', {cancelable:true}))"); check(S()['state'] == 'pause', 'Atrás en un diálogo pausa sin perderlo')
    pg.click('#btnResume'); W(200); check(S()['state'] == 'dialog', 'al seguir, el diálogo continúa')
    pg.mouse.click(600, 150); W(100); check(S()['state'] in ('dialog', 'play'), 'tocar la pantalla avanza el diálogo')
    J('window.__peakday.skip()'); check(S()['done'] == 2, 'M2 superada'); J('window.__peakday.act("car")')
    # misión 3
    def m3(shots):
        J('window.__peakday.setStars(0)'); J('window.__peakday.tp(24,18.4)'); check(until('window.__peakday.state.state == "dialog"', 8000), 'M3: Toñi da la misión'); J('window.__peakday.skip()')
        check(S()['mission']['left'] == 3 and S()['stars'] >= 1, 'M3: tres paneles y seguridad alerta')
        J('window.__peakday.tp(55,-22)'); J('window.__peakday.setCam(Math.PI/2,0.25)'); W(500)
        if shots: pg.screenshot(path=str(OUT / '08-panel.png'))
        for _ in range(9): J('window.__peakday.hit("panel")'); W(60)
        check(S()['state'] == 'dialog', 'M3: paneles precintados → aparece Don Plazos'); J('window.__peakday.skip()')
        check(S()['mission']['boss'] == 0 and S()['stars'] >= 4, 'M3: persecución de Don Plazos (4★)')
        J('window.__peakday.tp(-52,20)'); W(1500)
        if shots: pg.screenshot(path=str(OUT / '09-don-plazos.png'))
        for _ in range(5): J('window.__peakday.hit("plazos")'); W(60)
    m3(False)
    J('window.__peakday.god(false)'); J('window.__peakday.setHp(0)'); W(1800); s = S()
    check(s['state'] == 'busted' and s['done'] == 2 and not J('document.getElementById("dialog").classList.contains("on")'), 'pillado justo al final: no salta el diálogo encima ni cuenta la misión')
    J('window.__peakday.retry()'); J('window.__peakday.god(true)'); m3(True)
    check(until('window.__peakday.state.state == "dialog"', 8000), 'M3: Don Plazos envuelto'); J('window.__peakday.skip()')
    check(until('window.__peakday.state.state == "end"', 8000) and S()['done'] == 3, 'final: ¡turno salvado!'); pg.screenshot(path=str(OUT / '10-final.png'))
    print('fps headless ~', round(S()['fps'], 1))
    pg.click('#btnFree'); W(300); check(S()['state'] == 'play' and S()['obj']['title'] == 'Modo libre', 'modo libre')
    # guardado + continuar
    pg.reload(); pg.wait_for_function('!!window.__peakday'); check(not J('document.getElementById("btnCont").disabled'), 'continuar disponible tras recargar')
    J("localStorage.setItem('peakday.save','{roto')"); pg.reload(); check(until('!!window.__peakday', 20000), 'guardado corrupto: el juego arranca igual')
    # retrato
    pg2 = b.new_page(viewport={'width': 412, 'height': 860}, has_touch=True); pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html'); pg2.wait_for_function('!!window.__peakday'); pg2.click('#btnPlay'); pg2.evaluate('window.__peakday.skip()'); pg2.wait_for_timeout(1200); pg2.screenshot(path=str(OUT / '11-retrato.png'))
    b.close()
check(not errors, 'sin errores de consola' + ('' if not errors else ': ' + ' | '.join(errors[:5])))
print(f'\n{len(fails)} fallos'); sys.exit(1 if fails else 0)
