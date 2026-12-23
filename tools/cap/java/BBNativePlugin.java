package io.github.sedapa2010k.bestbowling;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Bridge between the web app (js/app.js, window.Capacitor.Plugins.BBNative) and Android:
 * saving files to Downloads, the share sheet, the back button, leaving the app, launcher shortcuts
 * and the ad banner (AdBanner).
 * A WebView cannot download (<a download>) or share files (navigator.share) the way Chrome can, so the
 * web app hands the file over as base64 instead.
 */
@CapacitorPlugin(name = "BBNative")
public class BBNativePlugin extends Plugin {

    private static final String SAVE_FOLDER = "BowlingSecretary";
    private static final String[] TABS = { "record", "members", "cost", "stats", "settings" };

    @Override
    public void load() {
        // Every back press goes to the web app, which closes the top layer or asks to press again to leave.
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                notifyListeners("back", new JSObject(), true);
            }
        });
    }

    private static String safeName(String name) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\n\\r\\t]", "_").trim();
        return n.isEmpty() ? "file" : n;
    }

    private static String tabOf(Intent intent) {
        if (intent == null) return null;
        String tab = intent.getStringExtra("tab");
        if (tab == null) return null;
        for (String t : TABS) if (t.equals(tab)) return t;
        return null;
    }

    /** The tab a launcher shortcut asked for when it started the app (asked once at boot). */
    @PluginMethod
    public void launchTab(PluginCall call) {
        Intent intent = getActivity().getIntent();
        JSObject r = new JSObject();
        r.put("tab", tabOf(intent));
        if (intent != null) intent.removeExtra("tab");
        call.resolve(r);
    }

    /** A shortcut tapped while the app is already running. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String tab = tabOf(intent);
        if (tab == null) return;
        JSObject r = new JSObject();
        r.put("tab", tab);
        notifyListeners("tab", r, true);
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        call.resolve();
        getActivity().finish();
    }

    private AdBanner ads() { return ((MainActivity) getActivity()).ads(); }

    /** Shows or hides the ad banner. The first call with on = true asks for consent where needed and starts ads. */
    @PluginMethod
    public void adBanner(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            ads().setWanted(on, () -> {
                JSObject r = new JSObject();
                r.put("needed", ads().privacyOptionsRequired());
                notifyListeners("adPrivacy", r, true);
            });
            call.resolve();
        });
    }

    /** Google's form for changing the ad consent choice (needed only where the law asks for it, e.g. Europe). */
    @PluginMethod
    public void adPrivacy(PluginCall call) {
        getActivity().runOnUiThread(() -> ads().showPrivacyOptions(call::resolve));
    }

    /** Saves to Download/BowlingSecretary (Android 10+, no permission needed). Returns { folder, name }. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        String data = call.getString("data");
        String name = safeName(call.getString("name"));
        String mime = call.getString("mime", "application/octet-stream");
        if (data == null) { call.reject("no data"); return; }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Android 9 and older need a storage permission for Downloads; the web app shares the file instead.
            call.reject("old android", "OLD_ANDROID");
            return;
        }
        byte[] bytes;
        try {
            bytes = Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("bad data");
            return;
        }
        ContentResolver cr = getContext().getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + SAVE_FOLDER);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (uri == null) { call.reject("could not create the file"); return; }
        try (OutputStream os = cr.openOutputStream(uri)) {
            if (os == null) throw new IOException("no stream");
            os.write(bytes);
        } catch (IOException e) {
            cr.delete(uri, null, null);
            call.reject("could not write the file");
            return;
        }
        v.clear();
        v.put(MediaStore.MediaColumns.IS_PENDING, 0);
        cr.update(uri, v, null, null);
        // Android renames a duplicate to "name (1).json", so read back the name it used
        String saved = name;
        try (Cursor c = cr.query(uri, new String[] { MediaStore.MediaColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) saved = c.getString(0);
        } catch (Exception ignored) {
            // the file is saved either way
        }
        JSObject r = new JSObject();
        r.put("folder", Environment.DIRECTORY_DOWNLOADS + "/" + SAVE_FOLDER);
        r.put("name", saved);
        call.resolve(r);
    }

    /** Opens the Android share sheet (KakaoTalk, Drive, mail...). The temporary file stays in the app cache. */
    @PluginMethod
    public void shareFile(PluginCall call) {
        String data = call.getString("data");
        String name = safeName(call.getString("name"));
        String mime = call.getString("mime", "application/octet-stream");
        String title = call.getString("title", name);
        if (data == null) { call.reject("no data"); return; }
        File dir = new File(getContext().getCacheDir(), "share");
        if (!dir.exists() && !dir.mkdirs()) { call.reject("no cache folder"); return; }
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File file = new File(dir, name);
        try (FileOutputStream os = new FileOutputStream(file)) {
            os.write(Base64.decode(data, Base64.DEFAULT));
        } catch (Exception e) {
            call.reject("could not write the file");
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mime);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.setClipData(ClipData.newRawUri(name, uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, title);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(chooser);
        } catch (ActivityNotFoundException e) {
            call.reject("no app to share with");
            return;
        }
        call.resolve();
    }
}
