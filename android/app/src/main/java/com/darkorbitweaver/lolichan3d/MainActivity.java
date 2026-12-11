package com.darkorbitweaver.lolichan3d;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import androidx.webkit.*;
import java.io.ByteArrayInputStream;
import java.util.Collections;

/** Offline, single-origin shell. The editor itself is shared with the website. */
public final class MainActivity extends Activity {
    static final String SUPPORT_URL = "https://ko-fi.com/darkorbitweaver";
    static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String ENTRY = ORIGIN + "/assets/index.html";
    private static final int PICK_FILE = 31;
    static final int SAVE_FILE = 32;
    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private ExportBridge exports;
    private ProjectStore projects;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(29,35,46));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(root);
        exports = new ExportBridge(this);
        projects = new ProjectStore(this);
        createWebView();
    }

    private void createWebView() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(29,35,46));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // SAF input selection only
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response = loader.shouldInterceptRequest(request.getUrl());
                if (response != null) return response;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(ORIGIN + "/assets/");
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                cancelChooser();
                exports.cancel();
                projects.cancel();
                root.removeView(view);
                view.destroy();
                createWebView();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                cancelChooser();
                chooser = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try { startActivityForResult(intent, PICK_FILE); }
                catch (RuntimeException e) { cancelChooser(); }
                return true;
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "AndroidFiles", Collections.singleton(ORIGIN),
                (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && ORIGIN.equals(origin.toString())) exports.receive(message.getData(), reply);
                });
            // Explicit support action only; no arbitrary URL or in-app network capability.
            WebViewCompat.addWebMessageListener(web, "AndroidSupport", Collections.singleton(ORIGIN),
                (view, message, origin, mainFrame, reply) -> {
                    if (!mainFrame || !ORIGIN.equals(origin.toString()) || !"open".equals(message.getData())) return;
                    try {
                        Intent external = new Intent(Intent.ACTION_VIEW, Uri.parse(SUPPORT_URL));
                        external.addCategory(Intent.CATEGORY_BROWSABLE);
                        startActivity(external);
                        reply.postMessage("ok");
                    } catch (RuntimeException e) {
                        reply.postMessage("unavailable");
                    }
                });
            WebViewCompat.addWebMessageListener(web, "AndroidProjects", Collections.singleton(ORIGIN),
                (view, message, origin, mainFrame, reply) -> {
                    if (mainFrame && ORIGIN.equals(origin.toString())) projects.receive(message.getData(), reply);
                });
        }
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        web.loadUrl(ENTRY);
    }

    private void cancelChooser() {
        if (chooser != null) { chooser.onReceiveValue(null); chooser = null; }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request == PICK_FILE) {
            if (chooser != null) {
                Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
                chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
                chooser = null;
            }
        } else if (request == SAVE_FILE) {
            exports.complete(result == RESULT_OK && data != null ? data.getData() : null);
        }
    }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("typeof window.LolichanBack === 'function' && window.LolichanBack()", result -> {
            if (!"true".equals(result)) finish();
        });
    }
    @Override protected void onDestroy() {
        cancelChooser();
        if (exports != null) exports.cancel();
        if (projects != null) projects.close();
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
