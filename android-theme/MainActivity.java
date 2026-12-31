package app.pendiv.android;

import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_NAME = "tressle_app_prefs";
    private static final String KEY_LAST_VERSION_CODE = "last_version_code";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        attachNativeUpdateBridge();
        handleAuthIntent(getIntent());
    }

    @Override
    public void onStart() {
        super.onStart();
        attachNativeUpdateBridge();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    @SuppressWarnings("deprecation")
    private long getInstalledVersionCode() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            return info.versionCode;
        } catch (Exception e) {
            return 1L;
        }
    }

    private String getInstalledVersionName() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return info.versionName != null ? info.versionName : "1.0";
        } catch (Exception e) {
            return "1.0";
        }
    }

    private void attachNativeUpdateBridge() {
        try {
            if (getBridge() == null || getBridge().getWebView() == null) {
                return;
            }
            final WebView webView = getBridge().getWebView();
            long currentCode = getInstalledVersionCode();
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            long prevCode = prefs.getLong(KEY_LAST_VERSION_CODE, -1L);
            if (prevCode != -1L && prevCode != currentCode) {
                // Clear only HTTP disk cache on app update so cookies, localStorage, and IndexedDB stay preserved
                webView.clearCache(false);
            }
            if (prevCode != currentCode) {
                prefs.edit().putLong(KEY_LAST_VERSION_CODE, currentCode).apply();
            }

            webView.addJavascriptInterface(new TressleNativeBridge(), "TressleNative");

            JSONObject appInfo = new JSONObject();
            appInfo.put("versionCode", currentCode);
            appInfo.put("versionName", getInstalledVersionName());
            final String js = "(function(){var a=" + appInfo.toString() +
                    ";window.__tressleAppInfo=a;" +
                    "window.dispatchEvent(new CustomEvent('tressle:app-info',{detail:a}));})();";

            webView.postDelayed(() -> webView.evaluateJavascript(js, null), 200);
            webView.postDelayed(() -> webView.evaluateJavascript(js, null), 1200);
        } catch (Exception ignored) {
            // Ignore bridge initialization edge cases
        }
    }

    private class TressleNativeBridge {
        @JavascriptInterface
        public long getVersionCode() {
            return getInstalledVersionCode();
        }

        @JavascriptInterface
        public String getVersionName() {
            return getInstalledVersionName();
        }

        @JavascriptInterface
        public boolean openExternalUrl(String rawUrl) {
            if (rawUrl == null) {
                return false;
            }
            try {
                Uri uri = Uri.parse(rawUrl.trim());
                if (!"https".equalsIgnoreCase(uri.getScheme())) {
                    return false;
                }
                String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
                boolean allowed = "tressles.vercel.app".equals(host) || "github.com".equals(host);
                if (!allowed) {
                    return false;
                }
                runOnUiThread(() -> {
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null || intent.getData() == null) {
            return;
        }
        Uri data = intent.getData();
        if (!"app.pendiv.android".equals(data.getScheme()) || !"auth".equals(data.getHost())) {
            return;
        }

        final String ticket = data.getQueryParameter("ticket");
        final String error = data.getQueryParameter("error");
        if (ticket == null && error == null) {
            return;
        }

        try {
            JSONObject detail = new JSONObject();
            if (ticket != null) detail.put("ticket", ticket);
            if (error != null) detail.put("error", error);
            final String js = "(function(){var d=" + detail.toString() +
                    ";window.__pendivPendingAppAuth=d;" +
                    "window.dispatchEvent(new CustomEvent('pendiv:app-auth-callback',{detail:d}));})();";

            if (getBridge() != null && getBridge().getWebView() != null) {
                final WebView webView = getBridge().getWebView();
                webView.postDelayed(() -> webView.evaluateJavascript(js, null), 250);
                webView.postDelayed(() -> webView.evaluateJavascript(js, null), 1100);
            }
        } catch (Exception ignored) {
            // Ignore malformed deep link payloads
        }
    }
}
