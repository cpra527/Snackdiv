package app.pendiv.android;

import android.Manifest;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.ContentInfoCompat;
import androidx.core.view.OnReceiveContentListener;
import androidx.core.view.ViewCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_NAME = "tressle_app_prefs";
    private static final String KEY_LAST_VERSION_CODE = "last_version_code";
    private static final int REQ_CODE_WEB_PERMISSION = 4101;
    private static final int REQ_CODE_JS_PERMISSION = 4102;

    private PermissionRequest pendingWebPermissionRequest = null;
    private String pendingJsPermissionKind = null;
    private boolean bridgeAttached = false;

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

    private String[] permissionsForKind(String kind) {
        List<String> perms = new ArrayList<>();
        if ("camera".equals(kind)) {
            perms.add(Manifest.permission.CAMERA);
        } else if ("audio".equals(kind)) {
            perms.add(Manifest.permission.RECORD_AUDIO);
        } else if ("call".equals(kind)) {
            perms.add(Manifest.permission.CAMERA);
            perms.add(Manifest.permission.RECORD_AUDIO);
        } else if ("media".equals(kind)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                perms.add(Manifest.permission.READ_MEDIA_IMAGES);
                perms.add(Manifest.permission.READ_MEDIA_VIDEO);
            } else {
                perms.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
        } else if ("notifications".equals(kind)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                perms.add(Manifest.permission.POST_NOTIFICATIONS);
            }
        }
        return perms.toArray(new String[0]);
    }

    private List<String> missingPermissions(String[] requested) {
        List<String> missing = new ArrayList<>();
        for (String perm : requested) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                missing.add(perm);
            }
        }
        return missing;
    }

    private void emitPermissionResult(String kind, boolean granted, List<String> denied) {
        try {
            if (getBridge() == null || getBridge().getWebView() == null) {
                return;
            }
            JSONObject detail = new JSONObject();
            detail.put("kind", kind != null ? kind : "");
            detail.put("granted", granted);
            JSONArray deniedArr = new JSONArray();
            if (denied != null) {
                for (String d : denied) deniedArr.put(d);
            }
            detail.put("denied", deniedArr);
            final String js = "(function(){window.dispatchEvent(new CustomEvent('tressle:permission-result',{detail:"
                    + detail.toString() + "}));})();";
            final WebView webView = getBridge().getWebView();
            runOnUiThread(() -> webView.evaluateJavascript(js, null));
        } catch (Exception ignored) {
            // Ignore bridge dispatch errors
        }
    }

    private void attachWebPermissionChromeClient(final WebView webView) {
        if (getBridge() == null) {
            return;
        }
        webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    if (request == null) {
                        return;
                    }
                    String[] resources = request.getResources();
                    if (resources == null || resources.length == 0) {
                        request.deny();
                        return;
                    }
                    List<String> needed = new ArrayList<>();
                    for (String res : resources) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                            needed.add(Manifest.permission.CAMERA);
                        } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                            needed.add(Manifest.permission.RECORD_AUDIO);
                        }
                    }
                    List<String> missing = missingPermissions(needed.toArray(new String[0]));
                    if (missing.isEmpty()) {
                        request.grant(resources);
                    } else {
                        if (pendingWebPermissionRequest != null) {
                            try {
                                pendingWebPermissionRequest.deny();
                            } catch (Exception ignored) {
                                // ignore
                            }
                        }
                        pendingWebPermissionRequest = request;
                        ActivityCompat.requestPermissions(
                                MainActivity.this,
                                missing.toArray(new String[0]),
                                REQ_CODE_WEB_PERMISSION
                        );
                    }
                });
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            @NonNull String[] permissions,
            @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CODE_WEB_PERMISSION) {
            final PermissionRequest req = pendingWebPermissionRequest;
            pendingWebPermissionRequest = null;
            if (req == null) {
                return;
            }
            List<String> grantedResources = new ArrayList<>();
            boolean cameraOk = ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                    == PackageManager.PERMISSION_GRANTED;
            boolean audioOk = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
            for (String res : req.getResources()) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && cameraOk) {
                    grantedResources.add(res);
                } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && audioOk) {
                    grantedResources.add(res);
                } else if (!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                        && !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                    grantedResources.add(res);
                }
            }
            if (!grantedResources.isEmpty()) {
                req.grant(grantedResources.toArray(new String[0]));
            } else {
                req.deny();
            }
        } else if (requestCode == REQ_CODE_JS_PERMISSION) {
            String kind = pendingJsPermissionKind;
            pendingJsPermissionKind = null;
            List<String> denied = new ArrayList<>();
            for (int i = 0; i < permissions.length; i++) {
                if (i >= grantResults.length || grantResults[i] != PackageManager.PERMISSION_GRANTED) {
                    denied.add(permissions[i]);
                }
            }
            emitPermissionResult(kind, denied.isEmpty(), denied);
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

            if (!bridgeAttached) {
                bridgeAttached = true;
                webView.addJavascriptInterface(new TressleNativeBridge(), "TressleNative");
                attachWebPermissionChromeClient(webView);
                attachKeyboardMediaReceiver(webView);
            }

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

    private void attachKeyboardMediaReceiver(final WebView webView) {
        final String[] mimeTypes = new String[]{"image/*", "image/gif", "image/webp", "image/png", "image/jpeg"};
        ViewCompat.setOnReceiveContentListener(webView, mimeTypes, new OnReceiveContentListener() {
            @Override
            public ContentInfoCompat onReceiveContent(@NonNull android.view.View view, @NonNull ContentInfoCompat payload) {
                ClipData clip = payload.getClip();
                if (clip == null || clip.getItemCount() == 0) {
                    return payload;
                }
                boolean handledAny = false;
                for (int i = 0; i < clip.getItemCount(); i++) {
                    final Uri uri = clip.getItemAt(i).getUri();
                    if (uri == null) {
                        continue;
                    }
                    handledAny = true;
                    new Thread(() -> dispatchKeyboardMediaUri(webView, uri)).start();
                }
                return handledAny ? null : payload;
            }
        });
    }

    private void dispatchKeyboardMediaUri(final WebView webView, final Uri uri) {
        final int maxBytes = 6 * 1024 * 1024;
        InputStream in = null;
        try {
            ContentResolver resolver = getContentResolver();
            String mimeType = resolver.getType(uri);
            if (mimeType == null || mimeType.trim().isEmpty()) {
                mimeType = "image/gif";
            }
            in = resolver.openInputStream(uri);
            if (in == null) {
                return;
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int total = 0;
            int read;
            while ((read = in.read(buf)) != -1) {
                total += read;
                if (total > maxBytes) {
                    return;
                }
                out.write(buf, 0, read);
            }
            String b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            String ext = "gif";
            if (mimeType.contains("webp")) ext = "webp";
            else if (mimeType.contains("png")) ext = "png";
            else if (mimeType.contains("jpeg") || mimeType.contains("jpg")) ext = "jpg";

            JSONObject detail = new JSONObject();
            detail.put("dataUrl", "data:" + mimeType + ";base64," + b64);
            detail.put("mimeType", mimeType);
            detail.put("fileName", "keyboard-" + System.currentTimeMillis() + "." + ext);

            final String js = "(function(){window.dispatchEvent(new CustomEvent('tressle:keyboard-media',{detail:"
                    + detail.toString() + "}));})();";
            runOnUiThread(() -> webView.evaluateJavascript(js, null));
        } catch (Exception ignored) {
            // Ignore unreadable keyboard media URIs
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // ignore
                }
            }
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
        public boolean hasPermission(String kind) {
            String[] required = permissionsForKind(kind);
            return missingPermissions(required).isEmpty();
        }

        @JavascriptInterface
        public void requestPermissions(String kind) {
            runOnUiThread(() -> {
                String[] required = permissionsForKind(kind);
                if (required.length == 0) {
                    emitPermissionResult(kind, true, new ArrayList<>());
                    return;
                }
                List<String> missing = missingPermissions(required);
                if (missing.isEmpty()) {
                    emitPermissionResult(kind, true, new ArrayList<>());
                    return;
                }
                pendingJsPermissionKind = kind;
                ActivityCompat.requestPermissions(
                        MainActivity.this,
                        missing.toArray(new String[0]),
                        REQ_CODE_JS_PERMISSION
                );
            });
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
