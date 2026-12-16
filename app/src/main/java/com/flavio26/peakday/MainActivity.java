package com.flavio26.peakday;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Juego Peak Day Survival: contenedor WebView offline (el juego nunca usa la red, sin puente JS nativo).
 *  La única conexión es la del actualizador nativo (Updater), que consulta GitHub Releases. */
public final class MainActivity extends Activity {
    private WebView web;
    private Updater updater;
    private static final String HOST = "peakday.local";

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(27, 27, 47));
        setContentView(web);
        immersive();
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) || path == null || path.contains("..")) return denied();
                if (path.equals("/")) path = "/index.html";
                String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" :
                        path.endsWith(".js") ? "text/javascript" : path.endsWith(".png") ? "image/png" :
                        path.endsWith(".json") ? "application/json" : "application/octet-stream";
                try {
                    Map<String, String> h = new HashMap<>();
                    h.put("Cache-Control", "no-cache");
                    h.put("X-Content-Type-Options", "nosniff");
                    return new WebResourceResponse(mime, "UTF-8", 200, "OK", h, getAssets().open(path.substring(1)));
                } catch (IOException e) { return denied(); }
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
        updater = new Updater(this);
        updater.greetIfUpdated();
        if (!updater.handle(getIntent())) updater.check(false);
    }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); if (updater != null) updater.handle(intent); }
    @SuppressWarnings("deprecation")
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) { super.onWindowFocusChanged(hasFocus); if (hasFocus) immersive(); }
    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }
    @Override protected void onPause() {
        if (web != null) { web.evaluateJavascript("window.dispatchEvent(new Event('peakday-pause'))", null); web.onPause(); }
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); immersive(); if (web != null) web.onResume(); if (updater != null) updater.onResume(); }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.dispatchEvent(new Event('peakday-back', {cancelable:true}))", new ValueCallback<String>() {
            @Override public void onReceiveValue(String result) { if (!"false".equals(result)) moveTaskToBack(true); }
        });
    }
    // al salir del juego se instala la actualización preparada; se espera unos segundos para que el guardado
    // llegue a disco y para no instalar por un vistazo rápido a "Recientes"
    private final android.os.Handler later = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable commitLater = new Runnable() { @Override public void run() { if (updater != null) updater.commitStaged(); } };
    @Override protected void onStart() { super.onStart(); later.removeCallbacks(commitLater); }
    @Override protected void onStop() { later.postDelayed(commitLater, 6000); super.onStop(); }
    @Override protected void onDestroy() { if (web != null) { web.stopLoading(); web.destroy(); } super.onDestroy(); }
}
