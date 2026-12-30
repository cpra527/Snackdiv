package app.pendiv.android;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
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
