package io.github.sedapa2010k.bestbowling;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Status and navigation bars stay light in every theme (the user's choice, as in the earlier TWA). */
    private static final int BAR_COLOR = Color.parseColor("#F5F2EC");

    private AdBanner ads;
    private int widthDp;

    AdBanner ads() { return ads; }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BBNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Android 15+ draws apps edge to edge. Keep the page out from under the bars and the keyboard by padding
        // the WebView's parent (Capacitor's SystemBars inset handling is off in capacitor.config.json), so the
        // page's env(safe-area-inset-*) values are 0 here and the bars show BAR_COLOR behind dark icons.
        View webView = getBridge().getWebView();
        View parent = (View) webView.getParent();
        parent.setBackgroundColor(BAR_COLOR);
        getWindow().getDecorView().setBackgroundColor(BAR_COLOR);
        ads = new AdBanner(this, webView, BAR_COLOR);
        widthDp = getResources().getConfiguration().screenWidthDp;
        ViewCompat.setOnApplyWindowInsetsListener(parent, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            ads.setKeyboard(ime.bottom > bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(true);
        bars.setAppearanceLightNavigationBars(true);
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (ads == null || config.screenWidthDp == widthDp) return;
        widthDp = config.screenWidthDp;
        ads.onWidthChange();
    }

    @Override
    public void onResume() {
        super.onResume();
        if (ads != null) ads.onResume();
    }

    @Override
    public void onPause() {
        if (ads != null) ads.onPause();
        super.onPause();
    }

    @Override
    public void onDestroy() {
        if (ads != null) ads.onDestroy();
        super.onDestroy();
    }
}
