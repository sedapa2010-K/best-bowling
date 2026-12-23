package io.github.sedapa2010k.bestbowling;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.coordinatorlayout.widget.CoordinatorLayout;

import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * The AdMob banner under the web app. It has its own strip below the WebView (which gets shorter by its height), so
 * an ad never covers the page, and it takes no room until an ad has loaded. Everything runs on the main thread.
 * Google's consent form (UMP) comes first where the law asks for one; no ad is requested without canRequestAds().
 */
class AdBanner {
    /** Google's public test unit: debug builds must never request or click real ads. */
    private static final String TEST_UNIT = "ca-app-pub-3940256099942544/9214589741";
    private static final int GAP_DP = 6; // keeps the ad away from the tab bar, against accidental taps
    private static final long RETRY_MS = 60_000L;
    private static final long RETRY_MAX_MS = 600_000L;

    private final Activity activity;
    private final View webView;
    private final FrameLayout strip;
    private final ConsentInformation consent;
    private Runnable onConsentChange = () -> { };
    private AdView adView;
    private long retryMs = RETRY_MS;
    private boolean asked, updating, consentDone, started, loaded, keyboard, resumed = true, destroyed;
    private boolean wanted; // the page wants the ad on screen (off while its frame keypad is open)

    AdBanner(Activity activity, View webView, int background) {
        this.activity = activity;
        this.webView = webView;
        consent = UserMessagingPlatform.getConsentInformation(activity);
        strip = new FrameLayout(activity);
        strip.setBackgroundColor(background);
        strip.setPadding(0, dp(GAP_DP), 0, 0);
        strip.setVisibility(View.GONE);
        CoordinatorLayout.LayoutParams lp = new CoordinatorLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.BOTTOM;
        ((ViewGroup) webView.getParent()).addView(strip, lp);
    }

    /** The page is ready for ads (after its launch screen), or shows / hides the banner. */
    void setWanted(boolean on, Runnable consentChange) {
        wanted = on;
        onConsentChange = consentChange;
        if (on && !asked) { asked = true; askConsent(); }
        apply();
    }

    void setKeyboard(boolean open) {
        if (keyboard == open) return;
        keyboard = open;
        apply();
    }

    boolean privacyOptionsRequired() {
        return consent.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    void showPrivacyOptions(Runnable done) {
        UserMessagingPlatform.showPrivacyOptionsForm(activity, (e) -> done.run());
    }

    private void askConsent() {
        if (updating || consentDone) return;
        updating = true;
        consent.requestConsentInfoUpdate(activity, new ConsentRequestParameters.Builder().build(),
            () -> {
                if (destroyed) return;
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, (e) -> {
                    updating = false;
                    consentDone = e == null;
                    onConsentChange.run();
                    start();
                });
            },
            (e) -> { updating = false; start(); }); // offline: asked again when the app comes back to the front
        start(); // the answer from an earlier launch still counts
    }

    private void start() {
        if (started || destroyed || !consent.canRequestAds()) return;
        started = true;
        // The app is rated for everyone, so its ads must be too
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
            .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G).build());
        new Thread(() -> MobileAds.initialize(activity.getApplicationContext(), (s) -> activity.runOnUiThread(this::load))).start();
    }

    private void load() {
        if (destroyed) return;
        dropAd();
        AdView v = new AdView(activity);
        adView = v;
        boolean debug = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        v.setAdUnitId(debug ? TEST_UNIT : activity.getString(R.string.admob_banner_id));
        int width = (int) (webView.getWidth() / activity.getResources().getDisplayMetrics().density);
        v.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, Math.max(width, 320)));
        v.setAdListener(new AdListener() {
            @Override
            public void onAdLoaded() {
                if (adView != v) return;
                loaded = true;
                retryMs = RETRY_MS;
                apply();
            }

            @Override
            public void onAdFailedToLoad(@NonNull LoadAdError error) {
                if (adView != v || loaded) return; // a failed refresh keeps the ad already shown
                strip.postDelayed(() -> { if (adView == v && !loaded) request(v); }, retryMs);
                retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
            }
        });
        strip.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL));
        request(v);
    }

    private void request(AdView v) {
        if (!destroyed && consent.canRequestAds()) v.loadAd(new AdRequest.Builder().build());
    }

    private void dropAd() {
        loaded = false;
        if (adView == null) return;
        strip.removeView(adView);
        adView.destroy();
        adView = null;
    }

    private void apply() {
        boolean show = wanted && loaded && !keyboard;
        strip.setVisibility(show ? View.VISIBLE : View.GONE);
        int h = show && adView != null ? dp(GAP_DP) + adView.getAdSize().getHeightInPixels(activity) : 0;
        ViewGroup.MarginLayoutParams lp = (ViewGroup.MarginLayoutParams) webView.getLayoutParams();
        if (lp.bottomMargin != h) { lp.bottomMargin = h; webView.setLayoutParams(lp); }
        if (adView != null && loaded) { if (show && resumed) adView.resume(); else adView.pause(); }
    }

    /** The window changed width (folding phones, tablets): the ad must be asked for again at the new width. */
    void onWidthChange() {
        if (adView == null) return;
        dropAd();
        apply();
        strip.post(this::load);
    }

    void onResume() {
        resumed = true;
        if (asked) askConsent();
        apply();
    }

    void onPause() {
        resumed = false;
        if (adView != null) adView.pause();
    }

    void onDestroy() {
        destroyed = true;
        dropAd();
    }

    private int dp(int v) {
        return Math.round(v * activity.getResources().getDisplayMetrics().density);
    }
}
