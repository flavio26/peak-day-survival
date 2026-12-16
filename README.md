# Peak Day Survival

Juego 3D de mundo abierto y humor para Android: el turno de noche en **MegaBox**, un megaalmacén ficticio.
Roba carretillas, salta a las cintas, pega a robots y guardias con la pistola de cinta y para los pies a Don Plazos.

- `web/`: el juego (three.js, sin red). Pruébalo en el PC con `Jugar.bat` (http://localhost:8798).
- `app/`: contenedor Android (WebView offline + actualizador desde GitHub Releases).
- `scripts/build.py`: compila y firma el APK (JDK 17 + Build Tools 35, sin Gradle).
- `tests/game_test.py`: prueba automática con Playwright; `tests/updater_logic.py`: prueba del actualizador.

Todo es ficticio (marca, almacén y personajes). Armas de juguete, sin violencia realista.
