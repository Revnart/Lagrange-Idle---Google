package com.starfarer.idle;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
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

/** Full-screen host for the offline game in assets/index.html. */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF05070D);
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
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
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

        @JavascriptInterface
        public void open(String url) {
            if (google(url)) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("code", text));
        }
    }
}
