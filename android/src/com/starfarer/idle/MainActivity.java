package com.starfarer.idle;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import org.json.JSONObject;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.view.WindowManager;

/** Full-screen host for the offline game in assets/index.html. */
public class MainActivity extends Activity {
    static volatile boolean foreground = false;
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF090B0E);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        // The page is local only: never navigate the WebView (and its bridge) anywhere else
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.startsWith("file:///android_asset/");
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.gameSave && gameSave()", null);
        foreground = false;
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        web.onResume();
        try { ((android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll(); } catch (Exception e) { }
        web.evaluateJavascript("window.gameSyncNotifs && gameSyncNotifs()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.gameBack ? gameBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) moveTaskToBack(true);
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        final String r = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED ? "granted" : "denied";
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript("window.nativeNotifResult && nativeNotifResult('" + r + "')", null);
            }
        });
    }

    private static final int REQ_SAVE = 21, REQ_OPEN = 22;

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        for (int n; (n = in.read(chunk)) > 0; ) {
            buf.write(chunk, 0, n);
            if (buf.size() > 4 * 1024 * 1024) throw new IOException("file too large");
        }
        return buf.toByteArray();
    }

    /** The data waits in the cache so it survives Android closing the game while the picker is open. */
    private File pendingSave() {
        return new File(getCacheDir(), "pending-save.json");
    }

    @Override
    protected void onActivityResult(int req, int result, Intent data) {
        super.onActivityResult(req, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (req == REQ_SAVE) {
            boolean ok = false;
            try (InputStream in = new FileInputStream(pendingSave());
                 OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                out.write(readAll(in));
                ok = true;
            } catch (Exception e) { }
            web.evaluateJavascript("window.nativeFileSaved && nativeFileSaved(" + ok + ")", null);
        } else if (req == REQ_OPEN) {
            String text = "";
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                text = new String(readAll(in), "UTF-8");
            } catch (Exception e) { }
            web.evaluateJavascript("window.nativeFileLoaded && nativeFileLoaded(" + JSONObject.quote(text) + ")", null);
        }
    }

    private static boolean google(String url) {
        Uri u = Uri.parse(url);
        String h = u.getHost();
        return "https".equals(u.getScheme()) && h != null
                && (h.equals("google.com") || h.endsWith(".google.com") || h.endsWith(".googleapis.com"));
    }

    /** What the game needs from Android for cloud save. Restricted to Google hosts. */
    private class Bridge {
        @JavascriptInterface
        public void http(final int id, final String method, final String url, final String headers, final String body) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    int status = 0;
                    String out = "";
                    try {
                        if (!google(url)) throw new SecurityException("blocked host");
                        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(20000);
                        c.setInstanceFollowRedirects(false);
                        c.setRequestMethod(method);
                        JSONObject h = new JSONObject(headers);
                        for (Iterator<String> i = h.keys(); i.hasNext(); ) {
                            String k = i.next();
                            c.setRequestProperty(k, h.getString(k));
                        }
                        if (!body.isEmpty()) {
                            c.setDoOutput(true);
                            try (OutputStream o = c.getOutputStream()) {
                                o.write(body.getBytes("UTF-8"));
                            }
                        }
                        status = c.getResponseCode();
                        InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
                        if (in != null) {
                            ByteArrayOutputStream buf = new ByteArrayOutputStream();
                            byte[] chunk = new byte[8192];
                            for (int n; (n = in.read(chunk)) > 0; ) buf.write(chunk, 0, n);
                            in.close();
                            out = buf.toString("UTF-8");
                        }
                    } catch (Exception e) {
                        status = 0;
                    }
                    final String js = "window.nativeHttp(" + id + "," + status + "," + JSONObject.quote(out) + ")";
                    web.post(new Runnable() {
                        @Override
                        public void run() {
                            web.evaluateJavascript(js, null);
                        }
                    });
                }
            }).start();
        }

        /** "granted", "denied" or "default" (not asked yet). Before Android 13 no permission is needed. */
        @JavascriptInterface
        public String notifState() {
            if (Build.VERSION.SDK_INT < 33) return "granted";
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED) return "granted";
            return getSharedPreferences("lagrange", MODE_PRIVATE).getBoolean("asked", false) ? "denied" : "default";
        }

        @JavascriptInterface
        public void askNotify() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT < 33) { web.evaluateJavascript("window.nativeNotifResult && nativeNotifResult('granted')", null); return; }
                    getSharedPreferences("lagrange", MODE_PRIVATE).edit().putBoolean("asked", true).apply();
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
                }
            });
        }

        /** Android alarm that shows a notification at atMs (epoch milliseconds), even when the app is closed. */
        @JavascriptInterface
        public void schedule(String key, String title, String text, double atMs) {
            AlarmReceiver.schedule(MainActivity.this, key, title, text, (long) atMs);
        }

        @JavascriptInterface
        public void cancel(String key) {
            AlarmReceiver.cancel(MainActivity.this, key);
        }

        @JavascriptInterface
        public void open(String url) {
            if (google(url)) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        }

        @JavascriptInterface
        public void saveFile(final String name, final String data) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try (OutputStream o = new FileOutputStream(pendingSave())) {
                        o.write(data.getBytes("UTF-8"));
                        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("application/json");
                        i.putExtra(Intent.EXTRA_TITLE, name);
                        startActivityForResult(i, REQ_SAVE);
                    } catch (Exception e) {
                        web.evaluateJavascript("window.nativeFileSaved && nativeFileSaved(false)", null);
                    }
                }
            });
        }

        @JavascriptInterface
        public void openFile() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("*/*");
                        startActivityForResult(i, REQ_OPEN);
                    } catch (Exception e) {
                        web.evaluateJavascript("window.nativeFileLoaded && nativeFileLoaded('')", null);
                    }
                }
            });
        }

        /** Keeps the display from sleeping while the game is on screen (Settings switch). */
        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("code", text));
        }
    }
}
