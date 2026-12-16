package com.flavio26.peakday;

/** Pruebas de UpdateLogic con el JDK normal (sin Android). Ejecuta: python tests/updater_logic.py */
public final class UpdateLogicTest {
    static int fails = 0;
    static void ok(boolean c, String m) { System.out.println((c ? "ok   " : "FALLO ") + m); if (!c) fails++; }
    public static void main(String[] a) {
        ok(UpdateLogic.isNewer("v1.1.0", "1.0.0"), "1.1.0 > 1.0.0");
        ok(UpdateLogic.isNewer("v1.10.0", "1.9.9"), "1.10.0 > 1.9.9 (numérico, no texto)");
        ok(UpdateLogic.isNewer("v2.0.0", "1.99.99"), "2.0.0 > 1.99.99");
        ok(!UpdateLogic.isNewer("v1.1.0", "1.1.0"), "misma versión no actualiza");
        ok(!UpdateLogic.isNewer("v1.0.9", "1.1.0"), "versión vieja no actualiza");
        ok(!UpdateLogic.isNewer("basura", "1.1.0"), "tag inválido no actualiza");
        ok(UpdateLogic.isNewer("v1.2", "1.1.5"), "1.2 > 1.1.5");
        ok(UpdateLogic.trustedUrl("https://github.com/flavio26/peak-day-survival/releases/download/v1.2.0/PeakDay-1.2.0.apk"), "URL propia aceptada");
        ok(!UpdateLogic.trustedUrl("http://github.com/flavio26/peak-day-survival/releases/download/v1.2.0/PeakDay-1.2.0.apk"), "HTTP rechazado");
        ok(!UpdateLogic.trustedUrl("https://github.com/otro/gatris/releases/download/v1/x.apk"), "otro repo rechazado");
        ok(!UpdateLogic.trustedUrl("https://github.com/flavio26/peak-day-survival/releases/download/../../evil.apk"), "ruta con .. rechazada");
        String sums = "2B672DF0A8E6B2D5B840B223059114CCB8B0A55BBBD1B045183BACFDDAB476E8  PeakDay-1.0.0.apk\nabc  otro.txt\n";
        ok("2b672df0a8e6b2d5b840b223059114ccb8b0a55bbbd1b045183bacfddab476e8".equals(UpdateLogic.expectedSha(sums, "PeakDay-1.0.0.apk")), "lee la huella del APK");
        ok(UpdateLogic.expectedSha(sums, "PeakDay-9.apk") == null, "sin huella -> null");
        ok(UpdateLogic.hex(new byte[] {0, 15, (byte) 255}).equals("000fff"), "hex");
        ok(UpdateLogic.notes(new String(new char[900]).replace('\0', 'x')).length() == 448, "notas recortadas");
        ok(UpdateLogic.silentOk(31, true, false), "Android 12 con permiso: silenciosa");
        ok(!UpdateLogic.silentOk(30, true, false), "Android 11: con diálogo");
        ok(!UpdateLogic.silentOk(34, false, false), "sin permiso: con diálogo");
        ok(!UpdateLogic.silentOk(34, true, true), "si falló antes: con diálogo");
        ok(UpdateLogic.stagedUsable("1.2.2", "v1.2.2", "1.2.1"), "descarga preparada válida");
        ok(!UpdateLogic.stagedUsable("1.2.2", "v1.2.3", "1.2.1"), "hay otra más nueva: descargar de nuevo");
        ok(!UpdateLogic.stagedUsable("1.2.2", "v1.2.2", "1.2.2"), "ya instalada: descartar");
        ok(!UpdateLogic.stagedUsable(null, "v1.2.2", "1.2.1"), "sin descarga");
        if (fails > 0) { System.out.println(fails + " fallos"); System.exit(1); }
        System.out.println("OK");
    }
}
