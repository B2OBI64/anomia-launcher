package fr.kannibal.admin;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/**
 * Kannibal Admin : une WebView qui affiche l'interface embarquée (assets/www).
 * - Tous les appels serveur passent par ce code natif : l'interface web ne connaît aucune adresse
 *   de serveur, et l'appli n'en affiche ni n'en journalise jamais.
 * - Connexion : Discord OAuth2 (même application et même redirection que le launcher PC).
 *   Le jeton est gardé dans les préférences privées de l'appli et vérifié côté serveur (rôle admin).
 */
public class MainActivity extends Activity {
    private static final String ASSET_BASE = "file:///android_asset/www/";
    private static final String START_URL = ASSET_BASE + "index.html";
    private static final int REQ_FILE = 7;
    private static final Pattern ROUTE_OK = Pattern.compile("^[A-Za-z0-9_/]+(\\?[A-Za-z0-9_=&%.|~!*'()+:-]*)?$");

    private WebView web;
    private SharedPreferences prefs;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);
    private ValueCallback<Uri[]> fileCb;
    private volatile boolean local = false; // true uniquement quand la page affichée est celle de l'appli
    private String redirect;

    private static class Resp {
        final int code;
        final String text;
        Resp(int code, String text) { this.code = code; this.text = text; }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("kadmin", MODE_PRIVATE);
        redirect = "http://localhost:" + getString(R.string.discord_port) + "/oauth-callback.html";

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#07070F"));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);          // nécessaire pour file:///android_asset
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setSupportZoom(false);
        s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new Bridge(), "Android");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return blockOrHandle(request.getUrl().toString());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null && url.startsWith(redirect)) {
                    view.stopLoading();
                    handleCallback(url);
                    return;
                }
                local = url != null && url.startsWith(ASSET_BASE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // Page Discord injoignable (pas de réseau) : on revient à l'écran de connexion de l'appli
                if (request.isForMainFrame() && !request.getUrl().toString().startsWith("file:")) {
                    view.post(() -> view.loadUrl(START_URL));
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = callback;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
                return true;
            }
        });

        web.loadUrl(START_URL);
    }

    /** true = navigation bloquée ou prise en charge ici ; false = la WebView peut charger l'adresse. */
    private boolean blockOrHandle(String url) {
        if (url.startsWith(redirect)) {
            handleCallback(url);
            return true;
        }
        if (url.startsWith(ASSET_BASE)) {
            local = true;
            return false;
        }
        try {
            Uri u = Uri.parse(url);
            String h = u.getHost();
            if ("https".equals(u.getScheme()) && h != null
                    && (h.equals("discord.com") || h.endsWith(".discord.com")
                    || h.equals("discordapp.com") || h.endsWith(".discordapp.com"))) {
                local = false; // sur une page Discord : le pont est coupé
                return false;
            }
        } catch (Exception ignored) { /* adresse invalide : bloquée */ }
        return true;
    }

    /** Lit le jeton dans le fragment de la redirection Discord puis revient sur l'appli. */
    private void handleCallback(String url) {
        String token = null;
        long expires = 604800;
        String frag = Uri.parse(url).getEncodedFragment();
        if (frag != null) {
            for (String kv : frag.split("&")) {
                int i = kv.indexOf('=');
                if (i < 0) continue;
                String k = kv.substring(0, i);
                String v = Uri.decode(kv.substring(i + 1));
                if (k.equals("access_token")) token = v;
                else if (k.equals("expires_in")) {
                    try { expires = Long.parseLong(v); } catch (NumberFormatException ignored) { /* garde la valeur par défaut */ }
                }
            }
        }
        if (token != null && token.length() > 5 && token.length() < 200) {
            prefs.edit().putString("tok", token).putLong("exp", System.currentTimeMillis() + expires * 1000L).apply();
        }
        web.post(() -> web.loadUrl(START_URL));
    }

    private String storedToken() {
        String t = prefs.getString("tok", "");
        long e = prefs.getLong("exp", 0);
        if (t == null || t.isEmpty() || System.currentTimeMillis() > e) return "";
        return t;
    }

    private Resp http(String method, String urlStr, String body, String hKey, String hVal, int readMs) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            c.setConnectTimeout(6000);
            c.setReadTimeout(readMs);
            c.setRequestMethod(method);
            c.setRequestProperty("User-Agent", "KannibalAdmin/1.0");
            c.setRequestProperty("Accept", "application/json");
            if (hKey != null) c.setRequestProperty(hKey, hVal);
            if (body != null) {
                byte[] b = body.getBytes(StandardCharsets.UTF_8);
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setFixedLengthStreamingMode(b.length);
                try (OutputStream o = c.getOutputStream()) { o.write(b); }
            }
            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            return new Resp(code, in == null ? "" : readAll(in));
        } finally {
            c.disconnect();
        }
    }

    private static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n, total = 0;
        while ((n = in.read(buf)) > 0) {
            total += n;
            if (total > 3 * 1024 * 1024) break; // garde-fou
            out.write(buf, 0, n);
        }
        in.close();
        return out.toString("UTF-8");
    }

    private void deliver(int id, int status, String text) {
        final String js = "window.__nativeCb(" + id + "," + status + "," + JSONObject.quote(text) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private String jsonOrNull(String url) {
        try {
            Resp r = http("GET", url, null, null, null, 6000);
            if (r.code == 200) { new JSONObject(r.text); return r.text; }
        } catch (Exception ignored) { /* serveur éteint ou réponse invalide */ }
        return "null";
    }

    /** Fonctions appelables depuis l'interface (uniquement quand la page affichée est celle de l'appli). */
    private class Bridge {
        @JavascriptInterface
        public String getToken() {
            return local ? storedToken() : "";
        }

        @JavascriptInterface
        public void login() {
            if (!local) return;
            final String url = "https://discord.com/api/oauth2/authorize?client_id=" + getString(R.string.discord_client_id)
                    + "&redirect_uri=" + Uri.encode(redirect) + "&response_type=token&scope=identify";
            runOnUiThread(() -> web.loadUrl(url));
        }

        @JavascriptInterface
        public void logout() {
            if (!local) return;
            prefs.edit().remove("tok").remove("exp").apply();
            runOnUiThread(() -> CookieManager.getInstance().removeAllCookies(null));
        }

        @JavascriptInterface
        public void api(final int id, final String route, final String body) {
            if (!local) return;
            final String token = storedToken();
            pool.execute(() -> {
                try {
                    if ("@status".equals(route)) {
                        String dyn = jsonOrNull(getString(R.string.dynamic_url));
                        String ping = jsonOrNull(getString(R.string.ping_url));
                        deliver(id, 200, "{\"dyn\":" + dyn + ",\"ping\":" + ping + "}");
                        return;
                    }
                    if ("@me".equals(route)) {
                        Resp r = http("GET", "https://discord.com/api/v10/users/@me", null, "Authorization", "Bearer " + token, 8000);
                        deliver(id, r.code, r.text);
                        return;
                    }
                    if (route == null || route.length() > 900 || route.contains("..") || !ROUTE_OK.matcher(route).matches()) {
                        deliver(id, 400, "{\"error\":\"bad_route\"}");
                        return;
                    }
                    boolean post = body != null && !body.isEmpty();
                    Resp r = http(post ? "POST" : "GET", getString(R.string.staff_url) + route,
                            post ? body : null, "x-discord-token", token, post ? 20000 : 8000);
                    deliver(id, r.code, r.text);
                } catch (Exception e) {
                    deliver(id, 0, "{\"error\":\"unreachable\"}");
                }
            });
        }

        @JavascriptInterface
        public String readAsset(String path) {
            if (!local || path == null || !path.startsWith("www/data/") || path.contains("..")) return "null";
            try {
                return readAll(getAssets().open(path));
            } catch (IOException e) {
                return "null";
            }
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            if (!local || url == null || !url.startsWith("https://")) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) { /* aucun navigateur */ }
            });
        }

        /** Ouvre la carte BlueMap dans le navigateur : l'adresse reste dans les ressources natives et n'est jamais transmise à la page. */
        @JavascriptInterface
        public void openMap() {
            if (!local) return;
            final String url = getString(R.string.map_url);
            if (url == null || !url.startsWith("https://")) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) { /* aucun navigateur */ }
            });
        }

        @JavascriptInterface
        public String appVersion() {
            try {
                PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
                return p.versionName == null ? "" : p.versionName;
            } catch (Exception e) {
                return "";
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCb != null) {
                fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCb = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (!local) {
            web.loadUrl(START_URL);
            return;
        }
        web.evaluateJavascript("window.__back&&window.__back()", v -> {
            if (!"true".equals(v)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        pool.shutdownNow();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
